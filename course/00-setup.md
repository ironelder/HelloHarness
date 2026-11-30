# 0단계 — 준비: npm·TypeScript·타입 검사·공부용 모델 서버

## 목표

- `harness/` 를 TypeScript 프로젝트로 만들고, `.ts` 파일을 실행하는 방법과 타입을 검사하는 방법을 구분해요
- 하네스가 부를 모델 서버(공부용 Ollama)를 띄우고 응답을 확인해요

끝났다고 보는 기준: `.ts` 파일을 Node 로 실행하고, 타입 검사를 통과하고, 11435 서버 응답을 확인하면 끝이에요

## 준비물

- **VS Code 설치 (권장)**: 타입 오류를 저장하기 전에 빨간 줄로 보여 줘요. TypeScript Playground 에서 보던 것과 같아요. 설치한 뒤 `HelloHarness` 폴더를 통째로 열어요
- Node 24·Ollama·`qwen3.5:4b` 는 이미 이 Mac 에 있어요

## 강의

### 1. 하네스는 "모델을 부르는 프로그램"이에요

이 과정에서 만드는 하네스는 AI 모델을 직접 계산하지 않아요. 모델 서버(Ollama)에 HTTP 요청을 보내고, 돌아온 답을 처리해요. 그래서 TypeScript 로 만들어도 돼요. 0단계는 그 프로그램을 쓸 작업장을 만드는 단계예요.

### 2. 실행하는 도구와 검사하는 도구는 따로예요 (새로)

| 도구 | 하는 일 | 하지 않는 일 |
|---|---|---|
| `node 파일.ts` | 타입 표시를 지우고 나머지를 **실행** | 타입이 맞는지 검사하지 않음 |
| `tsc --noEmit` | 타입이 맞는지 **검사**만 함 (`--noEmit` = 결과 파일을 만들지 않음) | 실행하지 않음 |

Node 는 타입이 틀려도 그냥 실행해요. 그래서 이 과정에서는 **항상 타입 검사를 먼저 하고, 통과하면 실행**해요. 과제 6에서 직접 확인해요.

### 3. `package.json` — 프로젝트 설명서 (새로)

npm 프로젝트의 이름·의존성·명령을 적는 파일이에요. 이 과정에서 정해 둘 값은 세 가지예요.

| 항목 | 값 | 뜻 |
|---|---|---|
| `"type"` | `"module"` | `import`·`export` 문법을 씀 |
| `scripts.typecheck` | `tsc --noEmit` | `npm run typecheck` 로 타입 검사 |
| `scripts.start` | `node src/main.ts` | `npm start` 로 실행 |

`npm install -D` 로 설치한 것은 개발할 때만 쓰는 도구라서 `devDependencies` 에 들어가요. 받은 파일은 `node_modules/` 에 쌓이고, 정확한 버전은 `package-lock.json` 에 기록돼요.

Node 기능의 타입(`@types/node`)은 **`@types/node@24`** 처럼 쓰는 Node 판(24)에 맞춰 받아요. 판을 정하지 않으면 더 새 Node 의 타입이 들어와서, Node 24 에 없는 기능도 타입 검사를 통과해 버려요.

### 4. `tsconfig.json` — 타입 검사 규칙 (새로)

`tsc` 가 어떤 규칙으로 검사할지 정하는 파일이에요. 이 과정에서 쓸 설정이에요.

| 설정 | 값 | 왜 |
|---|---|---|
| `target` | `"esnext"` | 최신 문법 기준 |
| `module` | `"nodenext"` | Node 방식의 `import` 규칙을 따름 |
| `types` | `["node"]` | Node 기능(`process`·파일 읽기 등)의 타입을 씀. TypeScript 7 은 기본값이 `[]` 라서 꼭 적어야 해요 |
| `strict` | `true` | 엄격한 검사. Kotlin 의 null 안전성처럼 "없을 수 있는 값"을 확인하게 해요 |
| `noUncheckedIndexedAccess` | `true` | 배열에서 `arr[0]` 으로 꺼낸 값이 없을 수도 있다고 봐요. Kotlin 의 `getOrNull(0)` 과 비슷해요 |
| `noEmit` | `true` | 검사만 하고 결과 파일을 만들지 않음 (실행은 Node 가 함) |
| `allowImportingTsExtensions` | `true` | `import ... from './greet.ts'` 처럼 `.ts` 를 붙여 쓰게 해 줌. Node 가 `.ts` 파일을 직접 실행하려면 확장자가 필요해요 |
| `erasableSyntaxOnly` | `true` | Node 가 지울 수 없는 문법(`enum` 등)을 못 쓰게 막음 |
| `verbatimModuleSyntax` | `true` | 타입만 가져오는 import 는 `import type` 으로 쓰게 함 |
| `skipLibCheck` | `true` | 설치한 라이브러리 안쪽은 검사하지 않음 |

그리고 바깥에 `"include": ["src"]` 를 둬서 `src/` 안의 파일만 검사해요.

### 5. `import`·`export` (새로)

다른 파일의 함수를 쓰려면 그 파일에서 `export` 하고, 쓰는 파일에서 `import` 해요. Kotlin 은 같은 패키지면 import 없이 쓰지만, TypeScript 는 **파일마다** import 해요. 이 과정 설정에서는 경로 끝에 **`.ts` 를 붙여요**(`'./greet.ts'`). 확장자를 빼면 어떻게 되는지는 과제 6에서 확인해요.

**주의:** 확장자를 빼면 tsc 오류 문구가 `Did you mean './greet.js'?` 라고 권해요. 이 과정에서는 **`.js` 가 아니라 `.ts` 로 고쳐요.** `.js` 로 고치면 타입 검사는 통과하지만 실행은 실패해요. 이것도 과제 6에서 직접 봐요.

## Kotlin 대응

| TypeScript·Node | Kotlin·Android |
|---|---|
| npm | Gradle (라이브러리 받기·명령 실행) |
| `package.json` | `build.gradle.kts` |
| `npm install -D` 로 받은 도구 | 빌드할 때만 쓰는 플러그인·도구 |
| `npm run typecheck` (`tsc --noEmit`) | 컴파일해서 오류만 확인하기 |
| `npm start` (`node src/main.ts`) | 앱 실행 |
| `tsc` 오류 번호(`TS` + 숫자) | Kotlin 컴파일 오류 메시지 |
| `export` / `import` | Kotlin 은 따로 적지 않으면 모두 공개(`public`)지만, TS 는 `export` 를 붙인 것만 다른 파일에서 쓸 수 있어요. 가져올 때는 파일마다 `import`, 경로에 확장자까지 |

## 과제

모든 파일은 `harness/` 안에 만들어요. 루트(`HelloHarness/`)에는 아무것도 만들지 않아요.

**과제 1. 편집기**: VS Code 를 설치하고 `HelloHarness` 폴더를 열어요 (권장)

**과제 2. npm 프로젝트 만들기**

먼저 `harness/` 로 들어가서 npm 저장소에 닿는지만 확인해요. `pwd` 가 `.../HelloHarness/harness` 로 끝나야 해요. 루트에서 npm 을 실행하면 루트에 파일이 생겨요

```
mkdir -p ~/Project/Study/HelloHarness/harness && cd ~/Project/Study/HelloHarness/harness && pwd
npm ping
```

`npm ping` 출력에 `PONG` 이 없으면 **여기서 멈추고** 출력을 "내 답"에 붙여요. 회사망에서 막히면 `ECONNREFUSED`·`ETIMEDOUT`·`SELF_SIGNED_CERT_IN_CHAIN` 같은 단어가 보여요. `PONG` 이면 이어서 실행해요

```
npm init -y
npm pkg set type=module scripts.typecheck="tsc --noEmit" scripts.start="node src/main.ts"
npm install -D typescript @types/node@24
npx tsc -v
```

`npm install` 출력에 `npm error` 로 시작하는 줄이 있으면 멈추고 그 출력을 "내 답"에 붙여요. `npx` 는 이 프로젝트 `node_modules` 에 설치된 도구를 실행하는 명령이에요(Kotlin 프로젝트에서 전역 gradle 대신 `./gradlew` 를 쓰는 것과 비슷해요)

**과제 3. `tsconfig.json`**: `harness/tsconfig.json` 을 직접 써요. 강의 4번 표의 설정 10개를 `compilerOptions` 안에 넣고, `"include": ["src"]` 를 둬요. (`npx tsc --init` 이 만들어 주는 파일은 이 과정 설정과 달라서 쓰지 않아요)

**과제 4. `.gitignore`**: `harness/.gitignore` 를 만들고 `node_modules/` 와 `logs/` 두 줄을 적어요. `logs/` 는 5단계에서 대화 기록을 둘 폴더예요

**과제 5. 첫 코드**: 두 파일을 직접 써요

- `harness/src/greet.ts` — 이름(`string`)을 받아 `안녕하세요, <이름> 님` 을 돌려주는 함수 `greet` 를 `export`
- `harness/src/main.ts` — `greet` 를 `import` 해서 `greet('하네스')` 결과를 출력하고, 다음 줄에 `Node <버전>` 을 출력 (`process.version` 사용)

그다음 `npm run typecheck` → `npm start` 순서로 실행해요.

**과제 6. 일부러 틀려 보기**: 하나씩 바꿔서 **먼저 결과를 짐작해 적고**, 실행한 뒤 실제 결과를 적어요. 확인이 끝나면 원래대로 되돌려요

- (가) `main.ts` 의 import 경로에서 `.ts` 를 빼고 → `npm run typecheck` 와 `npm start`
- (가-2) 이번엔 tsc 가 권하는 대로 `.js` 로 바꾸고 → `npm run typecheck` 와 `npm start`
- (나) `greet('하네스')` 를 `greet(42)` 로 바꾸고 → `npm start` 먼저, 그다음 `npm run typecheck`
- (다) `tsconfig.json` 의 `types` 를 `[]` 로 바꾸고 → `npm run typecheck`

**과제 7. 공부용 모델 서버**: 이 Mac 의 기본 포트 11434 는 다른 프로그램이 쓰고 있어서, 공부용 서버를 11435 에 따로 띄워요. 공부할 때마다 **새 터미널 창**에서 띄우고 그 창은 열어 둬요

```
OLLAMA_HOST=127.0.0.1:11435 OLLAMA_NO_CLOUD=1 ollama serve
```

다른 터미널에서 확인해요

```
curl -sS http://127.0.0.1:11435/api/version; echo " exit=$?"
OLLAMA_HOST=127.0.0.1:11435 ollama list
```

`OLLAMA_NO_CLOUD=1` 은 Ollama 의 인터넷 모델(cloud) 기능을 꺼서, 질문이 이 Mac 밖으로 나가지 않게 해요.

마지막으로 서버 창에서 `Ctrl+C` 로 끈 뒤, 첫 번째 `curl` 줄을 다시 실행해서 어떻게 되는지 적어요. 이 실패 문구는 1단계에서 만들 "알기 쉬운 오류 메시지"와 비교할 재료예요

## 확인하기

정상일 때 기대 출력이에요. 과제 6의 결과는 "내 답"을 적은 뒤 맨 아래에서 펼쳐 봐요.

`npm run`·`npm start` 는 실행 전에 `> harness@1.0.0 typecheck`, `> tsc --noEmit` 같은 머리줄 2줄을 먼저 찍어요. 아래 표는 그 머리줄을 뺀 출력이에요.

| 명령 | 기대 출력 |
|---|---|
| `npm ping` | `PONG` 이 들어간 줄 |
| `npx tsc -v` | `Version 7.x.x` |
| `npm run typecheck` 후 `echo $?` | 머리줄 말고 출력 없음, `0` |
| `npm start` | `안녕하세요, 하네스 님` 과 `Node v24.x.x` 두 줄 |
| `curl -sS .../api/version` (서버 켬) | `{"version":"..."} exit=0` |
| `OLLAMA_HOST=127.0.0.1:11435 ollama list` | 목록에 `qwen3.5:4b` |
| `curl -sS .../api/version` (서버 끔) | `curl: (7) Failed to connect to 127.0.0.1 port 11435 ...: Couldn't connect to server exit=7` |

## 내 답

(여기에 적어 주세요. 코드는 `harness/` 파일을 직접 볼게요)

이 문서는 공개 저장소에 올라가요. 출력을 붙이기 전에 `/Users/<계정>` 같은 내 Mac 경로는 `~` 로, 회사 주소가 보이면 `<사내 주소>` 로 바꿔서 붙여요. 출력 전체를 붙이지 않고 **오류 이름이 든 첫 줄만**(예: `ERR_MODULE_NOT_FOUND`, `error TS2835`) 적어도 채점에는 충분해요.

(2026-11-30, 대화로 진행한 내용을 기록)

1. `npm ping`·`npx tsc -v` 결과: `npm init -y` 성공, 설치 중 `sypescript` 오타로 `npm error code E404` → 바로 고쳐 설치, `Version 7.0.2`
2. `npm run typecheck`·`npm start` 결과: 처음엔 `TS1068`(class 안에 `function`) → 고친 뒤 검사 통과했지만 출력 없음(`main()` 을 부르지 않음) → 고친 뒤 `안녕하세요, 하네스 님` / `Node v24.6.0`
3. 과제 6 — 실제 결과 (짐작은 적지 않음)
   - (가) start: `ERR_MODULE_NOT_FOUND`
   - (가-2) typecheck: 통과 / start: `ERR_MODULE_NOT_FOUND`
   - (나) `greet(123)` start: `안녕하세요, 123 님` 출력 / typecheck: `error TS2345`
   - (다) start: 실행됨, VS Code 에 빨간 줄
4. 과제 7 — 서버 켬: `{"version":"0.40.16"} exit=0`, 목록에 `qwen3.5:4b` / 서버 끔: `curl: (7) ... Couldn't connect to server exit=7`, `ollama list` 는 `Error: could not connect to ollama server, run 'ollama serve' to start it`
5. 막힌 곳·궁금한 점: `greet.ts` 를 class 로 감쌌다가 고침, `main` 함수를 부르지 않아 출력이 없었음

<details>
<summary>과제 6 결과 — "내 답"을 적은 뒤 펼쳐 보기</summary>

| 과제 | 타입 검사(`npm run typecheck`) | 실행(`npm start`) |
|---|---|---|
| (가) `.ts` 뺌 | `error TS2835: Relative import paths need explicit file extensions ...` | `Error [ERR_MODULE_NOT_FOUND]: Cannot find module .../src/greet` |
| (가-2) `.js` 로 바꿈 | 통과(오류 없음) | `ERR_MODULE_NOT_FOUND` — 검사는 통과했는데 실행이 실패 |
| (나) `greet(42)` | `error TS2345: Argument of type 'number' is not assignable to parameter of type 'string'.` | `안녕하세요, 42 님` — 타입이 틀려도 실행됨 |
| (다) `types: []` | `error TS2591: Cannot find name 'process'. ...` | (해당 없음) |

</details>

## 채점·피드백

(제출하면 채점해요. 기준은 아래와 같아요)

- 위 "끝났다고 보는 기준" 3가지
- 과제 6의 네 가지((가)·(가-2)·(나)·(다))를 직접 확인해 적었는지
- 파일이 모두 `harness/` 안에 있고 루트에 새 파일이 없는지
- `harness/.gitignore` 에 `node_modules/`·`logs/` 가 있는지, `node_modules/` 가 커밋되지 않았는지
- `tsconfig.json` 에 강의 4번의 설정 10개와 `"include": ["src"]` 가 있는지
- "내 답"에 `/Users/<계정>` 같은 Mac 경로가 남지 않았는지

### 채점 (2026-11-30) — 통과

| 기준 | 결과 |
|---|---|
| `.ts` 실행·타입 검사 통과·11435 서버 응답 | 통과 |
| 과제 6 네 가지 | 통과 — (나)·(가-2) 는 검사와 실행을 둘 다 비교함. 짐작을 먼저 적는 부분은 빠짐 |
| 파일 위치·루트에 새 파일 없음 | 통과 |
| `.gitignore`·`tsconfig.json` 10개 설정·`include` | 통과 (`tsconfig.json` 은 들여쓰기만 들쭉날쭉 → `Shift + Option + F` 로 정리 가능) |
| Mac 경로 미포함 | 통과 |

피드백
- 처음 코드의 실수 두 가지는 모두 Kotlin·Java 습관이었어요. ① 함수를 `class` 로 감쌈 → TypeScript 는 파일 맨 위에 함수를 바로 둠 ② `function main()` 을 만들고 부르지 않음 → Node 에는 자동으로 불리는 `main` 이 없고 파일을 위에서 아래로 실행
- "타입 검사 통과 ≠ 실행 성공"(가-2)과 "타입 오류여도 실행됨"(나)을 둘 다 직접 확인했어요 → 앞으로 검사와 실행을 둘 다 함
- 패키지 이름 오타(`sypescript`)는 404 로 끝나 다행이었지만, 그 이름의 패키지가 실제로 있으면 설치돼 버려요 → 설치 전 이름 한 번 더 확인

## 보충

(채점 뒤 필요하면 추가해요)

## 단계를 마치면

교재 파일(README·`course/`) 커밋이 아직 남아 있으면 그것부터 커밋해요. 그다음 `node_modules/` 가 git 에서 빠지는지 확인하고 커밋해요

```
! git -C ~/Project/Study/HelloHarness check-ignore -v harness/node_modules
! git -C ~/Project/Study/HelloHarness add harness course/00-setup.md course/PROGRESS.md
! git -C ~/Project/Study/HelloHarness commit -m "0단계 준비 완료"
```

첫 줄은 `harness/.gitignore:1:node_modules/` 처럼 나와야 해요. 아무것도 안 나오면 `node_modules/` 가 커밋될 수 있으니 멈춰요.

`!` 는 Claude Code 입력창에서 셸 명령을 실행할 때 붙이는 표시예요. 일반 터미널 창에서 실행할 때는 `!` 를 빼요.
