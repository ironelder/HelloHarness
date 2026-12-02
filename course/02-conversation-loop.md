# 2단계 — 대화 반복

## 목표

- 터미널에서 여러 번 묻고 답하는 대화를 만들어요
- 앞에서 한 말을 기억하는 대화를 만들어요. 하네스가 대화 기록을 매번 통째로 다시 보내요
- 종료 명령으로 깔끔하게 끝내요

끝났다고 보는 기준: 여러 번 묻고 답하기, 앞 대화 내용을 기억, 종료 명령(`/exit`)이 되면 끝이에요

## 강의

### 1. 모델은 기억이 없어요

모델 서버는 요청을 받을 때마다 처음 보는 사람처럼 받아요. 앞 대화를 기억하는 것처럼 보이는 건 하네스가 **지금까지 나눈 대화 전체를 매번 다시 보내기** 때문이에요.

두 번째 질문을 보낼 때 `messages` 는 이렇게 생겨요.

```
[
  { "role": "system",    "content": "너는 한국어로 3문장 이내로 짧게 답하는 도우미야." },
  { "role": "user",      "content": "내가 좋아하는 과일은 사과야." },
  { "role": "assistant", "content": "..." },   ← 모델이 앞에서 한 답도 하네스가 다시 넣어요
  { "role": "user",      "content": "내가 좋아하는 과일이 뭐라고 했지?" }
]
```

1단계는 이 배열에 질문 1개만 넣었어요. 2단계는 이 배열을 계속 키워 가며 보내요.

### 2. 터미널에서 한 줄씩 입력받기 — `readline` (새로)

Node 에 들어 있는 `node:readline/promises` 를 써요.

```ts
import * as readline from 'node:readline/promises'
import { stdin as input, stdout as output } from 'node:process'

const rl = readline.createInterface({ input, output })  // 키보드 입력과 화면 출력을 연결
const line = await rl.question('나> ')                    // 프롬프트를 띄우고 Enter 를 기다림 → 입력한 글자
rl.close()                                                // 입력 연결을 닫음
```

- `rl.question` 은 `Promise<string>` 을 돌려줘요. 타입에 `undefined` 가 없으니 `undefined` 확인은 하지 않아요
- 입력 앞뒤 공백은 `line.trim()` 으로 정리한 뒤 `/exit` 와 비교하고, 빈 줄은 모델에 보내지 않아요
- **`rl.close()` 를 빼면 `/exit` 뒤에도 프로그램이 끝나지 않아요.** Node 는 코드를 끝까지 실행한 뒤에도 기다리는 것(타이머·네트워크 연결·키보드 입력)이 하나도 없을 때만 끝나요. `readline` 은 만든 순간부터 키보드 입력을 듣고 있어요

### 3. 입력 중단 — Ctrl+C·Ctrl+D

`나> ` 에서 입력을 기다리는 중에 Ctrl+C 를 누르면 프로그램이 처리되지 않은 오류로 멈춰요.

```
AbortError: Aborted with Ctrl+C
```

- readline 이 `rl.question` 의 Promise 를 `AbortError` 로 거절하고, `await` 가 그 자리에서 오류를 던져요. 아무도 잡지 않으니 `rl.close()` 와 마침 문구까지 가지 못해요
- Ctrl+D 는 `Aborted with Ctrl+D` 로 같아요
- **`rl.question` 한 줄만 `try` 로 감싸고, `catch` 에서 `break` 해요.** 1단계의 "`fetch` 한 줄만 `try`"와 같은 원칙이에요

| 실패 | 할 일 |
|---|---|
| 모델 호출 실패 | 오류를 보여 주고 대화를 이어감 |
| 입력 중단(Ctrl+C·Ctrl+D) | 반복을 멈추고 `rl.close()` → 마침 문구 |

TypeScript 의 `try` 는 값이 아니라 문장이에요. `try` 블록 안에서 만든 `const` 는 블록 밖에서 보이지 않아요. 그래서 `try` 위에서 `let line: string` 으로 먼저 선언하고, `try` 안에서 값을 넣어요. `catch` 가 반드시 `break` 하니까 `tsc` 는 `try` 다음 줄에서 `line` 에 값이 들어 있다고 판단해요.

### 4. 역할 유니온 타입 (복습)

`role: string` 이면 `'users'` 같은 오타도 검사를 통과해요. 역할은 세 가지뿐이니 타입으로 못 박아요.

```ts
export type Role = 'system' | 'user' | 'assistant'
```

| 역할 | 누가 쓰나 | 뜻 |
|---|---|---|
| `system` | 하네스 | 대화 전체에 적용되는 규칙. 배열 맨 앞에 1개 |
| `user` | 사람 | 질문 |
| `assistant` | 모델 | 답. 하네스가 받은 답을 그대로 배열에 다시 넣음 |

오타를 내면 `tsc` 가 맞는 단어까지 알려 줘요.

```
error TS2820: Type '"users"' is not assignable to type 'Role'. Did you mean '"user"'?
```

### 5. 대화 기록 키우기와 실패하면 되돌리기

한 바퀴 = 사용자 메시지 `push` → 배열 전체를 `chat(messages)` 로 보냄 → 받은 답 `push`.

- 메시지 1개는 문자열이 아니라 `{ role, content }` **객체**예요. 배열 타입은 `ChatMessage[]`
- `interface` 에는 생성자가 없어요. `messages.push({ role: 'user', content: text })` 처럼 객체를 바로 써요
- 객체를 변수에 먼저 담으면 `role` 이 `string` 으로 넓혀져서 `push` 할 때 막혀요(`TS2345`). `push(...)` 안에 바로 쓰거나 변수에 `: ChatMessage` 를 붙여요
- `chat` 이 돌려준 답은 이미 `role: 'assistant'` 가 든 `ChatMessage` 라 그대로 `push` 해요
- 실패하면 방금 넣은 사용자 메시지를 `messages.pop()` 으로 빼요. 그대로 두면 다음 요청에 답 없는 사용자 메시지가 연달아 들어가요
- `const` 배열도 `push`·`pop` 이 돼요. 변수를 다른 배열로 바꾸는 것만 막아요

### 6. 타입만 가져오기 — `import { chat, type ChatMessage }`

`tsconfig.json` 의 `verbatimModuleSyntax` 가 켜져 있으면 타입을 가져올 때 `type` 을 붙여야 해요. 빼면 검사와 실행이 다르게 실패해요.

| 명령 | 결과 |
|---|---|
| `npm run typecheck` | `error TS1484: 'ChatMessage' is a type and must be imported using a type-only import ...` |
| `npm start` | `SyntaxError: The requested module './ollama.ts' does not provide an export named 'ChatMessage'` |

Node 는 실행할 때 타입을 지우는데, `type` 표시가 없는 이름은 값으로 남아 실제로는 없는 export 를 찾아요. 0단계의 "검사(`tsc`)와 실행(`node`)은 따로"가 다시 나와요.

## Kotlin 대응

| TypeScript | Kotlin |
|---|---|
| `await rl.question('나> ')` | `print("나> "); readLine()` |
| `rl.close()` | `Scanner.close()` |
| `readline` 이 입력을 듣는 동안 프로그램이 안 끝남 | 데몬이 아닌 스레드가 살아 있으면 JVM 이 안 끝남 |
| `rl.question(...)` 의 타입 `Promise<string>` | `readLine()` 의 타입 `String?` (null 확인 필요) |
| `let line: string; try { line = await ... } catch { break }` | `val line = try { readLine() } catch (e: Exception) { break }` |
| `type Role = 'system' \| 'user' \| 'assistant'` | `enum class Role { SYSTEM, USER, ASSISTANT }` |
| `const messages: ChatMessage[] = []` | `val messages = mutableListOf<ChatMessage>()` |
| `messages.push({ role: 'user', content: text })` | `messages.add(ChatMessage("user", text))` |
| `messages.pop()` | `messages.removeLast()` |
| 백틱 안에 객체 → `[object Object]` | 문자열 템플릿 안 data class → `ChatMessage(role=..., content=...)` |

## 과제 (대화로 진행)

1. 모델 없이 입력 반복 — `나> ` 로 받아 `받음: <입력>` 출력, `/exit` 로 종료. 실험 (가) `rl.close()` 를 빼고 `/exit`, (나) `나> ` 에서 Ctrl+C
2. 반복 안에서 1단계 `chatOnce` 부르기 → 모델이 앞 대화를 기억하지 못하는 것 확인
3. 기억하는 대화
   - `ollama.ts`: `Role` 타입, `ChatMessage` export, `export async function chat(messages: ChatMessage[]): Promise<ChatMessage>`, `chatOnce` 는 `chat` 을 부르게 줄임
   - `main.ts`: 시스템 메시지(`너는 한국어로 3문장 이내로 짧게 답하는 도우미야.`)로 시작하는 `messages`, 바퀴마다 `push` → `(보내는 메시지 N개)` 출력 → `chat` → 답 `push`, 실패하면 `pop`, Ctrl+C·Ctrl+D 처리
   - 실험 (다) 역할 오타 후 타입 검사, (라) 대화 중 서버를 껐다 켜며 메시지 개수 보기
4. 기억 시험 — 시나리오 3개를 3번씩, 매번 `npm start` 를 새로 실행

| 시나리오 | 첫 질문 | 두 번째 질문 | 기대 |
|---|---|---|---|
| 과일 | `내가 좋아하는 과일은 사과야.` | `내가 좋아하는 과일이 뭐라고 했지?` | 사과 |
| 고양이 | `우리 집 고양이 이름은 나비야.` | `우리 고양이 이름이 뭐였지?` | 나비 |
| 계산 | `3 더하기 4는?` | `거기에 10을 곱하면?` | 70 |

## 확인하기

| 명령·입력 | 기대 출력 |
|---|---|
| `npm run typecheck` | 머리줄 말고 출력 없음 |
| `npm start` → 과일 두 질문 | `보내는 메시지 2개` → `4개`, 두 번째 답에 사과 |
| 빈 줄·공백만 있는 줄 | 모델에 보내지 않고 다시 `나> ` |
| ` /exit ` (앞뒤 공백) | 마침 문구 출력 후 종료 |
| `나> ` 에서 Ctrl+C·Ctrl+D | 오류 없이 마침 문구 출력 후 종료 |
| 대화 중 서버를 끄고 질문 → 서버를 켜고 다시 질문 | 연결 오류 출력, 다시 질문할 때 메시지 개수가 실패한 질문 때와 같음(`pop` 이 없으면 1개 더 많음) |
| 역할을 틀리게 쓰고 `npm run typecheck` | `error TS2820: ... Did you mean '"user"'?` |
| (`rl.close()` 를 뺀 채) `/exit` | 프로그램이 끝나지 않음 |

## 내 답

(2026-12-02, 대화로 진행한 내용을 기록)

1. 과제 1
   - 과제 2의 `chatOnce` 호출까지 앞당겨 작성. `try` 를 반복 안에 둬서 실패해도 대화가 이어짐
   - 첫 시도에서 고친 것: 마침 문구 없음, `trim()` 없음(빈 줄을 모델에 보내고 ` /exit` 로 안 끝남), `if (line !== undefined)` (Kotlin `String?` 습관), 함수 이름 `chat` (과제 3의 `chat` 과 겹침 → `main`)
   - 실험 (가): "계속 읽어야 해서 `/exit` 를 넣어도 종료되지 않음" — 맞음
   - 실험 (나): 예상 "강제 종료" → 실제 `AbortError: Aborted with Ctrl+C` 로 멈추고 마침 문구 없음
2. 과제 2: 두 번째 질문에 "이전에 나누었던 내용을 기억하지 못해 … 알 수 없습니다". 모델은 이유를 "기술적 제한"이라고 했지만 실제 원인은 하네스가 질문 1개만 보낸 것
3. 과제 3
   - 메시지 배열을 `string[]` 로 만들어 문자열을 넣음 → `ChatMessage[]` 와 `{ role, content }` 객체로 고침
   - 답을 `${answer}` 로 출력 → `답변 : [object Object]` → `answer.content` 로 고침
   - `chatOnce` 를 `chat` 호출로 줄이면서 `try`/`catch` 로 모든 오류를 "연결할 수 없어요"로 덮음 → 모델 이름이 틀려도(404) 서버를 띄우라는 안내가 나옴 → `try` 를 빼서 `chat` 의 오류를 그대로 올려 보냄
   - 고친 내용을 저장하지 않은 채 확인을 요청한 일 1번(디스크의 파일이 그대로였음)
   - 실행: `보내는 메시지 2개` → `4개`, `사과가요!`
   - 실험 (다): `error TS2820: Type '"users"' is not assignable to type 'Role'. Did you mean '"user"'?`
   - 실험 (라): `2개` → `4개` 까지 대화 → 서버 끔 → 질문 `6개` 출력 후 연결 오류 → 서버 켬 → 다시 질문 `6개`. 예상 "`pop` 이 없으면 7개" — 맞음
   - Ctrl+C → `대화를 종료합니다.` (Ctrl+D 는 학습자 코드로 따로 실행하지 않음)
4. 과제 4

| 시나리오 | 1회 | 2회 | 3회 |
|---|---|---|---|
| 과일 | 맞힘 | 맞힘 — 없는 말 "자신사모"가 섞임 | 애매 — 사과는 나왔지만 "말씀드려 주세요"로 말하는 사람이 뒤바뀜 |
| 고양이 | 맞힘 | 맞힘 | 맞힘 — 새로 실행하지 않고 같은 대화에서 반복(더 쉬운 조건) |
| 계산 | 맞힘 | 맞힘 | 맞힘 |

## 채점·피드백

### 채점 (2026-12-02) — 통과

| 기준 | 결과 |
|---|---|
| 여러 번 묻고 답하기 | 통과 |
| 앞 대화 내용을 기억 | 통과 — 계산 시나리오에서 모델의 앞 답(7)까지 이어받음 |
| 종료 명령 | 통과 — `/exit`(앞뒤 공백 포함), Ctrl+C. Ctrl+D 는 같은 `catch` 로 처리되는 것을 참고 풀이에서만 확인 |
| 실패하면 기록 되돌리기(`pop`) | 통과 |
| 역할 유니온 타입 | 통과 |
| 타입 검사 | 통과 |
| 모델 동작(기록만) | 기억할 내용은 9번 모두 전달됨. 문장은 흔들림("자신사모"·"명장님"·말하는 사람 뒤바뀜) — 4B 모델 한계 |

피드백
- `try` 를 반복 안에 두고, Ctrl+C 처리를 `rl.question` 한 줄에만 둔 것은 1단계의 "알고 있는 실패 하나만 잡는다"를 그대로 쓴 것이에요
- 1단계 "타입 ≠ 실제 값"이 두 번 다시 나왔어요(`string[]` 메시지, `[object Object]`). 값이 실제로 무슨 모양인지 먼저 보고 써요
- 잡은 오류를 다른 문구로 덮어쓰면 원인이 사라져요. 잡아서 할 일이 없으면 `catch` 하지 않고 그대로 올려 보내요
- 과제 2에서 모델이 말한 이유("기술적 제한")와 실제 원인(하네스가 질문 1개만 보냄)을 나눠 본 것, 과제 4에서 기억(하네스)과 말솜씨(모델)를 나눠 본 것이 4단계 "모델 탓 / 하네스 탓 가르기"로 이어져요
- 남은 작은 것: `ollama.ts` 의 쓰지 않는 `MODEL_NAME_TEMP`, `chatOnce` 의 `let res: ChatMessage;` 는 `const res = await chat(...)` 한 줄로, `line.trim()` 두 번은 `const text = line.trim()` 한 번으로, `readLine` 별칭은 보통 `readline` 으로 써요

## 보충

### 질문: 대화가 안 잘리게 하려면 벡터 압축 같은 걸 쓰나요?

아니요. 벡터는 대화를 줄이는 데가 아니라 **찾는 데** 써요. 답하는 모델은 벡터를 읽지 못하고 글자(토큰)만 읽어요. 벡터를 원래 글로 되돌릴 수도 없어요. 그래서 벡터로 찾은 뒤에도 대화에는 원래 글을 넣어요.

창(컨텍스트)이 꽉 찰 때 하네스가 쓰는 방법은 보통 네 가지예요.

| 방법 | 하는 일 | 대가 |
|---|---|---|
| 창 키우기 | `num_ctx` 를 늘림 | 메모리를 더 씀 |
| 오래된 대화 버리기 | 시스템 메시지와 최근 몇 턴만 보냄 | 오래전에 한 말을 잊음 |
| 오래된 대화 요약 | 앞부분을 짧은 메시지 1개로 바꿈 | 요약에서 빠진 내용을 잊음 |
| 필요한 부분만 찾아 넣기 | 문서를 통째로 넣지 않고 관련 부분만 넣음. 벡터는 여기서 씀 | 검색이 틀리면 필요한 내용이 빠짐 |

어떤 방법을 써도 창은 언젠가 넘쳐요. 고민할 것은 "무엇을 남기나"예요. 4단계(`search` 도구)와 5단계(파일 크기 제한)에서 직접 다뤄요.

### 다음 단계 미리보기

대화가 길어질수록 보내는 메시지 개수와 토큰이 계속 늘어요. 공부용 서버의 창은 4096 토큰으로 떠 있어요(`ollama ps` 의 CONTEXT, 모델 자체는 262144 까지). 넘으면 어떻게 되는지는 3단계 준비 때 시험해서 적어요.
