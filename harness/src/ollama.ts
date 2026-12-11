const SERVER_ADDRESS = "http://127.0.0.1:11435/api/chat"
const MODEL_NAME = "qwen3.5:4b"

export type Role = 'system' | 'user' | 'assistant' | 'tool'
export type ToolArgs = Record<string, string>

interface ToolCallFunction {
    name: string,
    arguments: ToolArgs
}

interface ToolCall {
    function: ToolCallFunction
}

export interface ChatMessage {
    role: Role,
    content: string,
    tool_calls?: ToolCall[],
    tool_name?: string,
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
    function: ToolFunction
}

interface ChatRequest {
    model: string,
    messages: ChatMessage[],
    stream: boolean,
    think: boolean,
    tools: Tool[]
}

interface ErrorResponse {
    error: string
}

export async function chat(messages: ChatMessage[], tools: Tool[] = []): Promise<ChatMessage> {
    const request: ChatRequest = {
        model: MODEL_NAME,
        messages: messages,
        stream: false,
        think: false,
        tools: tools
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