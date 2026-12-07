# 냉장고 구조대 🥬

가족이나 룸메이트가 함께 냉장고 재료를 기록하고, 유통기한이 임박한 음식을 구조해 음식 낭비를 줄이는 Vue 3 싱글 페이지 앱입니다.

## 기술 스택

- Vue 3 + Vite + JavaScript, Vue Router(Hash History), Pinia
- Firebase Authentication(이메일/비밀번호), Cloud Firestore, Firestore Security Rules
- Vitest 도메인 테스트, Firebase Emulator 기반 Firestore Rules 테스트
- JCloud에는 `dist/` 정적 결과물을 배포합니다.

Firebase 설정이 없는 상태에서는 브라우저 `localStorage`에 저장하는 데모 모드가 자동으로 열립니다. 데모 계정은 아무 이메일과 6자 이상 비밀번호를 입력하면 됩니다. 브라우저마다 데이터가 분리되며 Firebase 계정과 동기화되지는 않습니다.

## 로컬 실행

Node.js 20 LTS 이상이 필요합니다.

```bash
npm ci
cp .env.example .env.local
# 아래 Firebase 설정을 채운 뒤 실행 (비워 두면 데모 모드)
npm run dev
```

Firebase Console에서 프로젝트와 웹 앱을 만들고 Authentication의 이메일/비밀번호 제공자와 Firestore를 켭니다. `.env.local`에 웹 앱의 `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`를 `VITE_FIREBASE_*` 이름으로 넣습니다. 웹 API 키는 클라이언트 설정값이며, 데이터 접근 통제는 Firestore Rules가 담당합니다. `.env.local`은 저장소에 올리지 마세요.

Firestore 규칙 배포:

```bash
npx firebase-tools deploy --only firestore:rules
```

Firebase Authentication의 승인된 도메인 목록에 JCloud 배포 도메인도 추가해야 합니다.

## 기능 흐름

1. 이메일 가입/로그인/로그아웃, 로그인 유지 및 보호 화면
2. 냉장고 생성, 6자리 초대 코드 발급 및 코드로 참여, 구성원 역할
3. 식재료 등록 및 목록, 공용/개인칸, 검색·필터·정렬, 소비·폐기·나눔 종료 처리
4. 냉장 D-3, 냉동 D-14, 실온 D-7 임박 표시와 구조 요청·승인
5. 공유 장보기, 구조 점수, 낭비율·구조왕, 보유 재료 기반 레시피 추천
6. 모바일 화면 대응, 입력 오류·빈 목록·저장 실패 안내

종료된 식재료는 삭제하지 않고 소비·폐기·나눔·구조 상태로 보존합니다. 개인칸은 소유자 승인 후 구조 완료됩니다. 파일 업로드는 구현 범위에 없습니다.

## 데이터 설계

```text
users/{uid}                         displayName, fridgeId
fridges/{fid}                       name, ownerId, createdAt
  members/{uid}                     displayName, role, code, joinedAt
  items/{iid}                       name, category, qty, expiryDate, storage,
                                    zone, ownerId, ownerName, status, memo
  rescues/{rid}                     itemId, requesterId, status, createdAt
  shopping/{sid}                    name, addedBy, done
  activity/{aid}                    type, actorId, itemId, at
inviteCodes/{code}                  fridgeId, createdBy, createdAt
```

`firestore.rules`는 비로그인 접근, 비구성원 읽기, 개인칸의 타인 수정, 종료 품목 수정, 품목 삭제를 거절합니다. 공용 품목은 구성원이 편집할 수 있고, 개인 품목은 소유자만 편집합니다. 초대 코드는 단건 조회만 허용합니다.

## 디자인 패턴 적용 근거

| 패턴 | 구현 위치 | 실제 연결 |
|---|---|---|
| Singleton | `src/firebase/index.js` | Firebase 앱/Auth/Firestore 인스턴스 단일화 |
| Repository | `src/repositories/*Repository.js` | Firestore 및 데모 저장소 접근 분리 |
| Adapter | `src/repositories/ItemRepository.js` | Firestore 문서와 도메인 품목 변환 |
| Factory Method | `src/domain/item.js` `ItemFactory` | 종류에 맞는 보관 방식과 기본 기한 제안 |
| Builder | `src/domain/item.js` `ItemBuilder` | 입력을 조립하고 저장 전 검사 |
| State | `src/domain/item.js` `ItemState` | 종료 상태의 편집/전이 제한 |
| Strategy | `src/domain/item.js` `SortStrategy`, `ExpiryPolicyFactory` | 정렬 및 보관별 임박 기준 선택 |
| Observer | `src/domain/events.js`, `src/services/FridgeService.js` | 품목 변경 이벤트를 구독자에 전달 |
| Command | `src/domain/commands.js` | 소비·폐기·구조 상태 변경과 되돌리기 |
| Chain of Responsibility | `src/domain/item.js` `ValidationChain` | 필수 이름→수량→기한→보관 방식 순 검사 |
| Facade | `src/services/FridgeService.js` | 화면 상태 변경을 도메인·저장소 작업으로 연결 |

화면 컴포넌트는 Firebase를 직접 가져오지 않습니다. 구현된 패턴과 핵심 규칙의 테스트는 `tests/domain/patterns.test.js`, 접근권한 테스트는 `tests/rules/firestore.rules.test.js`에 있습니다.

## 테스트와 빌드

```bash
npm test
npm run test:rules
npm run build
npm run preview
```

## Firebase Emulator

```bash
npx firebase-tools emulators:start --only auth,firestore
```

실제 Firebase 프로젝트와 Emulator에서 권한 거절 케이스(비로그인, 비구성원, 개인칸 타인 수정, 종료 품목 수정)를 각각 확인해 주세요. 배포 계정/프로젝트가 제공되지 않아 실제 Firebase 연결, JCloud 배포 및 외부 계정 간 권한 시연은 아직 수행하지 않았습니다.

## JCloud 배포

```bash
npm ci
npm run build
```

생성된 `dist/` 파일을 수업에서 안내한 JCloud 정적 웹 경로에 배포합니다. 라우터는 Hash History라 새로고침 fallback 설정이 필요하지 않습니다. Firebase 환경변수는 빌드 시점에 제공해야 합니다. 배포 주소에서 가입·로그인, 새로고침, 식재료 저장, 공용/개인 구조 요청을 확인합니다.

## 과제 제출 전 남은 외부 작업

- Firebase 프로젝트를 만들고 `.env.local`을 채운 뒤 Firestore Rules를 배포하고 Emulator/실서비스 권한 검증
- 실제 사용자 2개 이상으로 초대, 개인칸 승인·거절, 비구성원 차단 확인
- JCloud에 `dist/` 배포 후 공개 주소 확인
- GitHub 원격 저장소, Issues/PR, 최종 커밋 SHA 및 Actions 실행 이력 만들기
- 실제 화면 캡처를 포함한 별도 보고서 PDF와 1~3분 시연 영상 준비

AI 활용: 이 초기 구현은 AI 도움으로 생성했으며, 제출 전 본인이 전체 코드와 패턴 동작을 이해하고 수정·검증해야 합니다.
