# 냉장고 구조대 🧊

[![CI](https://github.com/skfls0721/refrigerator-helper/actions/workflows/ci.yml/badge.svg)](https://github.com/skfls0721/refrigerator-helper/actions/workflows/ci.yml)

가족이나 룸메이트가 하나의 냉장고를 함께 쓰며 식재료와 유통기한을 관리하는 Vue 3 웹서비스입니다. 유통기한이 임박한 식재료는 **구조 요청**으로 누가 먹을지 정하고, 그 재료로 만든 요리는 누구나 읽을 수 있는 **냉털 광장**에서 나눕니다.

- 배포 주소: [http://s.jedutools.io:21135/#/](http://s.jedutools.io:21135/#/) (JCloud, HTTP)
- 과목: 2026학년도 초급프로젝트 Term Project (자유주제 웹서비스)
- 제작: 컴퓨터인공지능학부 202323035 홍나린 (개인 프로젝트)

## 주요 기능

- 이메일·비밀번호 회원가입, 로그인, 로그아웃과 인증 상태 복원
- 여러 냉장고 생성·가입 및 초대 코드 신청·주인 승인
- 공용칸·개인칸 식재료, 수량, 보관 방법, 유통기한 관리
- 임박 식재료 구조 요청, 승인·거절, 처리 기록과 되돌리기
- 장보기 목록, 활동 기록, 월별 통계, 보유 재료 기반 레시피
- 냉털 광장 글·댓글·좋아요·신고와 재료별 검색
- Firestore 실시간 구독으로 구성원 간 변경 반영

임박 기준은 냉장 D-3, 냉동 D-14, 실온 D-7입니다. 품목은 삭제하지 않고 소비·폐기·나눔 등의 종료 상태로 보존합니다. 소비·폐기·나눔 처리는 60초 안에 되돌릴 수 있습니다.

## 기술 스택

- Vue 3, Vite, JavaScript, Vue Router (Hash History), Pinia
- Firebase Authentication (이메일/비밀번호), Cloud Firestore, Firestore Security Rules
- Vitest, `@firebase/rules-unit-testing`, Firebase Emulator
- GitHub Actions CI, JCloud 정적 배포 (Nginx)

## 시작하기

Node.js 20 이상이 필요합니다. CI는 Node.js 22와 Java 21을 사용합니다.

```bash
npm ci
cp .env.example .env.local
# .env.local에 Firebase 웹 앱 설정을 입력한 뒤 실행
npm run dev
```

`.env.local`에 아래 Firebase 웹 앱 설정을 입력합니다. 값은 Firebase Console의 프로젝트 설정에서 확인할 수 있습니다.

```dotenv
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_ALLOW_DEMO=false
```

Firebase Console에서 프로젝트와 웹 앱을 만들고 Authentication의 이메일/비밀번호 로그인을 활성화한 뒤 Firestore를 설정합니다. 현재 배포 프로젝트 ID는 `refrigerator-helper-personal`입니다.

`.env.local`은 저장소에 커밋하지 않습니다. Firebase 웹 설정은 브라우저에 전달되는 클라이언트 설정이므로 여기에 서비스 계정 키나 비밀키를 넣지 마세요. 운영 빌드에서 Firebase 설정이 없으면 데모 모드로 넘어가지 않고 설정 오류 화면을 표시합니다. 데모 모드는 개발 서버 또는 `VITE_ALLOW_DEMO=true`로 명시적으로 허용한 경우에만 사용하며, 데이터는 브라우저 `localStorage`에 저장되고 Firebase와 동기화되지 않습니다.

## 테스트와 빌드

```bash
npm test             # 단위·패턴 테스트 (Vitest)
npm run test:rules   # Firestore Rules 테스트 (에뮬레이터 자동 실행, JDK 21 필요)
npm run build        # 프로덕션 빌드 → dist/
npm run preview      # 빌드 결과 미리보기
```

`npm run test:rules`는 `firebase emulators:exec`로 Firestore Emulator를 직접 시작하고 종료합니다. Rules 테스트만 실행할 때 Emulator를 별도로 시작할 필요는 없습니다. Auth와 Firestore Emulator 화면에서 데이터를 직접 확인하고 싶을 때만 아래 명령을 사용합니다.

```bash
npm run emulators        # Auth + Firestore Emulator 시작
npm run seed:emulator    # 다른 터미널에서 실행: 데모 데이터 생성
```

시드 스크립트는 `demo-fridge-rescue` Emulator 데이터만 초기화하고, 주인·구성원·신청 대기자, 식재료, 구조 요청, 장보기 항목, 냉털 광장 글을 넣습니다.

## GitHub Actions

[CI 실행 내역](https://github.com/skfls0721/refrigerator-helper/actions/workflows/ci.yml)

`.github/workflows/ci.yml`은 `main`에 push, `feature/**` 또는 `fix/**` 브랜치에 push, `main` 대상 Pull Request에서 다음 순서로 실행됩니다.

1. Node.js 22와 Java 21 설정
2. `npm ci`
3. `npm test`
4. `npm run test:rules`
5. `npm run build`

## 프로젝트 구조

```text
src/
  views/ components/     화면과 입력 폼·카드·알림·구성원 관리
  stores/app.js          Pinia 상태
  services/              Facade (FridgeService, CommunityService)
  domain/                규칙·상태 전이·검증·명령·이벤트 (Firebase 비의존)
  repositories/          Firestore 읽기·쓰기 및 로컬 데모 저장
  adapters/              Firestore 문서 ↔ 도메인 객체 변환
  firebase/index.js      Firebase 앱·Auth·Firestore 단일 인스턴스
  router/index.js        라우트와 가드
tests/domain/             단위·패턴·구조 테스트
tests/rules/              Firestore Rules Emulator 테스트
deploy/                   JCloud 배포 스크립트·Nginx 설정
firestore.rules           Security Rules
firestore.indexes.json    Firestore 복합 색인
```

화면과 서비스 계층은 Firebase SDK에 직접 접근하지 않고 Repository를 통해 데이터를 읽고 씁니다. Firebase 의존성은 저장소 계층과 Firebase 초기화 모듈에 모았습니다. 이 계층 규칙은 `tests/domain/architecture.test.js`에서 검사합니다.

## 설계 패턴

| 패턴 | 구현 위치 | 역할 |
|---|---|---|
| Singleton | `src/firebase/index.js` | Firebase 앱·Auth·Firestore 인스턴스 단일화 |
| Repository | `src/repositories/*Repository.js` | Firestore 접근과 로컬 데모 저장 분리 |
| Adapter | `src/adapters/ItemAdapter.js`, `PostAdapter.js` | Firestore 문서와 도메인 객체 변환 |
| Factory Method / Builder | `src/domain/item.js`, `src/domain/post.js` | 품목·게시글 생성과 기본값 구성 |
| State / Strategy | `src/domain/item.js` | 품목 상태 전이, 임박 판정과 정렬 정책 |
| Observer | `src/domain/events.js`, Repository 구독 | 실시간 변경 이벤트 전달 |
| Command | `src/domain/commands.js` | 품목 상태 변경과 Undo |
| Chain of Responsibility | `src/domain/item.js` | 식재료 등록값 순차 검증 |
| Facade | `src/services/FridgeService.js`, `CommunityService.js` | 화면에 기능 단위 서비스 제공 |
| Decorator | `src/domain/itemDecorators.js` | 임박·내 음식·구조 대기 배지 조합 |
| Proxy | `CachedPostRepository` | 공개 게시글 목록 캐시 |

패턴 테스트는 `tests/domain/patterns.test.js`, 구조 테스트는 `tests/domain/architecture.test.js`, 권한 테스트는 `tests/rules/firestore.rules.test.js`에 있습니다.

## Firestore 데이터 구조

```text
users/{uid}                         displayName
inviteCodes/{code}                  fridgeId, fridgeName, createdBy
fridges/{fid}                       name, ownerId, createdAt
  joinRequests/{uid}                uid, displayName, code, status, requestedAt
  members/{uid}                     uid, displayName, role, joinedAt
  items/{iid}                       name, category, qty, expiryDate, storage,
                                    zone, ownerId, status, memo, createdAt
  rescues/{rid}                     itemId, itemOwnerId, requesterId, status, createdAt
  shopping/{sid}, activity/{aid}
posts/{pid}                          authorId, authorName, title, body, ingredients[]
  comments/{cid}, likes/{uid}, reports/{uid}
```

사용자 소속은 `members` collection group을 `uid`로 조회합니다. `users` 문서에는 단일 `fridgeId`를 저장하지 않으므로 한 사용자가 여러 냉장고에 속할 수 있습니다. 냉장고별 자료는 `fridges/{fid}` 하위 경로에 분리합니다.

## 보안 규칙

화면의 버튼 표시와 별개로 `firestore.rules`가 서버에서 데이터 접근을 검사합니다. 정의되지 않은 경로는 기본 거절합니다.

- 냉장고와 내부 자료는 구성원만 읽을 수 있습니다. 대기 신청자는 승인 전 냉장고 내용을 읽을 수 없습니다.
- 초대 코드는 로그인한 사용자만 단건 조회할 수 있고 목록 조회는 거절합니다. 초대 코드로 가입을 신청해도 주인이 승인하기 전에는 구성원이 되지 않습니다.
- 식재료 등록은 냉장고 구성원만 가능하며, 개인칸 식재료는 소유자만 수정할 수 있습니다. 품목 삭제와 종료 품목의 일반 수정은 거절하고, 정해진 Undo만 허용합니다.
- 구조 요청과 가입 승인·거절, 구성원 관리는 소유자 권한을 확인합니다.
- 냉털 광장 글은 공개 읽기, 로그인 사용자 작성, 작성자 수정·삭제를 허용합니다. 댓글·좋아요·신고도 사용자 권한을 확인합니다.
- 좋아요 문서와 게시글 `likesCount`는 동일한 원자적 쓰기에서 함께 변경되어야 합니다.

## JCloud 배포

`deploy/jcloud-deploy.sh`는 로컬에서 Firebase 설정을 포함해 빌드한 뒤 SSH로 새 정적 릴리스를 올리고 Nginx 심볼릭 링크를 교체합니다. SSH 포트는 `11135`, 웹 접속 포트는 `21135`입니다. PEM 키와 `known_hosts`는 저장소에 두지 않습니다.

```bash
export JCLOUD_HOST=s.jedutools.io
export JCLOUD_PORT=11135
export JCLOUD_USER=ubuntu
export JCLOUD_KEY=/path/to/refrigerator-helper.pem
export JCLOUD_KNOWN_HOSTS=/path/to/known_hosts
./deploy/jcloud-deploy.sh
```

Firebase 환경 변수가 설정된 상태에서 배포 스크립트를 실행해야 Firebase에 연결되는 빌드가 만들어집니다. 배포 주소는 HTTP이며, Hash 라우팅을 사용하므로 서버 측 새로고침 fallback은 필요하지 않습니다. Rules와 색인은 아래 명령으로 적용합니다.

```bash
npx firebase deploy --only firestore:rules,firestore:indexes --project refrigerator-helper-personal
```

Firebase Authentication의 승인된 도메인에 `s.jedutools.io`가 등록되어 있어야 합니다. 테스트 계정과 비밀번호는 저장소와 README에 기록하지 않습니다.

## 기여와 사용 도구

기능 브랜치와 Pull Request를 사용해 개발했습니다. 코드 작성·리팩터링·테스트 작성에는 OpenAI Codex를, 설계·검토·문서 정리에는 Anthropic Claude를 보조 도구로 사용했습니다. 요구사항과 우선순위 결정, 화면 점검, Firebase 배포와 테스트 실행은 직접 수행했습니다. 가입 승인 흐름의 화면 구성은 [study-recruitment-management](https://github.com/skfls0721/study-recruitment-management)를 참고했습니다.
