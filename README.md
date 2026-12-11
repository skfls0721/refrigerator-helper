# Refrigerator Helper 🧊

가족이나 룸메이트가 함께 냉장고 재료를 관리하고, 임박한 음식을 구조해 낭비를 줄이는 Vue 3 싱글 페이지 앱입니다. 누구나 읽을 수 있는 공개 냉털 광장에서 남은 재료 활용법도 나눕니다.

- 배포 주소: [http://s.jedutools.io:21135/](http://s.jedutools.io:21135/)
- 과목: 2026학년도 초급프로젝트 Term Project (자유주제 웹서비스)
- 제작: 컴퓨터인공지능학부 202323035 홍나린 (개인 프로젝트)

## 기술 스택

- Vue 3 + Vite + JavaScript, Vue Router(Hash History), Pinia
- Firebase Authentication(이메일/비밀번호), Cloud Firestore, Firestore Security Rules
- Vitest, Firebase Emulator 기반 Rules 테스트
- GitHub Actions(CI), JCloud(Nginx 정적 배포)
- JCloud에는 프런트엔드 `dist/` 결과물을 배포합니다.

Firebase 환경 변수가 없으면 로컬 데모 모드로 동작합니다. 데모 데이터는 브라우저 `localStorage`에 저장되며 Firebase 계정과 동기화되지 않습니다. 운영 빌드에서 Firebase 설정이 없으면 데모로 전환하지 않고 설정 오류 화면을 표시합니다.

## 시작하기

```bash
npm ci
cp .env.example .env.local
# Firebase 설정을 .env.local에 입력한 뒤 실행
npm run dev
```

Node.js 20 이상을 사용합니다(CI는 Node.js 22). Firebase Console에서 프로젝트와 웹 앱을 만들고 Authentication 이메일/비밀번호와 Firestore를 켭니다. `.env.local`에는 `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`를 입력합니다. 클라이언트 설정에는 비밀키를 넣지 말고, `.env.local`은 저장소에 커밋하지 마세요.

## 기능 확인 순서

1. 회원가입 또는 로그인 후 표시 이름을 설정합니다.
2. `/fridges`에서 냉장고를 만들고 초대 코드를 발급하거나, 코드를 입력해 가입을 신청합니다.
3. 주인이 신청을 승인하면 해당 냉장고에 소속됩니다. 한 계정이 여러 냉장고에 가입할 수 있습니다.
4. 냉장고 목록에서 공간을 바꾸면 선택한 `fid` 데이터만 열립니다. 냉장고 문서, 품목, 장보기, 구조 요청, 활동은 냉장고별로 분리됩니다.
5. 식재료를 등록하고 임박 순으로 살펴본 뒤 소비·폐기·나눔 상태로 기록합니다.
6. 다른 구성원의 임박 식재료를 구조 요청하고 소유자가 승인·거절합니다.
7. 장보기 목록, 활동 기록, 통계, 보유 재료 기반 레시피를 확인합니다.
8. `/community`에서 로그인 없이 글을 읽고, 로그인 후 글·댓글·좋아요·신고를 이용합니다.
9. 로그아웃하면 현재 냉장고 화면을 정리하고 로그인 화면으로 돌아갑니다.

임박 판정은 냉장 D-3, 냉동 D-14, 실온 D-7입니다. 품목은 삭제하지 않고 종료 상태로 보존합니다. 공개 글에는 냉장고 문서나 이메일을 참조하지 않고 작성자의 표시 이름과 사용자가 입력한 재료 태그만 담습니다.

냉장고 삭제는 설정에서 주인만 실행할 수 있습니다. 화면에서 먼저 목록에 반영해 대기 시간을 줄이고, 서버 삭제가 실패하면 기존 냉장고 선택 상태를 복구합니다. 서버에서는 냉장고 문서와 하위 데이터 조회를 병렬로 시작한 뒤 하나의 원자적 배치로 삭제합니다(최대 500개 문서). 삭제 대상의 데이터는 복구되지 않으므로 앱에서 확인 절차를 거칩니다.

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
posts/{pid}                          authorId, authorName, title, body, ingredients[]
  comments/{cid}, likes/{uid}, reports/{uid}
```

냉장고 소속은 `members` collection group의 `uid`로 조회하며, `users.fridgeId`에 단일 소속을 저장하지 않습니다. 냉장고별 `/fridge/:fid/:section` 경로와 스토어에서 선택한 `fid`를 검사하고, 모든 냉장고 데이터 접근은 해당 문서 하위 경로로 제한합니다. 초대 코드는 신청을 만들 때 확인하며, 냉장고 구성원 문서는 주인만 생성할 수 있습니다. `firestore.rules`는 냉장고 영역을 구성원에게 제한하고, 광장은 공개 읽기·로그인 쓰기를 허용합니다. 나머지 경로는 기본 거절합니다.

## 패턴 적용

| 패턴 | 구현 위치 | 화면에서 쓰는 역할 |
|---|---|---|
| Singleton | `src/firebase/index.js` | Firebase 앱·Auth·Firestore 인스턴스 단일화 |
| Repository | `src/repositories/*Repository.js` | Firestore 접근 및 로컬 데모 저장 분리 |
| Adapter | `src/adapters/ItemAdapter.js`, `PostAdapter.js` | Firestore 문서와 도메인 객체 변환 |
| Factory Method / Builder | `src/domain/item.js`, `src/domain/post.js` | 품목 기본값 및 글·품목 검증 |
| State / Strategy | `src/domain/item.js` | 품목 전이, 임박 판정과 정렬 정책 |
| Observer | `src/domain/events.js`, Repository 구독 | 품목·신청 변경 반영 |
| Command | `src/domain/commands.js` | 상태 전환과 Undo |
| Chain of Responsibility | `src/domain/item.js` | 등록값 순차 검사 |
| Facade | `src/services/FridgeService.js`, `CommunityService.js` | 화면에서 서비스 단위로 기능 호출 |
| Decorator | `src/domain/itemDecorators.js` | 임박·내 음식·구조 대기 배지 조합 |
| Proxy | `CachedPostRepository` | 공개 글 목록 결과 캐시 |

핵심 도메인 패턴 테스트는 `tests/domain/patterns.test.js`, Firestore 권한 테스트는 `tests/rules/firestore.rules.test.js`에 있습니다.

## 테스트와 빌드

```bash
npm test
npm run test:rules
npm run build
npm run preview
```

`npm run test:rules`는 Firestore Emulator를 자동으로 시작하고 종료합니다(JDK 21 필요). 화면을 에뮬레이터 데이터로 확인할 때만 아래 명령으로 Emulator를 직접 실행합니다.

```bash
npm run emulators
# 다른 터미널에서 실행
npm run seed:emulator
```

시드 명령은 주인·구성원·가입 대기 사용자, 냉장고 품목, 구조 요청, 장보기 항목, 댓글이 달린 광장 글 5개를 넣습니다. 이 스크립트는 `demo-fridge-rescue` Emulator 데이터만 초기화합니다.

### 최근 검증 결과 (2026-12-12)

| 검증 | 결과 | 위치 |
|---|---|---|
| 단위 테스트 | 15개 파일, 69개 통과 | `tests/domain/` |
| Rules 테스트 | 31개 통과 | `tests/rules/firestore.rules.test.js` |
| 프로덕션 빌드 | 성공 | `npm run build` |
| 코드 검사 | `git diff --check` 통과 | 변경 파일 |
| JCloud 배포 | 성공, Nginx 설정 검사 통과 | `deploy/jcloud-deploy.sh` |

냉장고 생성 직후 이전 구독에서 늦게 도착한 권한 오류가 새 냉장고 알림에 섞이지 않도록 현재 선택된 냉장고의 오류만 표시합니다. 삭제는 낙관적으로 목록에서 먼저 숨기며 서버 오류가 나면 상태를 복구합니다. 삭제 전 읽기는 냉장고 루트와 하위 컬렉션을 병렬로 시작합니다. 로그아웃 때 보호된 화면을 렌더링하지 않고 `#/login`으로 이동하는 회귀 테스트를 추가했습니다. 삭제 UI 이동, 오래된 구독 오류 차단, 로그아웃 경로를 포함한 단위 테스트 69개와 Rules 31개가 통과했습니다.

## JCloud 배포

`deploy/jcloud-deploy.sh`는 로컬에서 빌드한 뒤 SSH로 새 정적 릴리스를 올리고 Nginx 심볼릭 링크를 교체합니다. 환경 변수를 설정하고 실행합니다. PEM 키는 저장소에 두지 않습니다.

```bash
export JCLOUD_HOST=s.jedutools.io
export JCLOUD_PORT=11135
export JCLOUD_USER=ubuntu
export JCLOUD_KEY=/path/to/refrigerator-helper.pem
export JCLOUD_KNOWN_HOSTS=/path/to/known_hosts
./deploy/jcloud-deploy.sh
```

Hash 라우팅이라 새로고침 fallback은 필요하지 않습니다. 이 인스턴스의 HTTP 접속 주소는 `http://s.jedutools.io:21135/`입니다. Firebase Authentication 승인된 도메인에 `s.jedutools.io`를 추가하고, 배포 주소에서 가입·로그인·새로고침·저장을 확인합니다.

## Firebase 설정과 배포 확인

Firebase 웹 앱 설정은 `.env.local`에 두며, 이 파일은 저장소에 커밋하지 않습니다. 현재 사용 프로젝트 ID는 `refrigerator-helper-personal`입니다. 배포할 때도 이 환경 변수를 설정한 뒤 `deploy/jcloud-deploy.sh`를 실행해야 Firebase Authentication과 Firestore에 연결된 빌드가 올라갑니다. 환경 변수가 없는 로컬 개발 빌드는 데모 모드로 동작하며, 데모 데이터는 현재 브라우저에만 저장됩니다.

Rules와 색인은 아래 명령으로 프로젝트에 적용합니다. 배포 후 Auth의 승인된 도메인에 `s.jedutools.io`가 있는지 확인하고, 외부 브라우저에서 가입·로그인·가입 승인·개인칸 권한 거절·새로고침 후 데이터 유지를 점검합니다. 테스트 계정은 저장소나 README에 기록하지 않습니다.

```bash
npx firebase deploy --only firestore:rules,firestore:indexes --project refrigerator-helper-personal
```

## AI 활용

기능 브랜치와 Pull Request로 개발했고(`feature/join-approval`, `fix/community-popular-feed`, `feat/multi-fridge-membership`, `fix/valid-rules-test-invite-code` 등), CI에서 단위 테스트·Rules 테스트·빌드를 실행합니다. 코드 작성과 리팩터링, 테스트 작성에는 OpenAI Codex를, 설계·검토·문서 정리에는 Anthropic Claude를 보조로 사용했습니다. 요구사항과 우선순위 결정, 화면 점검, Firebase 배포와 테스트 실행은 직접 수행했습니다. 가입 승인 흐름의 화면 구성은 이전 과제 저장소 `study-recruitment-management`를 참고했습니다.
