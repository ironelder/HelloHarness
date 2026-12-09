import * as readline from 'node:readline/promises'
import { stdin as input, stdout as output } from 'node:process'
import { chat, type ChatMessage } from './ollama.ts'
import { READ_FILE_TOOL, readFileTool } from './tools.ts';

const WORK_DIR = `playground`;
const MAX_TOOL_ROUNDS = 5;

async function main() {
    console.log("종료하려면 /exit 를 입력하세요.");
    const rl = readline.createInterface({ input, output });

    const messages: ChatMessage[] = [];
    messages.push({ role: 'system', content: "너는 한국어로 3문장 이내로 짧게 답하는 도우미야. 파일 내용이 필요하면 read_file 도구를 써." });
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
                let answer = await chat(messages, [READ_FILE_TOOL]);
                messages.push(answer);
                let round = 0;
                while (answer.tool_calls !== undefined && round < MAX_TOOL_ROUNDS) {
                    round += 1;
                    for (const call of answer.tool_calls) {
                        console.log(`[도구 요청] ${call.function.name} ${call.function.arguments.path}`);
                        const result = await readFileTool(WORK_DIR, call.function.arguments.path);
                        messages.push({
                            role: 'tool',
                            tool_name: call.function.name,
                            content: result
                        });
                    }
                    answer = await chat(messages, [READ_FILE_TOOL]);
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