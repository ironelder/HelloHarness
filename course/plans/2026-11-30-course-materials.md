# HelloHarness 교재 작성 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 학습자가 0단계를 바로 시작할 수 있도록 과정 뼈대(`PROGRESS.md`·`.gitignore`)와 0단계 문서를 만들고, 이후 단계 문서를 같은 형식으로 이어 쓰는 절차를 정함

**Architecture:** 교재는 `course/` 아래 md 문서. 단계 문서는 진행에 맞춰 한 단계씩 씀(설계 §5). 강의에 적는 명령·설정은 scratchpad 의 참고 풀이로 직접 돌려 확인한 뒤에만 적음. 참고 풀이는 저장소에 넣지 않음(학습자가 직접 작성 — 설계 §5)

**Tech Stack:** Markdown, Node 24, TypeScript(`tsc`), Ollama `qwen3.5:4b`

**Spec:** `course/DESIGN.md`

## Global Constraints

- 루트에는 `README.md` 만. 모든 파일은 `course/`·`harness/` 아래
- 하네스 코드는 학습자가 작성. 교재 작성자는 `harness/` 에 파일을 만들지 않음
- 회사 문서·이름·경로는 저장소에 어떤 형태로도(인코딩·압축 포함) 넣지 않음. 회사 문서 연습은 git 제외 `course/private/` 에서만
- 문체 = 해요체·쉬운 말, 한 번에 새 개념 1~2개, Kotlin 대응 표, (복습)/(새로) 구분은 설계 §6 표와 같게
- 공부용 Ollama 서버 = `127.0.0.1:11435`, `OLLAMA_NO_CLOUD=1`. 11434 서버는 쓰지 않음
- 커밋·push 는 학습자가 `!` 로 실행. 교재 작성자는 명령 전문만 제시

## Review Focus

1. 회사망에서 npm registry 가 막혀 `npm install typescript` 가 실패하는 경우 → 0단계 문서에 실패 문구와 확인 방법이 있어야 함(Task 2 Step 2 에서 실제 설치로 확인)
2. 공부용 서버를 안 띄우고 실행 → 0단계 "확인하기"에 서버 응답 확인 명령과 연결 실패 시 메시지 예시
3. 상대 경로 import 에 `.ts` 확장자를 빼서 Node 실행이 실패하는 경우 → 0단계 강의에 규칙과 오류 문구(Task 2 Step 2 에서 재현)
4. 회사 문서를 `course/private/` 밖에 둬서 git 에 잡히는 경우 → Task 1 에서 `git check-ignore` 로 제외 확인, `PROGRESS.md` 에 규칙 1줄
5. 타입이 틀려도 `node` 실행은 성공해서 학습자가 통과로 착각 → 0단계 과제에 "일부러 타입 오류를 넣고 `node` 실행과 `tsc --noEmit` 결과 비교" 포함

---

### Task 1: 과정 뼈대

**Files:**
- Create: `course/PROGRESS.md`, `course/.gitignore`
- Modify: `README.md` (과정 절에 PROGRESS 링크 1줄)

**Interfaces:**
- Produces: `PROGRESS.md` 단계 표 열 = `단계 | 주제 | 상태 | 채점 한 줄 요약 | 문서`. 상태 값 = `대기`·`진행 중`·`완료`. 이후 모든 단계 문서가 이 표 한 행을 갱신함

- [ ] **Step 1:** `course/.gitignore` 에 `private/` 1줄 작성
- [ ] **Step 2:** 확인 — `mkdir -p course/private && touch course/private/probe.md && git -C ~/Project/Study/HelloHarness check-ignore -v course/private/probe.md` → `course/.gitignore:1:private/` 출력. 확인 뒤 `probe.md` 삭제
- [ ] **Step 3:** `PROGRESS.md` 작성 — 학습 방식 4줄(강의→과제→채점→보충, 코드는 학습자 작성), 단계 표 0~8(8 은 "(선택)", 전부 `대기`), 자주 틀린 점 절(기초 과정에서 넘어온 항목: `function` 키워드 누락·`.size()`→`.length`·대문자 `String`·`catch (e: any)` — 기초 과정 `PROGRESS.md` §자주 틀린 점에서 옮김), 회사 문서 규칙 1줄
- [ ] **Step 4:** `README.md` 과정 절에 `진도는 [course/PROGRESS.md](course/PROGRESS.md)` 추가
- [ ] **Step 5:** 회사 단어 검사 — 검사 단어 목록은 저장소 밖 로컬 파일에 두고 `grep -rniwEf <저장소 밖 단어 목록> ~/Project/Study/HelloHarness --exclude-dir=.git` → 0건, 커밋 작성자 정보도 `git -C ~/Project/Study/HelloHarness log --all --format='%an %ae %cn %ce %s' | grep -ciwEf <저장소 밖 단어 목록>` → 0 (단어 목록을 저장소 안 문서에 적지 않음)
- [ ] **Step 6:** 커밋 명령은 Task 2 끝에 교재 전체를 1개로 묶어 제시(두 Task 가 `PROGRESS.md` 를 같이 고침)

### Task 2: 0단계 문서 `course/00-setup.md`

**Files:**
- Create: `course/00-setup.md`
- Modify: `course/PROGRESS.md` (0단계 행 → `진행 중`, 문서 링크)
- 참고 풀이(저장소 밖): `<scratchpad>/hh-ref/00/`

**Interfaces:**
- Consumes: Task 1 의 `PROGRESS.md` 단계 표 형식
- Produces: 이후 단계 문서가 따르는 절 순서(설계 §8) = 목표 → 강의 → Kotlin 대응 → 과제 → 확인하기 → 내 답 → 채점·피드백 → 보충. 학습자 프로젝트의 고정 이름 = `harness/package.json` 의 scripts `typecheck`(`tsc --noEmit`)·`start`(`node src/main.ts`), 소스 폴더 `harness/src/`, 연습 파일 폴더 `harness/playground/`, git 제외 `harness/.gitignore`(`node_modules/`·`logs/`)

- [ ] **Step 1: 참고 풀이를 scratchpad 에서 만듦** — `npm init -y`, `"type": "module"`, `npm install -D typescript @types/node@24`, `tsconfig.json`(strict + Node 24 가 바로 실행할 수 있는 설정), `src/main.ts` 가 `src/greet.ts` 를 import
- [ ] **Step 2: 강의에 적을 결과를 실제로 확인** — 아래가 전부 기대대로일 때만 문서에 씀
  - `npm run typecheck` → 출력 없이 종료 코드 0
  - `npm start` → 인사 문장 1줄
  - import 에서 `.ts` 를 빼면 → Node 오류 문구 1줄 기록(Review Focus 3)
  - `string` 자리에 숫자를 넣으면 → `node` 는 실행되고 `tsc --noEmit` 은 `error TS2345` (Review Focus 5)
  - `npm ping` → registry 응답 확인(Review Focus 1). 문서에는 설치 전 `npm ping` 으로 먼저 확인하고, 실패하면 그 출력 전체를 "내 답"에 붙이라고 안내
  - 서버: `OLLAMA_HOST=127.0.0.1:11435 OLLAMA_NO_CLOUD=1 ollama serve` 를 별도 터미널에서 실행 → `curl -s http://127.0.0.1:11435/api/version` 버전 JSON, `OLLAMA_HOST=127.0.0.1:11435 ollama list` 에 `qwen3.5:4b`. 확인 뒤 띄운 서버만 종료
- [ ] **Step 3: 문서 작성** — 준비물 = VS Code 설치 권장(설계 §10, 지금 Mac 에는 Android Studio 만 있음). 강의 = 하네스는 모델을 부르는 프로그램 / Node 는 실행만, `tsc` 는 검사만 / `package.json`·`tsconfig.json` 각 줄의 뜻 / `import`·`export` (새로). Kotlin 대응 표 = Gradle↔npm, `build.gradle`↔`package.json`, Kotlin 컴파일 오류↔`tsc` 오류. 과제 = 학습자가 Step 1 의 구조를 직접 만들고 Step 2 의 확인을 직접 실행(풀이 코드는 싣지 않음, 파일 이름·명령·기대 출력만). 채점 기준 = 설계 §6 0단계 기준 + 타입 오류 비교 결과
- [ ] **Step 4: 문서 검사** — 문서의 명령을 Step 2 결과와 한 줄씩 대조, 회사 단어 검사(Task 1 Step 5 명령) 0건, 풀이 코드 블록이 들어가지 않았는지 확인
- [ ] **Step 5:** `PROGRESS.md` 0단계 행 갱신 후 학습자에게 교재 전체 커밋 명령 1개 제시: `! git -C ~/Project/Study/HelloHarness add README.md course && git -C ~/Project/Study/HelloHarness commit -m "과정 설계·진도표·0단계 문서 추가"`

## 이후 단계 문서 (1~8단계, 같은 절차를 반복)

앞 단계 채점이 끝나면 다음 단계 문서를 Task 2 와 같은 순서로 씀: scratchpad 참고 풀이 → 확인 → 문서 → 검사 → PROGRESS 갱신 → 커밋 명령 제시. 앞 단계의 자주 틀린 점을 다음 단계 보충 과제에 반영함. 각 단계의 "끝났다고 보는 기준"과 통과 판정은 설계 §6·§8-1 을 그대로 씀.
