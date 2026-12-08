const SERVER_ADDRESS = "http://127.0.0.1:11435/api/chat"
const MODEL_NAME = "qwen3.5:4b"
const MODEL_NAME_TEMP = "no-search-model"

export type Role = 'system' | 'user' | 'assistant'

export interface ChatMessage {
    role: Role,
    content: string
}

interface ChatResponse {
    message: ChatMessage
}

interface ToolFunction {
    name: string,
    description: string,
    parameters: object
}

export interface Tool {
    type: 'function',
    function: ToolFunction         // ← 위에서 만든 ToolFunction 을 안에 넣음
}

interface ChatRequest {
    model: string,
    messages: ChatMessage[],
    stream: boolean,
    think: boolean,
}

interface ErrorResponse {
    error: string
}

export async function chat(messages: ChatMessage[], tools: Tool[]): Promise<ChatMessage> {
    const request: ChatRequest = {
        model: MODEL_NAME,
        messages: messages,
        stream: false,
        think: false,
    }

    let res: Response;
    try {
        res = await fetch(SERVER_ADDRESS,
            {
                method: "POST",
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(request),
            }
        )
    } catch (e) {
        throw new Error(`모델 서버에 연결할 수 없어요. 새 터미널에서 OLLAMA_HOST=127.0.0.1:11435 OLLAMA_NO_CLOUD=1 ollama serve 로 서버를 먼저 띄워 주세요.`);
    }

    if (!res.ok) {
        const errorStatus = res.status;
        const errorRes: ErrorResponse = await res.json();
        throw new Error(`모델 서버 오류 ${errorStatus} : ${errorRes.error}`);
    }
    const response: ChatResponse = await res.json();
    return response.message;
}

export async function chatOnce(question: string): Promise<string> {
    const res = await chat([{ role: 'user', content: question }])
    return res.content;
}