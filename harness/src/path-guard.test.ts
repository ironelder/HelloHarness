import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as path from 'node:path'
import { resolveInside } from './path-guard.ts'

const root = path.resolve('playground');

test('안쪽 파일은 최종 주소를 돌려준다', () => {
    assert.equal(resolveInside('playground', 'README.md'), `${root}/README.md`)
    assert.equal(resolveInside('playground', 'docs/a.md'), `${root}/docs/a.md`)
    assert.equal(resolveInside('playground', 'docs/../b.md'), `${root}/b.md`)
    assert.equal(resolveInside('playground', '..notes.txt'), `${root}/..notes.txt`)
    assert.equal(resolveInside('playground', '../secret.txt'), null)
    assert.equal(resolveInside('playground', '/etc/hosts'), null)
    assert.equal(resolveInside('playground', 'docs/../../x'), null)
    assert.equal(resolveInside('playground', '../playground2/secret.txt'), null)
})

test('처음 테스트가 놓친 경우', () => {
    assert.equal(resolveInside('playground', 'LICENSE'), `${root}/LICENSE`)
    assert.equal(resolveInside('playground', 'docs/notes'), `${root}/docs/notes`)
    assert.equal(resolveInside('playground', './../secret.txt'), null)
    assert.equal(resolveInside('playground', '/etc/hosts.conf'), null)
    assert.equal(resolveInside('playground', 'docs/./../b.md'), `${root}/b.md`)
    assert.equal(resolveInside('course', 'a.md'), `${path.resolve('course')}/a.md`)
})