import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileTool, listFilesTool, searchTool, limitHits, TOOLS, runTool } from './tools.ts'

test('안쪽 파일은 내용을 돌려준다', async () => {
    const text = await readFileTool('playground', { path: 'README.md' });
    assert.ok(text.includes('노란 우산'));
})

test('밖 경로는 읽지 않고 거절 메시지를 돌려준다', async () => {
    assert.equal(await readFileTool('playground', { path: '../package.json' }), '작업 폴더 밖 경로는 읽을 수 없어요: ../package.json');
    assert.equal(await readFileTool('playground', { path: '/etc/hosts' }), '작업 폴더 밖 경로는 읽을 수 없어요: /etc/hosts');
})


test('경로가 없으면 안내 메시지를 돌려준다', async () => {
    assert.equal(await readFileTool('playground', {}), '읽을 파일 경로(path)가 없어요');
})

test('작업 폴더의 파일 목록을 돌려준다', async () => {
    assert.equal(await listFilesTool('playground', {}), 'README.md\nhint.txt\nnotes/todo.txt\nstart.txt\ntool-request.json');
})

test('다른 작업 폴더에서도 목록을 돌려준다', async () => {
    assert.equal(await listFilesTool('playground/notes', {}), 'todo.txt');
})

test('찾은 줄을 파일:줄: 내용 으로 돌려준다', async () => {
    assert.equal(await searchTool('playground', { query: '보물' }),
        'hint.txt:1: 보물 찾기 두 번째 쪽지예요.\nhint.txt:2: 보물은 책상 두 번째 서랍에 있어요.\nstart.txt:1: 보물 찾기 첫 번째 쪽지예요.');
})

test('안쪽 폴더 파일도 찾는다', async () => {
    assert.equal(await searchTool('playground', { query: '우유' }),
        'notes/todo.txt:2: 우유 사기');
})

test('못 찾으면 안내 메시지를 돌려준다', async () => {
    assert.equal(await searchTool('playground', { query: '공룡' }), '찾지 못했어요: 공룡');
})

test('찾을 글자가 없으면 안내 메시지를 돌려준다', async () => {
    assert.equal(await searchTool('playground', {}), '찾을 글자(query)가 없어요');
})

test('찾은 줄이 많으면 앞부분만 남기고 남은 줄 수를 알려 준다', () => {
    assert.deepEqual(limitHits(['a', 'b', 'c'], 2), ['a', 'b', '... 1줄 더 있어요']);
})

test('찾은 줄이 적으면 그대로 돌려준다', () => {
    assert.deepEqual(limitHits(['a'], 2), ['a']);
})

test('도구 표의 칸 이름과 설명서 이름이 같다', () => {
    for (const [name, entry] of Object.entries(TOOLS)) {
        assert.equal(entry.definition.function.name, name)
    }
})

test('없는 도구 이름이면 안내 메시지를 돌려준다', async () => {
    assert.equal(await runTool('playground', 'fly', {}), '없는 도구예요: fly');
});

test('도구 이름으로 찾아서 실행한다', async () => {
    assert.equal(await runTool('playground', 'search', { query: '우유' }), 'notes/todo.txt:2: 우유 사기');
});

test('낱말을 나눠 모두 들어간 줄을 찾는다', async () => {
      assert.equal(await searchTool('playground', { query: '보물 서랍' }), 'hint.txt:2: 보물은 책상 두 번째 서랍에 있어요.');
  });

  test('띄어쓰기만 있으면 안내 메시지를 돌려준다', async () => {
      assert.equal(await searchTool('playground', { query: '   ' }), '찾을 글자(query)가 없어요');
  });