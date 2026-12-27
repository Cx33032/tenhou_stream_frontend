import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const base = 'http://localhost:4749';

test('pages can follow changes without holding a connection open', async (t) => {
  const data = await mkdtemp(path.join(tmpdir(), 'tenhou-stage-'));
  const server = spawn(process.execPath, ['server.js', '--port=4749', `--data=${data}`], { cwd: root });
  t.after(async () => { server.kill(); await rm(data, { recursive: true, force: true }); });
  await new Promise((resolve, reject) => { server.stdout.once('data', resolve); server.once('exit', () => reject(new Error('server did not start'))); });

  const get = (rev = '') => fetch(`${base}/api/state?rev=${rev}`, { signal: AbortSignal.timeout(3000) });
  const first = await (await get()).json();
  assert.equal((await get(first.rev)).status, 204);

  first.state.stage.goal = 'x';
  const saved = await fetch(`${base}/api/state`, { method: 'POST', body: JSON.stringify({ rev: first.rev, state: first.state, label: 'goal' }) });
  assert.equal(saved.status, 200);
  const next = await get(first.rev);
  assert.equal(next.status, 200);
  assert.equal((await next.json()).state.stage.goal, 'x');

  assert.equal((await fetch(`${base}/api/state`, { headers: { origin: 'https://evil.example' } })).status, 403);
});
