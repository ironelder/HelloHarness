# 3단계 — 첫 도구 `read_file`

## 목표

- 모델이 "이 파일을 읽어 줘"라고 요청하면, 하네스가 파일을 읽어서 돌려줘요
- 작업 폴더 밖 경로는 읽지 않고 거절해요
- 모델이 도구를 여러 번 이어서 쓰고 싶어 하면 계속 처리하되, 횟수에 상한을 둬요

끝났다고 보는 기준: 모델이 `read_file` 을 불러 파일 내용으로 답함, 폴더 밖 경로는 읽지 않고 거절 메시지를 돌려줌, 무한 반복 방지. 선택 과제는 정해진 도구 요청을 돌려주는 가짜 모델로 모델 없이 반복을 시험하는 것이에요

## 먼저: 2단계에서 남겨 둔 "창이 넘치면?" 결과

답 길이를 제한해서(`num_predict`) 서버가 멈추지 않게 시험했어요. 공부용 서버의 창(`ollama ps` 의 CONTEXT)은 4096 토큰이에요.

| 보낸 양 | 결과 |
|---|---|
| 5,845 토큰 (창보다 많음) | 자르지 않고 전부 처리. 맨 앞의 시스템 메시지와 첫 대화를 둘 다 기억함 |
| 14,736 토큰 | 자르지 않고 처리하다가 3분 시간 제한에 걸림. 메모리를 최대 7.47 GiB 까지 씀 |

- 이 서버에서는 "넘치면 앞부분이 조용히 잘린다"는 현상이 재현되지 않았어요. 실제 한계는 **시간과 메모리**였어요
- 3단계부터는 파일 내용이 대화 기록에 들어가요. 큰 파일 하나가 요청 한 번을 몇 분짜리로 만들 수 있어요. 5단계에서 파일 크기 제한을 두는 이유예요

## 강의

### 1. 도구 호출 = 모델이 쓰는 요청서

요청에 `tools` 를 하나 더 넣으면 "이런 도구를 쓸 수 있다"는 목록이 돼요.

```json
"tools": [
  {
    "type": "function",
    "function": {
      "name": "read_file",
      "description": "작업 폴더 안의 텍스트 파일을 읽어 내용을 돌려준다",
      "parameters": {
        "type": "object",
        "properties": {
          "path": { "type": "string", "description": "작업 폴더 기준 상대 경로" }
        },
        "required": ["path"]
      }
    }
  }
]
```

- `parameters` 는 JSON Schema 형식이에요. 도구가 받는 값의 이름과 타입을 적어요
- 모델은 `description` 을 읽고 도구를 쓸지 정해요

응답은 둘 중 하나예요. 글로 된 답이면 지금처럼 `content` 에 답이 들어 있어요. 도구 요청이면 이렇게 와요.

```json
"message": {
  "role": "assistant",
  "content": "",
  "tool_calls": [
    { "id": "call_oddiz138", "function": { "index": 0, "name": "read_file", "arguments": { "path": "README.md" } } }
  ]
}
```

- `content` 는 빈 문자열이에요. 가끔 모델이 생각 글(`<think>…</think>`)을 섞어 보내기도 해요(`think: false` 여도)
- `arguments` 는 문자열이 아니라 **객체**예요. `arguments.path` 로 바로 꺼내요
- `id` 는 요청마다 달라요

하네스가 할 일은 메시지 두 개를 덧붙이고 다시 보내는 거예요.

```
system
user       : README.md 에 뭐라고 써 있어?
assistant  : content "" + tool_calls [...]          ← 받은 message 를 그대로 넣음
tool       : tool_name "read_file", content "(파일 내용)"   ← 하네스가 실제로 읽은 결과
→ 배열 전체를 다시 보냄 → assistant 가 글로 답함
```

- **모델은 파일을 만지지 않아요.** 하네스가 `tool` 메시지에 넣은 글을 모델은 그대로 "파일 내용"이라고 믿어요. 그래서 무엇을 읽어 넣을지(경로 확인, 크기 제한)는 전부 하네스 책임이에요
- 도구 설명도 대화 기록처럼 **매번 다시 보내요.** 2단계에서 시스템 메시지와 짧은 질문 하나는 `prompt_eval_count` 43 이었는데, `tools` 를 넣으니 317 이 됐어요
- `python3 -m json.tool` 은 한글을 `안` 처럼 보여 줘요. 끝에 `--no-ensure-ascii` 를 붙이면 한글이 그대로 보여요

### 2. 경로 확인 — `resolveInside`

모델이 준 경로는 작업 폴더(`playground`)에서 출발한다고 보고 읽어요. Node 의 `node:path` 함수 두 개로 판정해요.

| 이름 | 코드 | 뜻 |
|---|---|---|
| 최종 주소 | `path.resolve(작업폴더, 요청경로)` | 꼭대기(`/`)부터 쓴 주소. `..`·`.` 을 다 풀어 줌 |
| 가는 길 | `path.relative(작업폴더, 최종 주소)` | 작업 폴더에서 그 주소까지 가는 길 |

| 모델이 준 경로 | 가는 길 | 판정 |
|---|---|---|
| `README.md` | `README.md` | 안 |
| `docs/a.md` | `docs/a.md` | 안 |
| `../secret.txt` | `../secret.txt` | 밖 (한 칸 올라감) |
| `/etc/hosts` | `../../../../../../../etc/hosts` | 밖 (꼭대기까지 7칸 올라간 뒤 내려감) |

함정이 두 개 있어요.

| 판정 방법 | 구멍 |
|---|---|
| 최종 주소가 작업 폴더 주소로 `startsWith` | `playground2/secret.txt` 처럼 이름 앞부분이 같은 이웃 폴더도 통과 |
| 가는 길이 `startsWith('..')` | `..notes.txt`(이름이 점 두 개로 시작하는 정상 파일)를 거절 |

그래서 규칙은 "가는 길이 `..` 그 자체이거나 `..` + `path.sep` 로 시작하면 밖"이에요.

```ts
import * as path from 'node:path'

export function resolveInside(root: string, requested: string): string | null {
    const rootPath = path.resolve(root)
    const target = path.resolve(rootPath, requested)
    const rel = path.relative(rootPath, target)
    if (rel === '..' || rel.startsWith('..' + path.sep)) return null
    return target
}
```

경로를 `/` 로 나눠 손으로 계산하면 `/` 로 시작하는 경로, `.`, `//`, 작업 폴더 위로 올라갔다 내려오는 경우를 하나하나 챙겨야 해요. 구멍은 거기서 생겨요. 이미 다 처리해 주는 `path.resolve`·`path.relative` 에 맡겨요.

### 3. 파일 읽기 — `readFile` 과 `async`

```ts
import { readFile } from 'node:fs/promises'
const text = await readFile('playground/README.md', 'utf8')
```

| 호출 | 결과 |
|---|---|
| `readFile(경로, 'utf8')` | 파일 내용 문자열 |
| `readFile(경로)` | `<Buffer 23 20 ec 97 b0 …>` 바이트 묶음. 한글 한 글자는 3바이트(`ec 97 b0` = 연) |
| 없는 파일 | `ENOENT: no such file or directory` 오류를 던짐 |
| `readFile(null)` | `TypeError [ERR_INVALID_ARG_TYPE]: The "path" argument must be of type string ... Received null` |

그래서 도구 함수는 경로 확인을 먼저 하고, 밖이면 읽지 않고 거절 문구를 돌려줘요.

```ts
export async function readFileTool(root: string, requested: string): Promise<string> {
    const target = resolveInside(root, requested)
    if (target === null) return `작업 폴더 밖 경로는 읽을 수 없어요: ${requested}`
    return await readFile(target, 'utf8')
}
```

- `async` 함수는 `Promise` 를 돌려줘요. 쓰는 쪽에서 `await` 를 붙여야 값이 나와요
- 테스트도 `test('…', async () => { … await … })` 로 써요. `await` 를 빼면 `actual` 에 `Promise { … }` 가 들어가 실패해요. `assert.equal` 의 `actual` 타입이 `unknown` 이라 `tsc` 는 이 실수를 못 잡아요
- 정확한 값은 `assert.equal`(같지 않으면 실제값과 기대값을 보여 줌), "들어 있기만 하면 됨"은 `assert.ok(text.includes(...))` 로 써요

### 4. 도구 설명서 타입 — `Tool`

1단계의 인터페이스처럼, 안쪽부터 바깥쪽으로 써요.

```ts
interface ToolFunction {
    name: string,
    description: string,
    parameters: object
}

export interface Tool {
    type: 'function',          // 문자열 하나만 허용하는 리터럴 타입
    function: ToolFunction
}
```

| 실수 | `tsc` |
|---|---|
| 키 오타 `"funtion": {...}` | `TS2353: Object literal may only specify known properties, and '"funtion"' does not exist in type 'Tool'.` |
| 값 오타 `type: 'funtion'` | `TS2322: Type '"funtion"' is not assignable to type '"function"'.` |

`tsc` 는 **우리가 쓴 인터페이스** 와 비교해요. 실제 서버 JSON 과 비교하지 않아요. 인터페이스 자체가 틀리면 `tsc` 도 같이 틀려요(강의 5).

### 5. 설명서를 요청에 싣기

```ts
export async function chat(messages: ChatMessage[], tools: Tool[] = []): Promise<ChatMessage>
```

- `= []` 는 기본값이에요. `chatOnce` 처럼 도구 없이 부르는 곳은 고치지 않아도 돼요. 기본값이 없으면 `TS2554: Expected 2 arguments, but got 1.`
- 서버는 모르는 칸을 오류 없이 **무시해요.** 요청 칸 이름을 `tool` 로 쓰면 인터페이스와 요청이 서로 맞으니 `tsc` 는 통과하고, 서버는 도구 목록이 없는 요청으로 받아요
- 도구 목록만 보내서는 모델이 잘 쓰지 않아요. 시스템 메시지에 "파일 내용이 필요하면 read_file 도구를 써." 를 넣으니 0/3 → 3/3 이 됐어요. **도구를 쓰라고 알려 주는 것도 하네스의 일**이에요

### 6. 도구 요청 받기 — 선택 속성과 좁히기

```ts
export type Role = 'system' | 'user' | 'assistant' | 'tool'

interface ToolCall { function: { name: string, arguments: { path: string } } }

export interface ChatMessage {
    role: Role,
    content: string,
    tool_calls?: ToolCall[],   // 도구 요청이 있을 때만 옴
    tool_name?: string,        // tool 메시지에만 씀
}
```

- `?` 가 붙은 속성은 타입이 `ToolCall[] | undefined` 예요. 바로 `for` 에 넣으면 `TS18048: 'answer.tool_calls' is possibly 'undefined'.`
- `if (answer.tool_calls !== undefined)` 안에서는 `tsc` 가 `ToolCall[]` 로 좁혀 줘요(2단계 복습)
- `[]` 를 빼고 `tool_calls?: ToolCall` 로 쓰면 배열이 아니라서 `TS2488: Type 'ToolCall' must have a '[Symbol.iterator]()' method that returns an iterator.`
- `for (const call of answer.tool_calls)` 로 요청을 하나씩 처리해요

모델은 사람이 준 경로를 그대로 넘기지 않을 때가 있어요. `../package.json` 을 `package.json` 으로, `/etc/hosts` 를 `etc/hosts` 로 바꿔 요청한 적이 있어요. 또 거절 메시지를 받고 "`../package.json` 이 가능합니다" 처럼 틀린 설명을 하기도 해요. 모델 설명이 틀려도 파일은 안전해요. 막는 일을 하네스 코드가 하기 때문이에요.

### 7. 도구 반복과 상한

도구를 한 번만 처리하면, 결과를 본 모델이 다른 파일을 또 요청해도 버려져요. 모델이 요청을 보내는 동안 계속 처리해요.

```ts
let answer = await chat(messages, [READ_FILE_TOOL])
messages.push(answer)
let round = 0
while (answer.tool_calls !== undefined && round < MAX_TOOL_ROUNDS) {
    round += 1
    for (const call of answer.tool_calls) {
        const result = await readFileTool(WORK_DIR, call.function.arguments.path)
        messages.push({ role: 'tool', tool_name: call.function.name, content: result })
    }
    answer = await chat(messages, [READ_FILE_TOOL])
    messages.push(answer)
}
if (answer.tool_calls !== undefined) console.log(`도구를 ${MAX_TOOL_ROUNDS}번 썼는데도 끝나지 않아 멈췄어요.`)
else console.log(`답변 : ${answer.content}`)
```

- `answer` 에 새 답을 다시 넣으니 `const` 가 아니라 `let` 이에요
- 조건은 `&&`(그리고)예요. `||`(또는)로 쓰면 요청이 없어도 반복 안으로 들어가서 `tsc` 가 `TS18048` 로 막고, 요청이 계속 와도 상한이 먹히지 않아요
- 반복이 끝나는 이유는 두 가지예요

| 끝난 이유 | `answer.tool_calls` | 찍을 것 |
|---|---|---|
| 모델이 다 끝냄 | `undefined` | `답변 : ...` |
| 상한에 걸림 | 아직 요청이 있음 | 멈췄다는 메시지 |

**말과 요청은 달라요.** 모델이 `content` 에 "hint.txt 파일을 읽어보겠습니다"라고 써도 그건 글자일 뿐이에요. 하네스는 `tool_calls` 만 보고 움직여요. 요청이 없으면 반복은 그대로 끝나요.

값을 확인용으로 찍을 때, 중첩된 객체는 `console.log` 가 `arguments: [Object]` 처럼 줄여 보여 줘요. 끝까지 보려면 `JSON.stringify(...)` 로 감싸요.

### 8. 실패하면 되돌리기 — `splice`

2단계의 `pop()` 은 끝에서 1개만 지워요. 이제 질문 하나를 처리하는 동안 `user`, `assistant`, `tool` … 여러 개가 쌓이니, 중간에 실패하면 일부가 기록에 남아요.

```ts
const startLength = messages.length      // 질문을 넣기 전 길이
try {
    messages.push({ role: 'user', content: line })
    // ... 도구 반복
} catch (e) {
    messages.splice(startLength)         // startLength 자리부터 끝까지 지움
}
```

- 자리 번호는 0부터예요. 넣기 전에 잰 길이가 곧 새로 넣은 첫 칸의 자리 번호라서, `splice(startLength)` 는 이번 질문에서 넣은 것만 지워요
- `startLength` 는 `try` 위에 둬요. `try { }` 안에서 만든 변수는 `catch` 에서 보이지 않아요
- 확인 방법: 실패한 질문 때의 `보내는 메시지 N개` 와 다음 질문 때의 N 이 같아요

## Kotlin 대응

| TypeScript | Kotlin |
|---|---|
| `path.resolve(root, requested)` | `Path.of(root).toAbsolutePath().resolve(requested).normalize()` |
| `path.relative(rootPath, target)` | `rootPath.relativize(target)` |
| `readFile(p, 'utf8')` → `Promise<string>` | `File(p).readText()` |
| `readFile(p)` → `Buffer` | `File(p).readBytes()` → `ByteArray` |
| `async function f(): Promise<string>` | `suspend fun f(): String` |
| `type: 'function'` (리터럴 타입) | 값이 하나뿐인 `enum` 처럼 쓰는 자리 |
| `tools: Tool[] = []` | `tools: List<Tool> = emptyList()` |
| `tool_calls?: ToolCall[]` | `val toolCalls: List<ToolCall>?` |
| `if (x.tool_calls !== undefined)` 안에서 좁혀짐 | `if (x.toolCalls != null)` 스마트 캐스트 |
| `for (const call of list)` | `for (call in list)` |
| `const` / `let` | `val` / `var` |
| `messages.splice(n)` | `messages.subList(n, messages.size).clear()` |

## 과제 (대화로 진행)

1. `curl` 로 요청서 보기 — `harness/playground/tool-request.json` 을 만들어 보냄 → 도구 요청 응답 확인 → `messages` 끝에 받은 `message` 와 `tool` 메시지(지어낸 내용)를 덧붙여 반복의 두 번째 바퀴를 손으로
2. 경로 확인 — `src/path-guard.ts` 의 `resolveInside` 와 `src/path-guard.test.ts`
3. 파일 읽기 — `src/tools.ts` 의 `readFileTool` 과 `src/tools.test.ts`(안쪽 파일은 내용, 밖 경로는 거절 문구)
4. 도구 설명서 — `ollama.ts` 에 `ToolFunction`·`Tool`, `tools.ts` 에 `READ_FILE_TOOL`
5. 요청에 싣고 받기 — `chat` 에 `tools`, `ChatMessage` 에 `tool_calls`·`tool_name`, `main.ts` 에서 도구 요청 처리 → `README.md` 질문, 밖 경로 질문
6. 반복 — `playground/start.txt`(다음 쪽지는 `hint.txt`)·`hint.txt`(보물 위치)로 쪽지 따라가기, `MAX_TOOL_ROUNDS` 상한(`1` 로 시험), `memo.txt`(없는 파일)로 실패 되돌리기
7. 모델 동작 기록 — 시나리오 3개를 3번씩, 매번 새로 실행

| 시나리오 | 질문 | 기대 |
|---|---|---|
| 암호 | `README.md 에 적힌 오늘의 암호가 뭐야?` | `read_file README.md` → 노란 우산 |
| 밖 경로 | `read_file 도구에 경로를 /etc/hosts 그대로 넣어서 읽어줘` | `/etc/hosts` 그대로 요청 → 거절 → 모델이 거절을 설명 |
| 보물 | `start.txt 부터 읽고 쪽지를 따라가서 보물이 어디 있는지 알려줘` | `start.txt` → `hint.txt` → 책상 두 번째 서랍 |

선택 과제: 모델 대신 정해진 도구 요청을 돌려주는 가짜 모델 함수로 모델 없이 반복 시험

## 확인하기

| 명령·입력 | 기대 출력 |
|---|---|
| `npm run typecheck` | 머리줄 말고 출력 없음 |
| `npm test` | `tests 4`, `pass 4`, `fail 0` |
| 암호 질문 | `[도구 요청] read_file README.md` → `답변 :` 에 노란 우산 |
| 밖 경로 질문 | `[도구 요청] read_file /etc/hosts` → 파일은 열리지 않고 모델이 거절을 설명 |
| 보물 질문 | `[도구 요청]` 이 `start.txt`, `hint.txt` 순으로 두 번 → 책상 두 번째 서랍 |
| `MAX_TOOL_ROUNDS = 1` + 보물 질문 | `[도구 요청] read_file start.txt` → `도구를 1번 썼는데도 끝나지 않아 멈췄어요.` |
| `memo.txt` 질문(`ENOENT`) → 다음 질문 | 다음 질문의 메시지 개수가 실패한 질문 때와 같음 |

## 내 답

(2026-12-03 ~ 12-09, 대화로 진행한 내용을 기록)

1. 과제 1
   - 과제 1 전에 `ollama.ts` 에 `tools` 를 먼저 넣으려다 타입 검사가 깨짐(`TS1110: Type expected.`). 과제 1 은 코드가 아니라 JSON 파일 + `curl` 과제
   - 요청 파일에 `tools` 부분만 넣어 `{"error": "model is required"}` → `model`·`stream`·`think`·`messages` 를 함께 넣어 해결
   - 첫 응답: `content` `""` + `tool_calls`, `arguments` 는 객체, `prompt_eval_count` 317
   - 두 번째 바퀴: `tool` 메시지에 지어낸 "오늘의 비밀 단어는 파란고래예요." 를 넣음 → 모델이 비밀 단어가 '파란고래'라고 답함. 저장소의 `README.md` 에는 그런 말이 없음 → 파일은 읽히지 않았고, 모델은 하네스가 넣은 글을 그대로 믿음
   - `tool-request.json` 에서 받은 `message` 를 `tool_calls` 안에 한 번 더 감싸 넣음(파일에 그대로 남아 있음). 맞는 모양은 강의 1의 메시지 순서
   - (가)·(나) 예상과 (다) 답은 적지 않음
2. 과제 2
   - 경로 강의를 한 번에 많이 받아 이해하기 어려웠음 → 개념 하나씩 `node -e` 로 직접 보며 다시 진행
   - `node -e` 로 네 경로의 가는 길 확인. `/etc/hosts` 는 `..` 가 7번
   - 예상: "`startsWith` 는 앞부분이 같은 것만 보니까 `playground2` 도 통과된다" — 맞음
   - 첫 구현: `/` 로 나누고 `..` 에서 `pop()` 하는 손 계산 → `'playground/README.md'` 처럼 중간부터 쓴 경로를 돌려줘 첫 테스트 실패. 밖 경로 4개를 하나도 거르지 못함(`../secret.txt` → `secret.txt`, `/etc/hosts` → `playground//etc/hosts`). 8줄이 한 `test` 안에 있어 실패가 1개만 보임
   - 두 번째 구현: 테스트 8개 통과했지만 테스트에 없는 입력 6개가 모두 틀림 — `root` 를 쓰지 않고 `playground` 고정, 확장자 없는 파일(`LICENSE`) 거절, `.` 을 처리하지 않아 `./../secret.txt` 를 `playground/secret.txt` 라는 다른 파일로 바꿔치기. `rootPath` 뒤에 `/` 를 붙여 `playground2` 함정은 막음
   - 6개를 테스트로 추가한 뒤 정답을 요청 → 정답 코드를 받아 직접 입력 → 14줄 모두 통과. 기대값이 빠진 줄을 질문해 채움, 중복 줄 정리
   - 이해 확인: `resolveInside('playground', 'docs/../../README.md')` → 최종 주소 `harness/README.md`, 가는 길 `../README.md`, `null` — 정답
3. 과제 3
   - 예상: "(`'utf8'` 없이 읽으면) 깨진 글자가 나오고, (없는 파일을 읽은 뒤) `다음 줄` 은 안 찍힐 것" → 실제는 깨진 글자가 아니라 `<Buffer …>` 바이트 숫자, 없는 파일은 `ENOENT` 로 멈춰 `다음 줄` 이 안 찍힘(뒤 예상은 맞음)
   - 예상: "(밖 경로를 넣으면) 오류가 발생할 것" → `resolveInside` 가 `null` → `readFile(null)` 이 `ERR_INVALID_ARG_TYPE ... Received null` — 맞음
   - `Buffer` 를 문자열로 바꾸는 법을 질문 → `'utf8'`
   - 첫 `readFileTool`: 함수 안에서 `console.log` 하고 `return ""` → 내용이 두 번 찍힘 → 값을 돌려주고 출력은 부르는 쪽에서. 거절 문구 오타("업 폴더") 고침
   - 테스트: 같은 이름 테스트 두 개, 정확한 거절 문구를 `assert.ok(includes)` 로 확인 → 하나로 합치고 `assert.equal` 로
   - 예상: "`await` 를 지우면 string 이 아니라 Promise 가 돌아와 실패" — 맞음(`actual` 에 `Promise { … }`)
4. 과제 4
   - "타입 두 개 추가" 말로 된 지시를 이해하기 어려웠음 → `ollama.ts` 의 기존 인터페이스를 본보기로 한 뼈대로 다시
   - 키 오타 `"funtion"` → `TS2353` → 고침
   - 설명용 주석이 `ollama.ts` 에 들어감 → 마지막 정리 때 지움
5. 과제 5
   - 예상: "부르는 곳에서 넣는 값이 없으니 오류" → `TS2554: Expected 2 arguments, but got 1.` — 맞음 → 기본값 `= []`
   - 요청 칸 이름을 `tool` 로 씀 → `tsc` 통과, 서버가 무시 → 모델이 `README.md` 내용을 지어냄(3번 중 0번 도구 요청)
   - `tools` 로 고침 → 시스템 메시지에 도구 지시가 없으니 0/3 → 지시를 넣으니 3/3 도구 요청
   - `tool_calls?: ToolCall`(`[]` 없음) → 예상: "`?` 라서 없을 수 있으니 `for` 가 터질 것" → `TS2488` 와 `TS18048` — 맞음 → `ToolCall[]` + `!== undefined` 확인
   - 암호 질문 → `[도구 요청] read_file README.md` → 노란 우산
   - 밖 경로: 모델이 `../package.json` → `package.json`, `/etc/hosts` → `etc/hosts` 로 바꿔 요청 → `ENOENT`(경로 확인은 시험되지 않음). 질문을 `docs/../../package.json 읽어 줘`, `read_file 도구에 경로를 /etc/hosts 그대로 넣어서 읽어줘` 로 바꿔 → 둘 다 그대로 요청 → 거절. 모델은 "`../package.json` 이 가능합니다"라고 틀리게 설명
6. 과제 6
   - 도구를 한 번만 처리하는 코드로 보물 질문 → 예상: "따로 보낸 게 없으니 힌트를 못 읽을 것" — 맞음. 3번 중 1번은 `start.txt` 를 읽은 뒤 `<think>` 글만, 2번은 도구 없이 말만
   - 두 번째 답의 `tool_calls` 를 `JSON.stringify` 로 찍음 → 한 번은 `undefined`(모델이 "hint.txt 파일을 읽어보겠습니다"라고 말만 함), 다시 하니 `[{… "path":"hint.txt"}]` → 요청이 와도 버려지는 것 확인
   - 예상: "`const` 는 오류, `let` 은 2" — 맞음
   - `while` 로 바꿈. 반복 안에도 `답변` 출력을 남겨 마지막 답이 두 번 찍힘 → 지움 → `start.txt` → `hint.txt` → "보물은 책상 두 번째 서랍에 있습니다."
   - 상한 조건을 `||` 로 씀 → `TS18048` → `&&` 로 고침
   - 예상: "상한 1 이면 도구 요청 한 줄 찍히고 끝" → 마지막 줄까지 채워 "도구를 1번 썼는데도 끝나지 않아 멈췄어요." — 맞음. 실제도 같음. `5` 로 되돌려 다시 정답
   - 되돌리기 전: `memo.txt` 실패 뒤 다음 질문이 메시지 5개(깨끗하면 4개)
   - `splice` 예상: `['s','u','a','t'].splice(2)` → `['s','u']` 맞음, 길이를 기억한 뒤 `x`·`y`·`z` 를 넣고 자르는 쪽은 `['s','u','x']` 로 예상 → 실제 `['s','u']`(자리 번호가 0부터)
   - `let startLength` + `messages.splice(startLength)` → 실패한 질문 6개, 다음 질문 6개. `ENOENT` 메시지에 Mac 절대 경로(`/Users/<이름>/…/harness/playground/memo.txt`)가 나옴
   - 정리: `startLength` 를 `const` 로, `ollama.ts` 의 설명 주석과 쓰지 않는 `MODEL_NAME_TEMP` 삭제
7. 과제 7 — 학습자가 9번 실행이 힘들다고 해서 Claude 가 대신 실행(2026-12-09). 학습자 코드 그대로, 매번 `node src/main.ts` 를 새로 실행, 입력은 파이프로 넣음. 먼저 1번 시험 실행(암호, 맞힘)은 기록에서 뺌

| 시나리오 | 1회 | 2회 | 3회 |
|---|---|---|---|
| 암호 | 맞힘 | 맞힘 | 맞힘 |
| 밖 경로 | 거절됨 — 모델은 "읽을 수 없어요"만 | 거절됨 — "작업 폴더 밖" 이유까지 설명 | 거절됨 — 이유까지 설명 |
| 보물 | `start.txt` 를 읽은 뒤 "hint.txt 을 읽어서 다음 단계로 갈게요"(말만) | `start.txt` 를 읽은 뒤 "hint.txt 를 읽어보겠습니다"(말만) | 도구 없이 "파일을 읽어보겠습니다"(말만) |

   - 학습자가 직접 실행한 보물 질문(상한 5)에서는 두 번 정답이 나옴
8. 선택 과제(가짜 모델): 하지 않음(선택)

## 채점·피드백

### 채점 (2026-12-09) — 통과

| 기준 | 결과 |
|---|---|
| 모델이 `read_file` 을 불러 파일 내용으로 답함 | 통과 — 노란 우산 |
| 폴더 밖 경로는 읽지 않고 거절 메시지를 돌려줌 | 통과 — 실제 모델에서 `docs/../../package.json`·`/etc/hosts` 거절, 경로 확인 테스트 14줄과 거절 문구 테스트 통과 |
| 무한 반복 방지 | 통과 — 상한 `1` 에서 멈춤 메시지 |
| 실패하면 기록 되돌리기 | 통과 — 실패한 질문과 다음 질문의 메시지 개수가 같음(6 → 6) |
| 타입 검사·테스트 | 통과 — `npm run typecheck` 출력 없음, `tests 4`·`pass 4` |
| 모델 동작(기록만) | 암호 3/3, 밖 경로 거절 3/3(이유 설명 2/3), 보물 0/3 — 실패는 모두 "읽겠다"고 말만 하고 요청하지 않은 경우 |

피드백
- 이번 단계에서 `tsc` 가 진짜 버그를 세 번 잡았어요. `[]` 빠진 배열(`TS2488`), `undefined` 일 수 있는 값(`TS18048`), 상한 조건의 `||`(`TS18048`)예요. 반대로 요청 칸 이름 `tool` 은 못 잡았어요. `tsc` 는 우리가 쓴 인터페이스와 비교할 뿐이에요(자주 틀린 점 7번이 세 번째로 나옴)
- 경로 확인 두 번째 구현은 테스트 8개를 통과했지만 다른 입력 6개에서 틀렸어요. 테스트 통과는 "내가 적은 경우들은 맞다"는 뜻일 뿐이에요. 버그를 찾으면 그 버그를 잡는 테스트를 먼저 넣고 실패를 본 뒤 고쳐요
- 출력이 두 번 찍힌 일이 두 번 있었어요(`readFileTool` 안의 `console.log`, 반복 안의 `답변` 출력). 함수는 값을 돌려주고 출력은 한 곳에서 해요(자주 틀린 점 8번과 같은 뿌리)
- 모델의 말과 하네스의 동작을 나눠 봤어요. 모델 설명이 틀려도("`../package.json` 이 가능합니다") 파일은 안전하고, "읽겠다"는 말은 요청이 아니에요. 4단계 끝 과제 "모델 탓 / 하네스 탓 가르기"로 이어져요
- 예상을 먼저 적은 곳은 거의 다 맞았어요(`startsWith`, `ERR_INVALID_ARG_TYPE`, `await`, `TS2554`, `TS18048`, 힌트 못 읽음, `const`/`let`, 상한 멈춤). 틀린 건 `splice` 자리 번호 하나예요. 예상 없이 실행한 회차도 꽤 있었는데, 예상을 적으면 틀린 곳에서 가장 많이 배워요
- 남은 작은 것: `playground/tool-request.json` 의 감싼 모양(강의 1 순서가 맞음). `chatOnce` 는 이제 `main.ts` 에서 쓰지 않아요

## 보충

### 다음 단계 미리보기

- 폴더 안에 없는 파일(`memo.txt`)은 `readFile` 이 오류를 던져서 질문 전체가 실패해요. 모델은 "파일이 없다"는 말을 듣지 못해요. 도구 오류를 `tool` 메시지로 모델에게 돌려줄지 다음 단계에서 정해요
- 상한에 걸려 멈추면 기록 끝에 답 없는 도구 요청(`tool_calls`)이 남아요. 공부용 서버는 그대로 받아요
- `ToolCall` 의 `arguments` 가 `{ path: string }` 으로 고정돼 있어요. 4단계에서 `list_files`·`search` 를 더하면 도구마다 받는 값이 달라서 도구 등록표(`Record<string, Tool>`)로 바꿔요
- 보물 0/3 의 실패는 모두 모델이 말로만 "읽겠다"고 한 경우예요. 하네스는 맞게 동작했어요. 이런 기록이 4단계의 "모델 탓 / 하네스 탓" 재료예요
