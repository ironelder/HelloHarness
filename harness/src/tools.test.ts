import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileTool} from './tools.ts'

test('안쪽 파일은 내용을 돌려준다', async () => {
    const text = await readFileTool('playground', 'README.md');
    assert.ok(text.includes('노란 우산'));
})

test('밖 경로는 읽지 않고 거절 메시지를 돌려준다', async () => {
    assert.equal(await readFileTool('playground', '../package.json'), '작업 폴더 밖 경로는 읽을 수 없어요: ../package.json');
    assert.equal(await readFileTool('playground', '/etc/hosts'), '작업 폴더 밖 경로는 읽을 수 없어요: /etc/hosts');
})
