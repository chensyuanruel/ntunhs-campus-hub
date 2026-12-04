import test from 'node:test';
import assert from 'node:assert/strict';
import { paginate, synchronize, github } from '../scripts/apcc-sync.mjs';

test('外部fork PR取自base repository pulls，完整讀取第二頁', async () => {
  const request = async url => {
    const page = Number(new URL(url).searchParams.get('page'));
    return Response.json(page === 1 ? Array.from({ length: 100 }, (_, number) => ({ number, head: { repo: { full_name: 'outside/fork' } } })) : [{ number: 101 }]);
  };
  const rows = await paginate('/pulls?state=all', { request });
  assert.equal(rows.length, 101);
  assert.equal(rows[0].head.repo.full_name, 'outside/fork');
});
test('API限流不重試、不把未查詢來源當空結果', async () => {
  let calls = 0;
  const state = await synchronize({ request: async () => { calls++; return new Response('{}', { status: 403, headers: { 'x-ratelimit-reset': '2000000000' } }); } });
  assert.equal(calls, 1);
  assert.equal(state.complete, false);
  assert.equal(state.coverage.repository.retryAt, '2000000000');
  assert.equal(state.coverage.prs.status, 'BLOCKED');
  assert.equal(state.data.prs, undefined);
});
test('5xx有界重試，HTTP重新導向不轉送憑證', async () => {
  let count = 0;
  await github('', { request: async () => new Response('{}', { status: ++count < 3 ? 503 : 200 }), wait: async () => {} });
  assert.equal(count, 3);
  await assert.rejects(github('', { request: async (url, options) => { assert.equal(options.redirect, 'manual'); return new Response('', { status: 302 }); } }), /302/);
});
test('PR細節失敗使整體同步為不完整', async () => {
  const request = async url => {
    const path = new URL(url).pathname;
    if (path.endsWith('/pulls/1')) return new Response('{}', { status: 404 });
    if (path.endsWith('/pulls')) return Response.json([{ number: 1, state: 'open', head: { sha: 'new' } }]);
    if (path.endsWith('/ntunhs-campus-hub')) return Response.json({ default_branch: 'main' });
    return Response.json([]);
  };
  const state = await synchronize({ request });
  assert.equal(state.complete, false);
  assert.equal(state.coverage['pr:1'].status, 'BLOCKED');
});
