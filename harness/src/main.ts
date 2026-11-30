import { chatOnce } from './ollama.ts'

async function chat() {
    const question = process.argv[2];
    if(question !== undefined) {
        try {
        const answer = await chatOnce(question);
        console.log(answer);
        } catch(e) {
            if(e instanceof Error) {
                console.log(e.message);
            } else {
                console.log("Unknown Error");
            }
        }
    } else {
        console.log(`질문 입력, 사용법 npm start -- "질문"`);
    }
}

chat();