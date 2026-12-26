import { mkdir, readFile, writeFile, open, rename, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

export const repository = 'chensyuanruel/ntunhs-campus-hub';
const origin = `https://api.github.com/repos/${repository}`;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const run = promisify(execFile);

async function ghCliRequest(url) {
  if (!url.startsWith(origin)) throw new Error('拒絕其他GitHub來源');
  const apiPath = new URL(url).pathname.slice(1) + new URL(url).search;
  try {
    const { stdout } = await run('gh', ['api', '--include', apiPath], { maxBuffer: 12 * 1024 * 1024, timeout: 25_000 });
    const boundary = stdout.search(/\r?\n\r?\n/);
    const headerText = stdout.slice(0, boundary), body = stdout.slice(boundary).replace(/^\r?\n\r?\n/, '');
    const status = Number(headerText.match(/^HTTP\S*\s+(\d+)/)?.[1] || 200);
    const headers = {};
    for (const line of headerText.split(/\r?\n/).slice(1)) {
      const separator = line.indexOf(':');
      if (separator > 0) headers[line.slice(0, separator)] = line.slice(separator + 1).trim();
    }
    return new Response(body, { status, headers });
  } catch (error) {
    const status = Number(error.stderr?.match(/HTTP (\d+)/)?.[1] || 503);
    return new Response('{}', { status });
  }
}

export async function github(path, { request = fetch, token = process.env.GH_TOKEN, wait = sleep } = {}) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await request(origin + path, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'NTUNHS-APCC', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      redirect: 'manual', signal: AbortSignal.timeout(20_000),
    });
    if (response.ok) return response.json();
    const error = Object.assign(new Error(`GitHub HTTP ${response.status}: ${path}`), {
      status: response.status, retryAt: response.headers.get('x-ratelimit-reset'), retryAfter: response.headers.get('retry-after'),
    });
    if (![502, 503, 504].includes(response.status) || attempt === 2) throw error;
    await wait(500 * 2 ** attempt);
  }
}

export async function paginate(path, options = {}) {
  const rows = [];
  for (let page = 1; page <= 100; page++) {
    const body = await github(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`, options);
    const items = Array.isArray(body) ? body : body.workflow_runs ?? body.workflows ?? body.check_runs;
    if (!Array.isArray(items)) throw new Error(`不支援的分頁格式：${path}`);
    rows.push(...items);
    if (items.length < 100) return rows;
  }
  throw new Error(`資料超過 10,000 筆，不能宣稱完整：${path}`);
}

export async function synchronize(options = {}) {
  const state = { schemaVersion: 1, repository, startedAt: new Date().toISOString(), completedAt: null, coverage: {}, data: {} };
  const sources = { repository: '', prs: '/pulls?state=all', issues: '/issues?state=all', branches: '/branches', forks: '/forks', commits: '/commits', workflows: '/actions/workflows', runs: '/actions/runs', deployments: '/deployments' };
  for (const [name, path] of Object.entries(sources)) {
    try {
      state.data[name] = name === 'repository' ? await github(path, options) : await paginate(path, options);
      state.coverage[name] = { status: 'PASS', checkedAt: new Date().toISOString(), source: origin + path };
    } catch (error) {
      state.coverage[name] = { status: 'BLOCKED', checkedAt: new Date().toISOString(), source: origin + path, error: error.message, retryAt: error.retryAt, retryAfter: error.retryAfter };
      if ([403, 429].includes(error.status)) break;
    }
  }
  for (const name of Object.keys(sources)) state.coverage[name] ??= { status: 'BLOCKED', error: '前一來源達到API限制，本次未查詢', source: origin + sources[name] };
  for (const pr of state.data.prs ?? []) {
    if (pr.state !== 'open') continue;
    try {
      const number = pr.number;
      Object.assign(pr, await github(`/pulls/${number}`, options));
      for (const key of ['commits', 'files', 'reviews']) pr[`${key}Details`] = await paginate(`/pulls/${number}/${key}`, options);
      pr.checkRuns = await paginate(`/commits/${pr.head.sha}/check-runs`, options);
      pr.commitStatuses = await paginate(`/commits/${pr.head.sha}/statuses`, options);
      pr.evidenceBinding = { headSha: pr.head.sha, baseSha: pr.base.sha, checkedAt: new Date().toISOString() };
    } catch (error) {
      pr.detailError = error.message;
      state.coverage[`pr:${pr.number}`] = { status: 'BLOCKED', error: error.message, source: origin + `/pulls/${pr.number}` };
    }
  }
  state.completedAt = new Date().toISOString();
  state.complete = Object.values(state.coverage).every(source => source.status === 'PASS');
  return state;
}

async function main() {
  const directory = resolve(process.env.APCC_STATE_DIR || '.apcc-state');
  await mkdir(directory, { recursive: true });
  const lockPath = resolve(directory, 'sync.lock');
  let lock;
  try { lock = await open(lockPath, 'wx', 0o600); }
  catch { throw new Error('同步鎖存在；先核對是否仍有執行者，不會自動刪鎖或重複執行。'); }
  try {
    await lock.writeFile(JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }));
    const state = await synchronize(process.argv.includes('--gh') ? { request: ghCliRequest } : {});
    const target = resolve(directory, 'snapshot.json');
    let previous = null;
    try { previous = JSON.parse(await readFile(target, 'utf8')); } catch {}
    const payload = { ...state, previousSuccessfulAt: state.complete ? state.completedAt : previous?.previousSuccessfulAt ?? null };
    const temporary = target + '.tmp';
    await writeFile(temporary, JSON.stringify(payload, null, 2), { mode: 0o600 });
    await rename(temporary, target);
    const audit = await open(resolve(directory, 'audit.ndjson'), 'a', 0o600);
    await audit.writeFile(JSON.stringify({ id: crypto.randomUUID(), at: state.completedAt, actor: 'apcc-sync CLI', repository, action: 'github_sync', result: state.complete ? 'PASS' : 'BLOCKED', headSha: state.data.repository?.default_branch ? state.data.branches?.find(b => b.name === state.data.repository.default_branch)?.commit.sha : null, evidence: target }) + '\n');
    await audit.close();
    console.log(JSON.stringify({ repository, complete: state.complete, snapshot: target, sources: state.coverage }));
    if (!state.complete) process.exitCode = 2;
  } finally { await lock.close(); await unlink(lockPath); }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error.message); process.exitCode = 1; });
