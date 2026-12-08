import * as readline from 'node:readline/promises'
import { readFile } from 'node:fs/promises'
import { stdin as input, stdout as output } from 'node:process'
import { chat, type ChatMessage } from './ollama.ts'

async function main() {
    console.log("종료하려면 /exit 를 입력하세요.");
    const rl = readline.createInterface({ input, output });

    const messages: ChatMessage[] = [];
    messages.push({ role: 'system', content: "너는 한국어로 3문장 이내로 짧게 답하는 도우미야." });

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
            try {
                messages.push({ role: 'user', content: line });
                console.log(`보내는 메시지 ${messages.length}개`);
                const answer = await chat(messages);
                messages.push(answer);
                console.log(`답변 : ${answer.content}`);
            } catch (e) {
                messages.pop();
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