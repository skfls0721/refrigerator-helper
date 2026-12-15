# 냉장고 구조대 (Refrigerator Helper) 🧊

[![CI](https://github.com/skfls0721/refrigerator-helper/actions/workflows/ci.yml/badge.svg)](https://github.com/skfls0721/refrigerator-helper/actions/workflows/ci.yml)

가족이나 룸메이트가 하나의 냉장고를 함께 쓰며 식재료와 유통기한을 관리하는 Vue 3 웹서비스입니다. 유통기한이 임박한 식재료는 "구조 요청"으로 누가 먹을지 정하고, 그 재료로 만든 요리는 누구나 읽을 수 있는 "냉털 광장"에서 나눕니다.

- 배포 주소: http://s.jedutools.io:21135/#/ (JCloud, HTTP)
- 과목: 2026학년도 초급프로젝트 Term Project (자유주제 웹서비스)
- 제작: 컴퓨터인공지능학부 202323035 홍나린 (개인 프로젝트)

### 최신 배포 및 수정 기록 (2026-12-15)

- 보관 위치 수정이 성공 안내만 뜨고 저장되지 않던 문제를 수정했습니다. 원인은 Firestore Rules가 `zone` 변경을 허용 목록에 포함하면서도 기존 값과 동일해야 한다고 검사하던 조건이었습니다. 이 조건을 제거하고, 보관 위치 변경은 품목 등록자만 할 수 있도록 유지했습니다.
- 프런트엔드 수정 `55b19ca`와 Rules 수정 `6756bb7`을 반영해 JCloud release `44fa3da-20261215132456` 및 Firebase Firestore Rules를 배포했습니다.
- 배포 페이지와 정적 JS/CSS 파일이 HTTP 200으로 응답하는 것을 확인했습니다. 공용↔개인 보관 위치를 실제 화면에서 바꾼 뒤 새로고침해 유지되는지 확인하는 기능 캡처는 이 배포에서 다시 촬영해야 합니다.
- 코드 커밋 `6756bb7`의 [GitHub Actions 실행 #49461232593](https://github.com/skfls0721/refrigerator-helper/actions/runs/49461232593)에서 단위 테스트 82개, Firestore Rules 테스트 44개, 프로덕션 빌드가 통과했습니다.

## 화면

| 데스크톱 (냉장고 메인) | 모바일 |
|---|---|
| ![데스크톱 냉장고 메인 화면](docs/screenshots/desktop-main.jpg) | ![모바일 에뮬레이션 냉장고 메인 화면](docs/screenshots/mobile-main.jpg) |

## 주요 기능

| 영역 | 기능 |
|---|---|
| 인증 | 이메일·비밀번호 회원가입/로그인/로그아웃, 새로고침 후 로그인 복원, 라우터 가드 |
| 냉장고·가입 | 냉장고 생성, 초대 코드 신청, 주인 승인·거절, 구성원 관리, 한 계정이 여러 냉장고에 소속 |
| 품목 | 등록·수정, 소비/폐기/나눔/구조 상태 기록, 유통기한 임박 판정, 정렬·검색 |
| 구조 요청 | 임박 식재료 구조, 공용칸 즉시 구조, 개인칸 요청과 소유자 승인·거절, 소유자의 개인칸 직접 구조, 구조 완료 뒤 10점 반영 |
| 장보기·통계 | 장보기 목록, 활동 기록, 낭비율 통계, 보유 재료 기반 레시피 추천 |
| 냉털 광장 | 글 작성·수정·삭제, 재료 검색·정렬, 좋아요, 댓글, 신고 (읽기는 로그인 없이 가능) |
| 보완 | 알림 센터, 표시 이름 변경, 오프라인 안내, 404 화면 |

임박 기준은 냉장 D-3 이내, 냉동 D-14 이내, 실온 D-7 이내입니다. 기준은 냉장고와 구조 요청 화면에 안내합니다. 임박 식재료는 구조 요청 화면에 모입니다. 공용칸은 구성원이 구조하기를 누르면 요청 승인 단계 없이 식재료가 즉시 구조 처리되고 요청자에게 10점이 반영됩니다. 개인칸은 소유자가 직접 구조할 수 있습니다. 다른 구성원이 개인칸을 요청하면 소유자가 승인해야 식재료가 구조 처리되고 요청자에게 10점이 반영됩니다. 소유자가 본인 개인칸을 구조 요청한 경우에는 다른 구성원이 처리할 수 있습니다. 개인칸 요청 승인과 식재료 종료는 같은 Firestore batch로 저장하며, 구조 완료 전에는 점수가 오르지 않습니다. 품목은 삭제하지 않고 종료 상태로 보존하며, 소비·폐기·나눔은 처리 후 60초 안에 되돌릴 수 있습니다.

새로고침 뒤에는 같은 브라우저 탭의 세션 캐시에서 계정·냉장고별 식재료를 먼저 표시하고 Firestore 실시간 구독으로 최신 목록을 갱신합니다. 서버 동기화 중에도 화면 전체를 로딩 화면으로 막지 않습니다. 로그아웃·계정 전환 시 세션 캐시를 비웁니다. 구조 요청은 구조 센터의 임박 품목 목록에서 바로 보낼 수 있습니다.

## 화면 경로 (Hash Router)

| 경로 | 화면 | 접근 조건 |
|---|---|---|
| `#/login` | 로그인·회원가입 | 비로그인 |
| `#/fridges` | 냉장고 목록·생성·초대 신청 | 로그인 |
| `#/fridge/:fid/:section?` | 대시보드·품목·구조 요청·장보기·기록·레시피·설정 | 로그인 + 해당 냉장고 구성원 |
| `#/community`, `#/community/new`, `#/community/:id` | 냉털 광장 | 읽기 공개, 쓰기 로그인 |
| 그 외 | 404 | 공개 |

## 기술 스택

- Vue 3 + Vite + JavaScript, Vue Router(Hash History), Pinia
- Firebase Authentication(이메일/비밀번호), Cloud Firestore, Firestore Security Rules
- Vitest, `@firebase/rules-unit-testing` + Firebase Emulator
- GitHub Actions(CI), JCloud(Nginx 정적 배포)

## 시작하기

```bash
npm ci
cp .env.example .env.local
# .env.local에 Firebase 웹 앱 설정을 입력한 뒤
npm run dev
```

Node.js 20 이상(CI는 22)을 사용합니다. Firebase Console에서 프로젝트와 웹 앱을 만들고 Authentication의 이메일/비밀번호와 Firestore를 켭니다.

| 환경 변수 | 설명 |
|---|---|
| `VITE_FIREBASE_API_KEY` `VITE_FIREBASE_AUTH_DOMAIN` `VITE_FIREBASE_PROJECT_ID` `VITE_FIREBASE_STORAGE_BUCKET` `VITE_FIREBASE_MESSAGING_SENDER_ID` `VITE_FIREBASE_APP_ID` | Firebase 웹 앱 설정 |
| `VITE_ALLOW_DEMO` | `true`이면 Firebase 설정 없이 로컬 데모 모드 허용 (기본 `false`) |

- `.env.local`은 저장소에 커밋하지 않습니다. 클라이언트 설정에는 비밀키를 넣지 않습니다.
- 데모 모드는 개발 서버(`npm run dev`) 또는 `VITE_ALLOW_DEMO=true`일 때만 켜집니다. 데이터는 브라우저 `localStorage`에만 저장되고 Firebase와 동기화되지 않습니다.
- 운영 빌드에서 Firebase 설정이 없으면 데모로 조용히 넘어가지 않고 설정 오류 화면을 보여 줍니다.

## 테스트와 빌드

```bash
npm test             # 단위·패턴 테스트 (Vitest)
npm run test:rules   # Firestore Rules 테스트 (에뮬레이터 자동 실행, JDK 21 필요)
npm run build        # 프로덕션 빌드 → dist/
npm run preview      # 빌드 결과 미리보기
```

`npm run test:rules`는 `firebase emulators:exec`로 Firestore Emulator를 직접 띄우고 종료하므로 따로 실행할 필요가 없습니다. 화면을 에뮬레이터 데이터로 확인하고 싶을 때만 아래를 사용합니다.

```bash
npm run emulators        # Auth + Firestore Emulator 시작
npm run seed:emulator    # 다른 터미널에서 실행: 주인·구성원·대기자, 품목, 구조 요청, 광장 글 시드
```

시드 스크립트는 `demo-fridge-rescue` 에뮬레이터 데이터만 초기화합니다.

| 검증 | 최신 확인 결과 | 위치 |
|---|---|---|
| 단위 테스트 | 15개 파일, 82개 통과 (2026-12-15) | `tests/domain/` |
| Rules 테스트 | 44개 통과 (2026-12-15, GitHub Actions) | `tests/rules/firestore.rules.test.js` |
| 빌드·배포 | 프로덕션 빌드 및 Firebase Rules 배포 성공. JCloud release `44fa3da-20261215132456` 배포 완료; 배포 경로·페이지·JS/CSS HTTP 200 확인 | `npm run build`, `deploy/jcloud-deploy.sh` |
| 처리 지연 개선 | 재료 등록·수정, 소비·구조, 가입·요청 처리, 장보기, 광장 좋아요·댓글은 저장 대기 중 화면을 먼저 갱신하고 실패하면 되돌림. 완료 장보기 일괄 삭제는 Firestore batch로 처리. 전체 재조회로 인한 쓰기 뒤 지연 제거 | `src/stores/app.js`, `src/repositories/FridgeRepository.js`, `src/views/CommunityView.vue` |

GitHub Actions(`.github/workflows/ci.yml`)는 `main` push, `feature/**`·`fix/**` push, `main` 대상 PR에서 `npm ci → npm test → npm run test:rules → npm run build`를 실행합니다. 현재 코드 커밋 `6756bb7`의 `main` 실행에서 네 단계가 모두 통과했습니다: [Actions 실행 #49461232593](https://github.com/skfls0721/refrigerator-helper/actions/runs/49461232593).

### 최종 증거 화면

2026-12-15 검증 화면입니다. 단위 테스트 82개, Firestore Rules 테스트 44개, 프로덕션 빌드가 통과했습니다. 앱 기능 캡처는 이전 배포본에서 촬영했으므로, 보관 위치 전환 수정은 새 배포본에서 다시 촬영해야 합니다.

| 증거 | 화면 |
| --- | --- |
| 단위·Rules 테스트 및 빌드 | ![테스트와 빌드 결과](docs/evidence/tests-build.png) |
| 최종 코드 커밋의 GitHub Actions 통과 | ![GitHub Actions](docs/evidence/github-actions.png) |
| 병합된 Pull requests | ![Closed Pull requests](docs/evidence/closed-pull-requests.png) |
| 종료된 Issues | ![Closed issues](docs/evidence/closed-issues.png) |
| Firebase Authentication 승인 도메인 | ![Firebase 승인 도메인](docs/evidence/firebase-auth-domain.png) |
| Firestore Rules 게시 화면 | ![Firestore Rules](docs/evidence/firestore-rules.png) |
| 삭제 테스트 냉장고 생성 및 앱 ID | ![앱의 삭제 테스트 냉장고](docs/evidence/delete-test-fridge-app.png) |
| 삭제 전 같은 ID의 Firestore 문서 | ![Firestore의 삭제 테스트 냉장고 문서](docs/evidence/delete-test-fridge-firestore.png) |
| 삭제 후 같은 ID가 사라진 Firestore 목록 | ![삭제 후 Firestore 목록](docs/evidence/delete-test-fridge-firestore-after.png) |

삭제 전 앱 주소와 Firestore 문서의 ID가 `5970376f-0bb9-4639-bd41-18f61d6483ab`로 일치하며, 삭제 후 캡처에서는 같은 `fridges` 컬렉션 목록에 해당 ID가 더 이상 보이지 않는 것을 확인했습니다.

추가 UI 시나리오 캡처 21장도 원본 순서로 보관했습니다. 11:50–11:59 촬영분으로, 최종 배포·CI 화면 증거와 촬영 시점을 구분해 참고 자료로 사용합니다.

| 캡처 | 파일 |
| --- | --- |
| 11 데스크톱 메인 | [ui-capture-11.png](docs/evidence/ui-capture-11.png) |
| 12 모바일 메인 | [ui-capture-12.png](docs/evidence/ui-capture-12.png) |
| 13–14 냉장고 목록·칸 표시 | [13](docs/evidence/ui-capture-13.png) · [14](docs/evidence/ui-capture-14.png) |
| 15–17 식재료 등록·오프라인 오류 | [15](docs/evidence/ui-capture-15.png) · [16](docs/evidence/ui-capture-16.png) · [17](docs/evidence/ui-capture-17.png) |
| 18–21 냉장고·가입 화면 | [18](docs/evidence/ui-capture-18.png) · [19](docs/evidence/ui-capture-19.png) · [20](docs/evidence/ui-capture-20.png) · [21](docs/evidence/ui-capture-21.png) |
| 22–26 구성원·메인·구조 요청·설정 | [22](docs/evidence/ui-capture-22.png) · [23](docs/evidence/ui-capture-23.png) · [24](docs/evidence/ui-capture-24.png) · [25](docs/evidence/ui-capture-25.png) · [26](docs/evidence/ui-capture-26.png) |
| 27–31 로그인·냉장고 선택·광장 | [27](docs/evidence/ui-capture-27.png) · [28](docs/evidence/ui-capture-28.png) · [29](docs/evidence/ui-capture-29.png) · [30](docs/evidence/ui-capture-30.png) · [31](docs/evidence/ui-capture-31.png) |

## 프로젝트 구조

```text
src/
  views/ components/     화면과 입력폼·카드·알림·구성원 관리
  stores/app.js          Pinia 상태
  services/              Facade (FridgeService, CommunityService)
  domain/                규칙·상태 전이·검증·명령·이벤트 (Firebase 비의존)
  repositories/          Firestore 읽기·쓰기 전담
  adapters/              Firestore 문서 ↔ 도메인 객체 변환
  firebase/index.js      Firebase 앱·Auth·Firestore 단일 인스턴스
  router/index.js        라우트와 가드
tests/domain/            단위·구조 테스트 (architecture.test.js가 계층 규칙 검사)
tests/rules/             Firestore Rules 에뮬레이터 테스트
deploy/                  JCloud 배포 스크립트·Nginx 설정
firestore.rules          Security Rules
```

화면·서비스 계층은 Firebase SDK를 직접 import하지 않으며, 이는 `tests/domain/architecture.test.js`로 검사합니다.

## 데이터 구조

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
posts/{pid}                         authorId, authorName, title, body, ingredients[]
  comments/{cid}, likes/{uid}, reports/{uid}
```

내가 속한 냉장고는 `members` collection group을 `uid`로 조회해서 찾습니다(`users`에 `fridgeId`를 두지 않음). 모든 냉장고 데이터는 해당 `fridges/{fid}` 하위 경로로 제한됩니다.

## 접근 권한 요약

`firestore.rules`가 화면과 별개로 서버에서 요청을 거절합니다. 정의되지 않은 경로는 기본 거절입니다.

- 냉장고 영역: 구성원만 읽기. 품목 등록은 `ownerId`가 본인일 때만. 공용칸 품목은 구성원이 기본 정보를 수정할 수 있고, 개인칸 품목은 소유자만 수정·소비·폐기·나눔할 수 있습니다. 공용↔개인 칸 변경은 식재료 등록자만 할 수 있습니다. 이름·수량·유통기한·메모는 수정할 수 있고, 종류·보관 방식·등록자는 등록 후 고정됩니다. 개인칸 비소유자의 소비 시도는 「개인칸 식재료는 개인칸 주인만 소비할 수 있어요」로 안내하고 Firestore Rules도 거절합니다. 다른 구성원이 보낸 개인칸 구조 요청은 품목 소유자가 처리하고, 소유자 본인의 개인칸 구조 요청은 다른 구성원도 처리할 수 있습니다. 공용칸은 구성원이 즉시 구조할 수 있습니다. 개인칸은 소유자가 직접 구조하거나, 다른 구성원의 요청을 승인·거절합니다. 개인칸 승인 요청과 품목 구조 완료는 같은 batch로 저장합니다. 점수는 구조 완료된 요청자에게만 반영됩니다. 가입 승인·구성원 추가는 냉장고 주인만 할 수 있습니다.

식재료 수정 폼은 Firestore가 허용하는 변경만 제공합니다. 칸 전환은 등록자만 가능하고, 저장 요청이 성공한 뒤 폼을 닫고 성공 알림을 보여 줍니다. `zone` 필드 부분 업데이트와 Rules 허용 조건을 일치시켰습니다.
- 품목 삭제는 항상 거절하고, 종료 상태 품목의 일반 수정도 거절합니다(60초 Undo 예외).
- 가입 신청은 본인 문서만 만들 수 있고 코드는 `inviteCodes`와 일치해야 합니다. 초대 코드를 알아도 주인이 승인해야 냉장고를 볼 수 있습니다.
- 냉털 광장: 공개 읽기, 로그인 사용자 작성, 작성자만 글 수정·삭제. 좋아요 문서는 글의 `likesCount`가 같은 쓰기에서 ±1 될 때만 허용합니다.

## 적용한 디자인 패턴 (13종)

| 패턴 | 구현 위치 | 역할 |
|---|---|---|
| Singleton | `src/firebase/index.js` | Firebase 앱·Auth·Firestore 인스턴스를 한 곳에서 생성 |
| Repository | `src/repositories/*Repository.js` | Firestore 접근과 로컬 데모 저장 분리 |
| Adapter | `src/adapters/ItemAdapter.js`, `PostAdapter.js` | Firestore 문서(Timestamp)와 도메인 객체 변환 |
| Factory Method | `src/domain/item.js` (`ItemCreator`, `ItemFactory`) | 식재료 종류별 기본 보관 방식·유통기한 |
| Builder | `src/domain/item.js`, `post.js` | 품목·글을 단계적으로 조립하고 `build()`에서 검증 |
| State | `src/domain/item.js` (`ItemState`) | 활성/종료 상태별 수정 가능 여부와 전이 |
| Strategy | `src/domain/item.js`, `post.js` | 품목·광장 정렬 기준 교체 |
| Observer | `src/domain/events.js` | 품목 변경 이벤트를 구독자에게 전달 |
| Command | `src/domain/commands.js` | 상태 변경·가입 승인과 제한 시간 Undo |
| Chain of Responsibility | `src/domain/item.js` (`ValidationChain`) | 이름 → 수량 → 날짜 → 보관 방식 순차 검사 |
| Facade | `src/services/FridgeService.js`, `CommunityService.js` | 화면이 서비스 단위로 기능 호출 |
| Decorator | `src/domain/itemDecorators.js` | 임박·내 음식·구조 대기 배지 조합 |
| Proxy | `PostRepository.js` (`CachedPostRepository`) | 공개 글 목록 캐시와 무효화 |

패턴 테스트는 `tests/domain/patterns.test.js`, 권한 테스트는 `tests/rules/firestore.rules.test.js`에 있습니다.

## JCloud 배포

`deploy/jcloud-deploy.sh`는 로컬에서 빌드한 뒤 SSH로 새 정적 릴리스를 올리고 Nginx 심볼릭 링크를 교체합니다. 반드시 Firebase 환경 변수를 설정한 상태에서 실행해야 Firebase에 연결된 빌드가 올라갑니다. PEM 키는 저장소에 두지 않습니다.

```bash
export JCLOUD_HOST=s.jedutools.io
export JCLOUD_PORT=11135
export JCLOUD_USER=ubuntu
export JCLOUD_KEY=/path/to/refrigerator-helper.pem
export JCLOUD_KNOWN_HOSTS=/path/to/known_hosts
./deploy/jcloud-deploy.sh
```

Hash 라우팅이라 새로고침 fallback 설정은 필요 없습니다. 배포 주소는 `http://s.jedutools.io:21135/`입니다. `6756bb7`의 보관 위치 수정이 포함된 JCloud release `44fa3da-20261215132456`를 배포했습니다. 현재 링크가 해당 release를 가리키며 배포 페이지와 JS/CSS 자산이 HTTP 200으로 응답합니다. 실제 화면에서 공용↔개인 전환과 새로고침 뒤 유지되는지 확인하고 증거 화면을 갱신해야 합니다.

Rules와 색인은 아래 명령으로 적용합니다(프로젝트 ID `refrigerator-helper-personal`).

```bash
npx firebase deploy --only firestore:rules,firestore:indexes --project refrigerator-helper-personal
```

Firestore Rules는 `6756bb7`에서 배포했습니다. 공용칸→개인칸 수정이 막히던 원인은 Rules에 기존 `zone`과 같아야 한다는 조건이 남아 있던 것이며, 이를 제거하고 등록자만 칸을 바꾸도록 유지했습니다. [코드 Actions 실행 #49461232593](https://github.com/skfls0721/refrigerator-helper/actions/runs/49461232593)에서 단위 82개, Rules 44개와 빌드가 통과했습니다. JCloud release `44fa3da-20261215132456` 배포 후 페이지와 JS/CSS HTTP 200을 확인했습니다. 실제 화면의 공용↔개인 전환 저장 및 새로고침 유지는 새 배포본에서 확인해야 합니다. 테스트 계정은 저장소와 README에 기록하지 않습니다.

## 제한사항

- 이미지 업로드와 브라우저 푸시 알림이 없습니다. 알림은 앱 안에서만 확인합니다.
- 초대 코드는 6자리라서 반복 추측을 서버에서 완전히 막지 못합니다. 주인의 승인 단계가 마지막 방어선입니다.
- 상태 전이 순서는 Rules가 아니라 도메인 코드(State)가 막습니다. Rules는 허용 상태 값과 수정 가능 필드를 검사합니다.
- Undo는 소비·폐기·나눔만 60초 안에 가능합니다. 구조 완료는 되돌릴 수 없습니다.
- 오프라인 쓰기를 지원하지 않습니다. 저장 실패를 안내하며 연결 복구 후 자동 저장은 하지 않습니다.
- JCloud 주소는 HTTP입니다. Firebase와의 통신은 SDK가 HTTPS로 처리합니다.

## 개발 과정과 AI 활용

기능 브랜치와 Pull Request로 개발했고(`feature/join-approval`, `fix/community-popular-feed`, `feat/multi-fridge-membership`, `fix/valid-rules-test-invite-code` 등), CI에서 단위 테스트·Rules 테스트·빌드를 실행합니다. 코드 작성과 리팩터링, 테스트 작성에는 OpenAI Codex를, 설계·검토·문서 정리에는 Anthropic Claude를 보조로 사용했습니다. 요구사항과 우선순위 결정, 화면 점검, Firebase 배포와 테스트 실행은 직접 수행했습니다. 가입 승인 흐름의 화면 구성은 이전 과제 저장소 `study-recruitment-management`를 참고했습니다.
