import * as readline from 'node:readline/promises'
import { stdin as input, stdout as output } from 'node:process'
import { chat, type ChatMessage } from './ollama.ts'
import { TOOLS, runTool } from './tools.ts';

const WORK_DIR = process.argv[2] ?? `playground`;
const MAX_TOOL_ROUNDS = 5;
const TOOL_LIST = Object.values(TOOLS).map(tool => tool.definition);
const SYSTEM_PROMPT = '너는 한국어로 3문장 이내로 짧게 답하는 도우미야. 작업 폴더의 문서만 근거로 답해. 먼저 search 도구로 짧은 낱말을 찾고, 더 필요하면 read_file 로 읽어. 답 끝에 출처를 (파일:줄) 형식으로 붙여. 문서에서 찾지 못하면 "문서에서 찾지 못했어요" 라고 답해.';

async function main() {
    console.log(`작업 폴더: ${WORK_DIR}`);
    console.log("종료하려면 /exit 를 입력하세요.");
    const rl = readline.createInterface({ input, output });

    const messages: ChatMessage[] = [];
    messages.push({ role: 'system', content: SYSTEM_PROMPT });
    while (true) {
        let line: string;
        try {
            line = await rl.question('나> ');
        } catch {
            break;
        }

        if (line.trim() === '/exit') {
            break;
        }
        if (line.trim() !== "") {
            const startLength = messages.length;
            try {
                messages.push({ role: 'user', content: line });
                console.log(`보내는 메시지 ${messages.length}개`);
                let answer = await chat(messages, TOOL_LIST);
                messages.push(answer);
                let round = 0;
                while (answer.tool_calls !== undefined && round < MAX_TOOL_ROUNDS) {
                    round += 1;
                    for (const call of answer.tool_calls) {
                        console.log(`[도구 요청] ${call.function.name} ${JSON.stringify(call.function.arguments)}`);
                        const result = await runTool(WORK_DIR, call.function.name, call.function.arguments);
                        messages.push({
                            role: 'tool',
                            tool_name: call.function.name,
                            content: result
                        });
                    }
                    answer = await chat(messages, TOOL_LIST);
                    messages.push(answer);
                }
                if (answer.tool_calls !== undefined) {
                    console.log(`도구를 ${MAX_TOOL_ROUNDS}번 썼는데도 끝나지 않아 멈췄어요.`);
                } else {
                    console.log(`답변 : ${answer.content}`);
                }
            } catch (e) {
                messages.splice(startLength);
                if (e instanceof Error) {
                    console.log(e.message);
                } else {
                    console.log("Unknown Error");
                }
            }
        }
    }

    rl.close();
    console.log("대화를 종료합니다.");
}

main();