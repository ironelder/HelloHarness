# 4단계 — 도구 추가와 묻고 답하기

## 목표

- 파일 목록 도구 `list_files` 와 글자 찾기 도구 `search` 를 더해요
- 도구 이름으로 함수를 찾는 등록표 `TOOLS` 를 만들어요
- 작업 폴더를 실행할 때 정하고, `course/` 문서에 물으면 `(파일:줄)` 출처를 붙여 답하게 해요. 문서에 없으면 모른다고 답하게 해요

끝났다고 보는 기준: `search` 가 `파일:줄: 내용` 을 돌려줌, 못 찾으면 그 사실을 모델에게 돌려줌, 없는 도구 이름이 와도 멈추지 않음(모두 테스트로 확인). 모델의 출처 인용과 "모른다" 답은 기록으로 남김(질문 4개 × 3회). 끝 과제는 기록을 보고 실패를 "모델 탓 / 하네스 탓"으로 가르기. 선택 과제는 회사 문서 폴더를 작업 폴더로 지정해 묻고 답하기(결과는 `course/private/` 에만)

## 강의

### 1. 칸 이름이 정해지지 않은 객체 — `Record`

3단계의 도구 요청 `arguments` 는 `{ path: string }` 이었어요. `search` 는 `path` 가 아니라 `query`(찾을 글자)를 받아요. 도구마다 칸 이름이 달라서 "칸 이름은 아무 글자, 값은 글자"인 타입을 써요.

```ts
export type ToolArgs = Record<string, string>   // Kotlin Map<String, String>

interface ToolCallFunction {
    name: string,
    arguments: ToolArgs
}
```

없는 칸을 꺼내면 `undefined` 예요.

```bash
node -e "const args = { query: '보물' }; console.log(args['query'], args['path'])"
# 보물 undefined
```

`harness/tsconfig.json` 에 `noUncheckedIndexedAccess` 가 켜져 있어서, `args.path` 의 타입은 `string | undefined` 예요. Kotlin `map["path"]` 가 `String?` 인 것과 같아요.

### 2. 도구 함수 모양 맞추기

세 도구 함수를 모두 같은 모양으로 맞춰요. 그래야 다음에 한 표에 넣을 수 있어요.

```ts
(root: string, args: ToolArgs) => Promise<string>
```

받은 값 확인은 각 도구가 해요. `readFileTool` 은 `args.path` 가 없으면 `읽을 파일 경로(path)가 없어요` 를 돌려줘요.

함수 모양을 바꾸면 부르는 곳을 사람이 찾아다닐 필요가 없어요. `tsc` 가 전부 알려 줘요(이번에는 2개 파일에서 4곳).

### 3. 파일 목록 — `readdir` 와 `stat`

```bash
node -e "import('node:fs/promises').then(async fs => console.log(await fs.readdir('../course', { recursive: true })))"
```

`recursive: true` 는 안쪽 폴더까지 들어가고, **작업 폴더 기준 경로**를 돌려줘요. 폴더 이름(`plans`)도 섞여 있어서 `stat(…).isFile()` 로 파일만 남겨요.

| 코드 | 결과 |
|---|---|
| `path.join()` | `.` (조각이 없으면 "지금 폴더") |
| `path.join('playground', 'README.md')` | `playground/README.md` |
| `['a','b','c'].join()` | `a,b,c` (구분자를 안 주면 쉼표) |
| `['a','b','c'].join('\n')` | 줄마다 하나 |
| `['tool-request.json','start.txt','README.md','hint.txt'].sort()` | `README.md` 가 맨 앞 |

- `readdir` 가 준 이름은 작업 폴더 기준이에요. `stat(name)` 은 **실행 위치**(`harness/`) 기준으로 찾아서 `ENOENT` 가 나요. `path.join(root, name)` 으로 붙여야 해요
- `sort()` 는 글자 번호로 비교해요. 대문자 `R`(82)이 소문자 `h`(104)보다 앞이에요. Kotlin `sorted()` 도 같아요

### 4. 글자 찾기 — `search`

```ts
text.split('\n').forEach((line, index) => {
    if (…) hits.push(`${file}:${index + 1}: ${line.slice(0, MAX_LINE)}`);
});
```

- `forEach((line, index) => …)` 는 Kotlin `forEachIndexed { index, line -> … }` 예요
- `index` 는 0부터 세요. 사람이 말하는 줄 번호는 `index + 1` 이에요(3단계 `splice` 의 자리 번호와 같은 이야기)
- 못 찾으면 `찾지 못했어요: <검색어>` 를 돌려줘요. 오류가 아니라 **도구 결과**라서 모델이 읽어요
- 빈 검색어는 모든 줄에 들어 있어요(`'abc'.includes('')` 는 `true`). 그래서 먼저 막아요

### 5. 결과 줄이기 — 상한

`course/` 에서 `모델` 을 찾으면 92줄, 11,323자가 나와요. 모델의 창(4096 토큰)에 비해 너무 많아요.

```ts
const MAX_HITS = 20;    // 20줄까지 + "... N줄 더 있어요"
const MAX_LINE = 200;   // 한 줄은 200자까지
```

| | 줄 | 글자 |
|---|---|---|
| 상한 없음 | 92 | 11,323 |
| 상한 둠 | 21 (20 + 알림 1) | 1,632 |

`limitHits` 를 만든 것과 `searchTool` 이 그걸 부르는 것은 따로예요. 만들기만 하면 테스트(`limitHits` 따로 시험)는 통과하고 실제 결과는 그대로 92줄이에요. 그래서 테스트와 별도로 실제 값을 넣어 재 봐요.

### 6. 도구 설명서 두 장

모델은 도구 코드를 못 봐요. 우리가 보내는 설명서(`Tool`)만 봐요.

| 상수 | `name` | 받는 칸 |
|---|---|---|
| `LIST_FILES_TOOL` | `list_files` | 없음(`properties: {}`, `required` 없음) |
| `SEARCH_TOOL` | `search` | `query` — 설명 "찾을 글자. 짧은 낱말 하나" |

- `"type": "tool"` 이라고 잘못 쓰면 `TS2322: Type '"tool"' is not assignable to type '"function"'`. `Tool` 의 `type: 'function'` 은 그 글자 하나만 허락하는 타입이에요
- 설명 안에 큰따옴표(`"파일:줄: 내용"`)가 있으면 바깥은 작은따옴표로 감싸요

### 7. 도구 등록표 `TOOLS` 와 함수 타입

```ts
export interface ToolEntry {
    definition: Tool,
    run: (root: string, args: ToolArgs) => Promise<string>
}

export const TOOLS: Record<string, ToolEntry> = {
    read_file: { definition: READ_FILE_TOOL, run: readFileTool },
    list_files: { definition: LIST_FILES_TOOL, run: listFilesTool },
    search: { definition: SEARCH_TOOL, run: searchTool }
}
```

| TypeScript | Kotlin |
|---|---|
| `(name: string) => string` | `(String) -> String` |
| `object` | `Any` |

- `run: object` 로 써도 담을 때는 통과해요(함수도 객체). 꺼내서 부를 때 `TS2349: This expression is not callable.` 가 나요
- 함수 타입으로 적으면 모양이 다른 함수를 넣을 때 바로 잡아요. `run: limitHits` → `TS2322 … Types of parameters 'hits' and 'root' are incompatible.` (`object` 일 때는 오류 없음)
- `TOOLS` 는 파일 맨 아래에 둬요. 파일을 불러오는 순간 만들어져서, 안에서 쓰는 설명서 상수가 위에 먼저 있어야 해요
- 칸 이름과 설명서 `name` 이 같은지 테스트로 지켜요(`Object.entries(TOOLS)` = Kotlin `for ((name, entry) in map)`)

### 8. 이름으로 실행 — `runTool`

```ts
export async function runTool(root: string, name: string, args: ToolArgs): Promise<string> {
    const entry = TOOLS[name];
    if (entry === undefined) return `없는 도구예요: ${name}`;
    return entry.run(root, args);
}
```

- `TOOLS[name]` 의 타입은 `ToolEntry | undefined` 예요. 확인 없이 `TOOLS[name].run(…)` 을 쓰면 `TS2532: Object is possibly 'undefined'.`
- 없는 도구 이름이면 오류를 던지지 않고 메시지를 돌려줘요. 던지면 `main.ts` 의 `catch` 가 `splice` 로 질문을 지워서, 모델은 무엇이 틀렸는지 모른 채 끝나요. 메시지로 돌려주면 모델이 읽고 다시 요청할 수 있어요(3단계에서 밖 경로를 거절 메시지로 돌려준 것과 같은 생각)
- `main.ts` 밖의 함수로 둔 이유: 모델 없이 테스트로 "없는 도구 이름이 와도 멈추지 않음"을 지킬 수 있어요

### 9. `main.ts` 연결

```ts
const TOOL_LIST = Object.values(TOOLS).map(tool => tool.definition);   // Kotlin TOOLS.values.map { it.definition }
…
console.log(`[도구 요청] ${call.function.name} ${JSON.stringify(call.function.arguments)}`);
const result = await runTool(WORK_DIR, call.function.name, call.function.arguments);
```

- `search` 는 `query`, `list_files` 는 받는 칸이 없어요. `.path` 로 찍으면 둘 다 `undefined` 라서 `JSON.stringify` 로 찍어요. `list_files` 는 `{}` 로 나와요

### 10. 작업 폴더를 실행할 때 정하기 — `process.argv`·`??`

```bash
node src/main.ts ../course   # course 폴더에서 일함
node src/main.ts             # playground
```

| 자리 | 값 |
|---|---|
| `process.argv[0]` | node 프로그램 경로 |
| `process.argv[1]` | `src/main.ts` 의 전체 경로 |
| `process.argv[2]` | `'../course'` |

```ts
const WORK_DIR = process.argv[2] ?? `playground`;
```

- `a ?? b` 는 Kotlin `a ?: b` 예요. `undefined`·`null` 일 때만 오른쪽을 써요. `'' ?? 'playground'` 는 `''` 예요

### 11. 시스템 메시지 — 부탁과 보장

| | 누가 | 확인 방법 |
|---|---|---|
| `search` 결과가 `파일:줄: 내용` 모양 | 하네스 | 테스트 (항상 지켜짐) |
| 없는 도구 이름이 와도 안 멈춤 | 하네스 | 테스트 (항상 지켜짐) |
| 답 끝에 `(파일:줄)` 출처 | 모델 | 실행 기록 (따를 수도, 안 따를 수도) |
| 문서에 없으면 "문서에서 찾지 못했어요" | 모델 | 실행 기록 |

```ts
const SYSTEM_PROMPT = '너는 한국어로 3문장 이내로 짧게 답하는 도우미야. 작업 폴더의 문서만 근거로 답해. 먼저 search 도구로 짧은 낱말을 찾고, 더 필요하면 read_file 로 읽어. 답 끝에 출처를 (파일:줄) 형식으로 붙여. 문서에서 찾지 못하면 "문서에서 찾지 못했어요" 라고 답해.';
```

- 출처 `(DESIGN.md:112)` 는 **모델이** 써요. `search` 결과 줄 맨 앞의 `DESIGN.md:112:` 를 옮겨 적어요. 하네스는 맞는지 확인하지 않아요
- 실제로 있는 줄이어도 맞는 출처라는 보장은 없어요. 기록에서 모델이 질문과 상관없는 `03-first-tool.md:202` 를 출처로만 답한 적이 있어요

### 12. 낱말 나눠 찾기 — `split`·`filter`·`every`

모델이 "짧은 낱말 하나"라는 부탁을 어기고 `"8 단계 라이브러리"` 처럼 찾으면, 한 덩어리 글자로는 못 찾아요. 공백으로 나눠 **모든 낱말이 들어 있는 줄**을 찾게 바꿔요.

```ts
const words = query.split(' ').filter((value) => value !== '');
if (words.length === 0) return '찾을 글자(query)가 없어요';
…
if (words.every(w => line.includes(w))) hits.push(…);
```

| TypeScript | Kotlin |
|---|---|
| `s.split(' ')` | `s.split(" ")` |
| `a.filter(w => w !== '')` | `a.filter { it.isNotEmpty() }` |
| `a.every(w => line.includes(w))` | `a.all { line.contains(it) }` |

```bash
node -e "console.log('8 단계  라이브러리'.split(' '))"   # [ '8', '단계', '', '라이브러리' ]
node -e "console.log([].every(w => false))"             # true
```

- 공백 두 개 사이에는 빈 글자 `''` 가 생겨요. `filter` 로 버려요
- 빈 배열의 `every` 는 `true` 예요(확인할 낱말이 없으니 "모두 맞음"). `words.length === 0` 검사가 없으면 `'   '` 로 찾을 때 모든 줄이 걸려요. `query === ''` 로는 `'   '` 를 못 걸러요
- 새 `search` 는 예전 `search` 가 찾던 줄을 모두 찾아요(검색어가 그대로 붙은 줄에는 낱말도 모두 들어 있어요). 찾는 줄이 늘기만 하고 줄지 않아요
- 기록 당시(이 문서를 `course/` 에 더하기 전) `"8 단계 라이브러리"` → `DESIGN.md:112` 1줄. `"막는 함수"`·`"포트 번호"` 는 여전히 못 찾아요. 문서는 `막는` 대신 `경로 확인` 이라고 쓰고, `포트` 와 `번호` 가 한 줄에 함께 나오지 않아요. 글자를 그대로 비교하는 검색의 한계예요

## Kotlin 대응

| TypeScript | Kotlin |
|---|---|
| `Record<string, string>` | `Map<String, String>` |
| `args['path']` → `string \| undefined` | `map["path"]` → `String?` |
| `(root: string, args: ToolArgs) => Promise<string>` | `suspend (String, Map<String, String>) -> String` |
| `object` | `Any` |
| `Object.values(m).map(t => t.definition)` | `m.values.map { it.definition }` |
| `Object.entries(m)` | `for ((k, v) in m)` |
| `a.forEach((line, index) => …)` | `a.forEachIndexed { index, line -> … }` |
| `a.filter(…)` / `a.every(…)` | `a.filter { … }` / `a.all { … }` |
| `[].every(…)` → `true` | `emptyList<T>().all { … }` → `true` |
| `a ?? b` | `a ?: b` |
| `process.argv[2]` | `args[0]` (`fun main(args: Array<String>)`) |
| `JSON.stringify(x)` | `Json.encodeToString(x)` |

## 과제 (대화로 진행)

1. `arguments` 를 `ToolArgs` 로 바꾸고 `tsc` 가 알려 준 곳 고치기 — `readFileTool(root, args)`, 경로 없음 안내 테스트
2. `list_files` — `listAllFiles`·`listFilesTool`, `playground/notes/todo.txt` 를 만들어 안쪽 폴더와 다른 작업 폴더(`playground/notes`) 테스트
3. `search` — `파일:줄: 내용`, 안쪽 폴더, 못 찾음, 빈 검색어 테스트
4. 상한 — `limitHits`, `course/` 에서 `모델` 검색 결과 줄 수·글자 수 측정
5. 도구 설명서 — `LIST_FILES_TOOL`·`SEARCH_TOOL`, `"type": "tool"` 로 바꿔 `tsc` 확인
6. 등록표 — `ToolEntry`·`TOOLS`, 칸 이름 = 설명서 이름 테스트
7. `runTool` — 없는 도구·이름으로 실행 테스트
8. `main.ts` 연결 — `TOOL_LIST`·`runTool`·`JSON.stringify` 로그
9. 작업 폴더 인자 — `process.argv[2] ?? 'playground'`, `작업 폴더:` 출력
10. 시스템 메시지 — `SYSTEM_PROMPT`(문서만 근거, 짧은 낱말로 `search`, `(파일:줄)` 출처, `문서에서 찾지 못했어요`)
11. 모델 동작 기록 — 질문 4개를 3번씩, 매번 새로 실행

| 질문 | 문서의 답 |
|---|---|
| `8단계에서 쓰는 라이브러리는?` | Ink (`DESIGN.md:112`) |
| `공부용 모델 서버 포트 번호는?` | 11435 (`00-setup.md:125`) |
| `작업 폴더 밖 경로를 막는 함수 이름은?` | `resolveInside` (`03-first-tool.md:81`) |
| `이 과정의 수강료는 얼마야?` | 문서에 없음 → `문서에서 찾지 못했어요` |

12. 끝 과제 — 실패를 "모델 탓 / 하네스 탓 / 둘 다"로 가르기 → 하네스 탓 하나(`search` 낱말 나눠 찾기)를 고치고 같은 질문으로 다시 기록

선택 과제: 회사 문서 폴더를 작업 폴더로 지정해 묻고 답하기(결과는 `course/private/` 에만)

## 확인하기

| 명령·입력 | 기대 출력 |
|---|---|
| `npm run typecheck` | 머리줄 말고 출력 없음 |
| `npm test` | `tests 18`, `pass 18`, `fail 0` |
| `node src/main.ts` | 첫 줄 `작업 폴더: playground` |
| `playground 에 어떤 파일들이 있어?` | `[도구 요청] list_files {}` → 파일 5개 |
| `우유라는 낱말이 들어간 줄을 찾아줘` | `[도구 요청] search {"query":"우유"}` → `notes/todo.txt` 2번째 줄 |
| `node src/main.ts ../course` + `어떤 파일들이 있어?` | `plans/2026-11-30-course-materials.md` 처럼 안쪽 폴더 파일까지 나옴(기록 당시 8개, 이 문서를 더한 뒤 9개) |
| `../course` + `8단계에서 쓰는 라이브러리는?` | `search` → Ink `(DESIGN.md:112)` (이 문서를 더하기 전 기준) |

## 내 답

(2026-12-09 ~ 12-11, 대화로 진행한 내용을 기록)

1. 과제 1
   - 예상: "`query` 는 보물이고 `path` 는 없으니 `undefined`" — 맞음
   - 예상: "파라미터가 안 맞으니 오류" — 맞음. `tsc` 가 2개 파일에서 4곳(`main.ts` 1, `tools.test.ts` 3)을 알려 줌. `main.ts` 는 미리 고쳐 둠
   - 안내 문구를 `없습니다.` 로 씀 → 테스트와 글자를 맞춰 `없어요`(마침표 없음)로
   - 예상: "테스트 5개" — 맞음
2. 과제 2
   - `readdir` 결과에 `plans` 폴더 이름이 섞여 나오는 것을 직접 확인
   - 첫 구현: `stat(name)` → `ENOENT: … stat 'README.md'`(실행 위치 기준으로 찾음), `files.join()` → 쉼표로 이어짐
   - `` stat(`${path.join()}/${name}`) `` 로 쓰고 "잘 모르겠다" → `path.join()` 은 `.`, 괄호에 조각을 넣는 표로 다시 설명 → `path.join('playground', name)`
   - 예상: "6개 다 통과" — 맞음. 그런데 작업 폴더를 `'playground'` 로 코드에 직접 써서 통과한 것
   - 안쪽 폴더 `playground/notes/todo.txt` 와 작업 폴더를 `playground/notes` 로 부르는 테스트를 추가 → `ENOENT … 'playground/todo.txt'`, 첫 테스트 기대값도 안쪽 파일을 넣어 고치지 않음
   - "25줄"이라는 안내에 파일 이름이 없어서 `tools.ts` 가 아니라 `tools.test.ts` 25줄(작업 폴더 `'playground/notes'` → `'playground'`)을 고침 → 테스트를 되돌리고 `tools.ts` 의 `'playground'` 를 `root` 로 → 7개 통과
3. 과제 3
   - `${index}`(1 빠짐) → 줄 번호가 하나씩 작음. `` join('\n`') `` → 둘째 줄부터 맨 앞에 백틱이 붙음. 테스트 실패의 `actual`·`expected` 를 위아래로 비교해 찾음
   - 예상: "11개 다 통과" — 맞음
4. 과제 4
   - `limitHits` 와 테스트 2개는 맞게 씀(13개 통과). `searchTool` 이 부르지 않아 측정은 여전히 92줄 → 연결 후 21줄
   - "실습 명령이 뭔지 기억 안 남" → 측정 명령을 다시 받음
5. 과제 5
   - 두 설명서 모두 맞음. 큰따옴표가 들어간 설명을 작은따옴표로 감쌈
   - 예상: "`tool` 로 바꾸면 `Tool` 에 `function` 으로 적어 놔서 오류" — 맞음(`TS2322`)
6. 과제 6
   - `run: object` 로 씀 → 타입 검사·테스트 14개 통과. 부르면 `TS2349` 가 나는 것을 설명받고 함수 타입으로 고침
   - 예상: "`object` 일 땐 형식이 없어 못 잡고, 고친 뒤에는 검출" — 맞음
7. 과제 7
   - 예상: "`undefined` 일 수 있어서 오류" — 맞음(`TS2532`). 16개 통과
8. 과제 8
   - 다섯 곳 모두 맞게 바꿈. 4줄 import 에 쓰지 않는 `READ_FILE_TOOL`·`readFileTool` 이 남음 → 다음 과제에서 지움
   - 확인 실행은 "확인해줘" 요청으로 Claude 가 함: `우유` 1회 `search {"query":"우유"}` 정답, `playground 에 어떤 파일들이 있어?` 4회 중 3회 `list_files {}` 정답, 1회 서버 오류 `500 : XML syntax error on line 3: element <function> closed by </parameter>`(모델이 쓴 도구 요청 글이 깨져 서버가 못 읽음, 하네스는 오류를 찍고 질문을 지워 대화가 이어짐)
9. 과제 9
   - `` process.argv[2] ?? `playground` ``, `작업 폴더:` 출력 — 맞음. `../course` 에서 8개, 인자 없이 `playground`
   - `'' ?? 'playground'` 예상은 적지 않음
10. 과제 10
   - 처음에는 `SYSTEM_PROMPT` 상수로 빼기만 하고 글은 예전 그대로. 실행 중 없는 파일 오류(`ENOENT`, 원문은 붙이지 않음)를 봄 → Claude 가 `runTool('../course', 'read_file', { path: '8단계.md' })` 로 재현. 5단계 범위로 기록만 함
   - 예전 시스템 메시지로 Claude 가 3번 실행: 3번 모두 `search {"query":"8 단계"}`(띄어 씀) → 못 찾음
   - 글을 바꾼 뒤 직접 실행: `search {"query":"8 단계 라이브러리"}` → `문서에서 찾지 못했어요.`
   - "출처는 누가 만드나" 예상은 적지 않음
11. 과제 11 — Claude 가 대신 실행(2026-12-11). 학습자 코드 그대로, `node src/main.ts ../course`, 매번 새로 실행, 입력은 파이프로

| 질문 | 1회 | 2회 | 3회 |
|---|---|---|---|
| 8단계 라이브러리 | `"8 단계 라이브러리"` → 찾지 못했어요(틀림) | `"8단계"` → Ink `(DESIGN.md:112)` | 1회와 같음(틀림) |
| 서버 포트 | `"포트"` → 11435, 출처 없음 | `"포트"` → 11435 `(00-setup.md:125)` | `"포트 번호"` 못 찾음 → `read_file model_server_config.txt`(지어낸 이름) → `ENOENT`, 질문 사라짐 |
| 경로 막는 함수 | `"작업 폴더 밖 경로 막는 함수"` → 찾지 못했어요(틀림) | `"막는 함수"` → 찾지 못했어요(틀림) | `"막는"` → 답이 `03-first-tool.md:202` 한 줄(상관없는 줄) |
| 수강료 | 찾지 못했어요 | "찾을 수 없어요"(정해진 글과 다름) | 찾지 못했어요 |

   - `ENOENT` 메시지에는 Mac 절대 경로(`/Users/<이름>/…/course/model_server_config.txt`)가 나옴
12. 끝 과제
   - 판정: 1 둘 다, 2 모델, 3 하네스, 4 모델, 5 모델, 6 하네스(이유는 적지 않음)

| 번 | 실패 | 학습자 | Claude |
|---|---|---|---|
| 1 | 여러 낱말·띄어쓰기로 찾아 못 찾음 | 둘 다 | 둘 다 |
| 2 | 없는 파일 이름을 지어내 읽다 질문이 사라짐 | 모델 | 둘 다 — 이름을 지어낸 건 모델, 없다고 알려 주지 않고 오류를 던진 건 하네스 |
| 3 | 맞는 답인데 출처 없음 | 하네스 | 모델 — 다만 하네스가 답의 `(파일:줄)` 모양을 검사해 다시 시킬 수 있다는 이유라면 하네스도 맞음 |
| 4 | 상관없는 줄을 출처로만 답함 | 모델 | 모델 |
| 5 | 정해진 글과 다르게 답함 | 모델 | 모델 |
| 6 | 서버 오류 500 | 하네스 | 모델 — 하네스는 잡아서 대화를 이어 감. "한 번 더 묻기"를 안 했다는 이유라면 둘 다 |

   - 하네스 쪽 고칠 것: 2번(`read_file` 오류를 메시지로) → 5단계, 1번(`search` 낱말 나눠 찾기) → 지금 고치기로 결정
   - 첫 수정: (가) `split`·`filter` 는 맞음. (나)를 `query === ''` 로, (다)를 그대로 `line.includes(query)` 로 둠(`words` 를 만들고 안 씀), 테스트 기대값에 `찾을글자`(띄어쓰기 빠짐) → 테스트 2개 실패
   - 고친 뒤 18개 통과. `../course` 에서 `"8 단계 라이브러리"` → `DESIGN.md:112` 1줄
   - 같은 질문 4개 × 3회를 Claude 가 다시 실행

| 질문 | 1회 | 2회 | 3회 |
|---|---|---|---|
| 8단계 라이브러리 | `"8 단계 라이브러리"` → Ink `(DESIGN.md:112)` | 같음 | 같음 |
| 서버 포트 | `"포트 번호"` → 찾지 못했어요(틀림) | `"포트"` → 11435 `(00-setup.md:125)` | `"포트 번호"` → 찾지 못했어요(틀림) |
| 경로 막는 함수 | `"막는 함수"` → 되물음(틀림) | `"경로 막는"` → "함수 이름이 명시되어 있지 않아요"(틀림) | `"막는 함수"` → 찾지 못했어요(틀림) |
| 수강료 | "정보가 없어요"(정해진 글과 다름) | 찾지 못했어요 | 찾지 못했어요 |

| | 고치기 전 | 고친 뒤 |
|---|---|---|
| 문서에 있는 질문 9번 중 정답 | 3 | 4 |
| 그중 출처가 붙은 것 | 2 | 4 |
| 문서에 없는 질문 3번 중 "없다" | 3 | 3 |
| 질문이 사라진 오류(`ENOENT`) | 1 | 0 |

   - 8단계 라이브러리 1/3 → 3/3 은 고친 효과예요. 서버 포트 2/3 → 1/3 은 모델이 `"포트 번호"` 를 고른 횟수가 늘어서예요. `"포트 번호"` 는 고치기 전에도 못 찾았어요(새 `search` 는 예전에 찾던 줄을 모두 찾아요). 3번씩으로는 모델의 흔들림이 커요

13. 선택 과제(회사 문서): 하지 않음(선택)

## 채점·피드백

### 채점 (2026-12-11) — 통과

| 기준 | 결과 |
|---|---|
| `search` 가 `파일:줄: 내용` 을 돌려줌 | 통과 — 테스트(`보물` 3줄, 안쪽 폴더 `우유`, 낱말 나눠 찾기) |
| 못 찾으면 그 사실을 모델에게 돌려줌 | 통과 — `찾지 못했어요: 공룡` 테스트, 실제 기록에서 모델이 그 결과를 보고 "문서에서 찾지 못했어요"로 답함 |
| 없는 도구 이름이 와도 멈추지 않음 | 통과 — `runTool('playground', 'fly', {})` → `없는 도구예요: fly` 테스트 |
| 작업 폴더를 실행할 때 정함 | 통과 — `../course` 8개, 인자 없으면 `playground` |
| 타입 검사·테스트 | 통과 — `npm run typecheck` 출력 없음, `tests 18`·`pass 18` |
| 모델 동작(기록만) | 고친 뒤 문서 질문 정답 4/9(출처 4, 모두 실제 그 줄), 없는 질문 "없다" 3/3 |
| 끝 과제 | 6개 판정, 3개 일치. 하네스 탓 하나를 고치고 같은 질문으로 다시 기록 |

피드백
- 이번 단계에서 "테스트는 통과, 실제로는 틀림"이 네 번 나왔어요. 작업 폴더를 `'playground'` 로 직접 씀, `limitHits` 를 만들고 안 부름, `run: object`, `words` 를 만들고 안 씀. 테스트는 테스트가 보는 곳만 지켜요. 앞의 두 개는 다른 작업 폴더 테스트와 실제 측정으로, 뒤의 두 개는 다음 조각의 `tsc` 와 코드 확인으로 잡았어요(자주 틀린 점 12번이 다시 나옴)
- 테스트가 실패했을 때 고칠 쪽을 두 번 골랐어요. 처음에는 맞는 테스트를 코드에 맞춰 고쳤고(제 안내에 파일 이름이 빠진 탓도 있어요), 마지막에는 기대값 오타라서 테스트를 고치는 게 맞았어요. 먼저 "바라는 동작이 맞나"를 봐요
- `tsc` 예상은 모두 맞았어요(`TS2322` 두 번, `TS2349` 설명, `TS2532`). 이제 "타입이 무엇을 막아 주는지"를 미리 말할 수 있어요
- 하네스가 지키는 것(테스트)과 모델에게 부탁하는 것(기록)을 나눠 봤어요. 시스템 메시지의 "짧은 낱말로"는 자주 무시됐고, 하네스 쪽 `search` 를 바꾸자 같은 질문의 정답이 1/3 → 3/3 이 됐어요. 모델을 바꿀 수 없을 때 하네스로 받쳐 주는 방법이에요
- 예상을 안 적고 넘어간 곳이 여러 번 있었어요(`'' ?? …`, 출처를 누가 만드나, `[].every`, `split` 공백 두 개). 예상을 적은 곳은 거의 다 맞았어요

## 보충

### 다음 단계 미리보기

- 없는 파일을 `read_file` 로 요청하면 지금도 `ENOENT` 로 질문이 통째로 사라져요(끝 과제 2번). 도구 오류를 `tool` 메시지로 모델에게 돌려주는 것이 5단계 첫 주제예요
- 출처는 모델이 적고 하네스는 확인하지 않아요. 답의 `(파일:줄)` 모양 검사는 코드로 할 수 있지만, 그 줄이 답과 관계있는지는 못 가려요
- `"막는 함수"`·`"포트 번호"` 처럼 문서에 없는 낱말로 찾으면 지금 `search` 로는 못 찾아요(이 문서를 더하기 전 기준). 글자를 그대로 비교하는 검색의 한계예요
- 서버 오류 500(모델이 쓴 도구 요청 글이 깨짐)은 4번 중 1번 나왔어요. 지금은 질문을 지우고 넘어가요. 한 번 더 묻기는 하지 않아요
- 이 문서가 `course/` 에 들어가서, 이제 네 질문의 낱말(`8 단계 라이브러리`·`막는 함수`·`포트 번호`·`수강료`)로 찾으면 이 문서의 줄이 먼저 걸려요(`04-…` 가 `DESIGN.md` 보다 앞에 정렬됨). 같은 방식으로 다시 재려면 기록 문서를 작업 폴더 밖에 두거나 질문을 새로 골라야 해요
