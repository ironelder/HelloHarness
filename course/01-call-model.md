# 1단계 — 모델 한 번 부르기

## 목표

- 공부용 모델 서버에 내 코드로 질문을 보내고, 모델의 답을 출력해요
- 서버가 꺼졌을 때·요청이 잘못됐을 때 알기 쉬운 오류를 보여 줘요

끝났다고 보는 기준: 질문 1개에 모델 답 출력, 서버가 꺼졌을 때 알기 쉬운 오류 메시지가 나오면 끝이에요

## 강의

### 1. 모델 부르기 = JSON 을 보내고 JSON 을 받는 HTTP 요청

주소 `http://127.0.0.1:11435/api/chat` 에 `POST` 로 보내요.

| 보내는 항목 | 값 | 뜻 |
|---|---|---|
| `model` | `"qwen3.5:4b"` | 어떤 모델에게 물을지 |
| `messages` | `[{ "role": "user", "content": "질문" }]` | 대화 내용 |
| `stream` | `false` | 답을 다 만든 뒤 한 번에 받기 |
| `think` | `false` | 생각 모드 끄기(이 모델은 기본으로 긴 생각 글을 써서 느림) |

받는 JSON 은 겹겹이 생겼어요. 모델의 답은 `message.content` 에 있어요.

```
{                                 ← 응답 전체 (ChatResponse)
  "model": "qwen3.5:4b",
  "message": {                    ← ChatMessage (role, content)
    "role": "assistant",
    "content": "..."              ← 모델의 답
  },
  "done": true,
  "total_duration": 2190022708,   ← 걸린 시간(나노초, 약 2.2초)
  ...
}
```

### 2. 응답·요청에 타입 붙이기

- `res.json()` 의 결과는 타입이 `any` 예요. `any` 는 검사를 끄는 타입이라, 받은 값에 붙이는 인터페이스가 **실제 JSON 모양과 같아야** 해요. 틀리게 붙이면 검사가 틀린 코드를 통과시켜요
- 보내는 객체도 인터페이스(`ChatRequest`)를 붙여 변수로 먼저 만들면, `messages` 같은 이름 오타를 `tsc` 가 잡아요(`error TS2561: ... Did you mean to write 'messages'?`)
- 같은 `ChatMessage` 를 요청(`messages: ChatMessage[]`)과 응답(`message: ChatMessage`)에서 같이 써요

### 3. 없을 수도 있는 값 — `process.argv[2]`

`npm start -- "질문"` 의 질문은 `process.argv[2]` 에 들어와요. `noUncheckedIndexedAccess` 때문에 타입이 `string | undefined` 예요. Kotlin 의 `args.getOrNull(0)` 처럼 쓰기 전에 확인해요.

### 4. 실패는 두 종류

| 상황 | 일어나는 일 | 처리 |
|---|---|---|
| 서버가 꺼짐 | `fetch` 가 `TypeError: fetch failed` 예외를 던짐(원인 `ECONNREFUSED`) | `fetch` 한 줄만 `try` 로 감싸고, 알기 쉬운 메시지로 바꿔 다시 던짐 |
| 서버는 켜졌는데 요청이 잘못됨 | 예외 없이 `res.ok === false`, 상태 `404`, 본문 `{"error":"..."}` | `res.ok` 를 직접 확인하고 `res.status`·`error` 로 오류를 던짐 |

함수는 "답을 돌려주거나, 실패하면 던지거나" 하나만 해요. 오류를 문자열로 돌려주면 쓰는 쪽이 답과 오류를 구분하지 못해요. 출력은 `main.ts` 가 `try`/`catch` 로 해요.

## Kotlin 대응

| TypeScript | Kotlin(Android) |
|---|---|
| `interface ChatMessage { role: string; content: string }` | `data class ChatMessage(val role: String, val content: String)` |
| `ChatMessage[]` | `List<ChatMessage>` |
| `JSON.stringify(request)` / `await res.json()` | Retrofit·Gson 의 객체 ↔ JSON 변환 |
| `async function` / `await` | `suspend fun` |
| `res.ok`, `res.status` | `response.isSuccessful`, `response.code()` |
| `fetch` 가 던지는 연결 실패 | `IOException` |

## 과제 (대화로 진행)

1. `curl` 로 `/api/chat` 에 요청을 보내 응답 JSON 보기
2. `src/ollama.ts` — 상수 2개, 인터페이스 `ChatMessage`·`ChatRequest`·`ChatResponse`·`ErrorResponse`, `export async function chatOnce(question: string): Promise<string>`
3. `src/main.ts` — `process.argv[2]` 로 질문을 받아 `chatOnce` 결과 출력, 질문이 없으면 사용법 출력
4. 오류 처리 — 서버를 끄고 실행, 모델 이름을 틀리고 실행

## 확인하기

| 명령 | 기대 출력 |
|---|---|
| `npm run typecheck` | 머리줄 말고 출력 없음 |
| `npm start -- "질문"` | 모델의 답 문장 |
| `npm start` (질문 없음) | 사용법 안내 |
| 서버 끄고 `npm start -- "질문"` | 서버를 띄우라는 알기 쉬운 메시지 |
| 모델 이름을 틀리고 `npm start -- "질문"` | `모델 서버 오류 404 : model '...' not found` |

## 내 답

(2026-11-30, 대화로 진행한 내용을 기록)

1. `curl` 응답: `message.content` 에 답, `total_duration` 약 2.2초, `eval_count` 29
2. 첫 시도에서 만난 문제와 고친 과정
   - 주소에 `//` 누락 → Node 가 너그럽게 읽어 우연히 동작, 고침
   - 요청 키를 `message` 로 씀 → 서버가 무시해 빈 답(`content: ''`) → `messages` 로 고치고 `ChatRequest` 로 요청에 타입을 붙임
   - `ChatResponse.message` 를 `string` 으로 씀 → 객체가 통째로 출력 → `ChatMessage` 로 고침
   - 응답 전체를 `ChatMessage` 로 받음 → `undefined` → 응답 전체는 `ChatResponse`, 답은 `response.message.content`
   - 처음 오류 처리: 오류를 문자열로 `return`, `TypeError` 도 `Error` 라 친절한 메시지가 안 나옴 → `fetch` 만 `try` 로 감싸고 실패는 `throw`, 출력은 `main.ts` 에서
3. 실행 결과: `npm start -- "하늘은 왜 파란색이야?"` → 모델 답 출력. 답에 "라이먼 산란"(실제 레일리 산란) 같은 틀린 내용이 있었음 → 하네스 문제가 아니라 모델 한계
4. 오류 시험: 서버 끔 → `모델 서버에 연결할 수 없어요. 새 터미널에서 ... ollama serve 로 서버를 먼저 띄워 주세요.` / 모델 이름 틀림 → `모델 서버 오류 404 : model 'no-search-model' not found`

## 채점·피드백

### 채점 (2026-11-30) — 통과

| 기준 | 결과 |
|---|---|
| 질문 1개에 모델 답 출력 | 통과 |
| 서버가 꺼졌을 때 알기 쉬운 오류 | 통과 — "무슨 일 + 할 일"을 담음 |
| 요청이 잘못됐을 때(404) 오류 | 통과 |
| 질문이 없을 때 처리(`string \| undefined` 좁히기) | 통과 |
| 타입 검사 | 통과 |

피드백
- `catch (e)` + `instanceof Error` 를 처음부터 맞게 썼어요(기초 과정에서 세 번 틀렸던 모양)
- 이번 단계 실수는 모두 "인터페이스와 실제 JSON 이 달랐다"는 한 가지에서 나왔어요. `res.json()` 이 `any` 라서 생기는 일이에요. 새 API 를 쓸 때는 `curl` 로 실제 JSON 을 먼저 보고 인터페이스를 써요
- 모델 답의 틀린 내용(레일리 산란)과 하네스 동작을 나눠 본 것이 4단계 "모델 탓 / 하네스 탓 가르기"로 이어져요
- 남은 작은 것: `ollama.ts` 의 쓰지 않는 `catch(e)` 는 `catch {` 로, `main.ts` 들여쓰기는 `Shift + Option + F` 로 정리할 수 있어요

## 보충

(필요하면 추가)
