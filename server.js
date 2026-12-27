// Local server for the stage. No dependencies. Only reachable from this computer.
import { createServer } from 'node:http';
import { readFile, writeFile, rename, mkdir, access } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanState, newDay } from './public/rules.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const arg = (name, fallback) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const PORT = Number(arg('port', 4747));
const DATA = path.resolve(root, arg('data', 'data'));
const STATE = path.join(DATA, 'state.json');
const PUBLIC = path.join(root, 'public');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const PAGES = { '/': 'control.html', '/control': 'control.html', '/stage': 'stage.html' };

const exists = (f) => access(f).then(() => true, () => false);

async function load() {
  if (!(await exists(STATE))) return cleanState();
  try {
    return cleanState(JSON.parse(await readFile(STATE, 'utf8')));
  } catch {
    const aside = path.join(DATA, `state.unreadable-${Date.now()}.json`);
    await rename(STATE, aside);
    console.warn(`Saved state could not be read. It was kept as ${aside} and a fresh one was started.`);
    return cleanState();
  }
}

async function writeJson(file, value) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(`${file}.tmp`, JSON.stringify(value, null, 2));
  await rename(`${file}.tmp`, file);
}

let state = await load();
let rev = Date.now();
const undo = [];
const clients = new Set();
const snapshot = () => ({ rev, state, undo: undo.at(-1)?.label ?? null });

async function save(next, label) {
  await writeJson(STATE, next);
  if (label) {
    undo.push({ state, label });
    if (undo.length > 50) undo.shift();
  }
  state = next;
  rev++;
  const message = `data: ${JSON.stringify(snapshot())}\n\n`;
  for (const res of clients) res.write(message);
}

async function archive() {
  if (!state.events.length) return;
  const dir = path.join(DATA, 'history');
  let file = path.join(dir, `${state.date}.json`);
  for (let n = 2; await exists(file); n++) file = path.join(dir, `${state.date}-${n}.json`);
  await writeJson(file, state);
}

async function body(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 500_000) throw new Error('Request too large');
  }
  return JSON.parse(raw || '{}');
}

// One change at a time, so two open panels can't overwrite each other.
let queue = Promise.resolve();
const inTurn = (job) => (queue = queue.then(job, job));

const hosts = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];

const server = createServer(async (req, res) => {
  const json = (status, value) => {
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(value));
  };
  try {
    // Other websites open in your browser must not be able to read or edit the stage.
    const { origin, host } = req.headers;
    if (!hosts.includes(host) || (origin && !hosts.includes(origin.replace('http://', '')))) {
      return json(403, { error: 'Only pages from this server may use it' });
    }
    const url = new URL(req.url, `http://${host}`);

    if (req.method === 'GET' && url.pathname === '/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      res.write(`retry: 1000\ndata: ${JSON.stringify(snapshot())}\n\n`);
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }

    if (req.method === 'POST' && url.pathname.startsWith('/api/')) {
      const input = await body(req);
      return await inTurn(async () => {
        if (input.rev !== rev) return json(409, snapshot());
        if (url.pathname === '/api/state') await save(cleanState(input.state), String(input.label ?? 'change').slice(0, 80));
        else if (url.pathname === '/api/undo') { const last = undo.pop(); if (last) await save(last.state, null); }
        else if (url.pathname === '/api/new-day') { await archive(); await save(newDay(state), String(input.label ?? 'new day').slice(0, 80)); }
        else return json(404, { error: 'Not found' });
        json(200, snapshot());
      });
    }

    if (req.method === 'GET') {
      const file = path.join(PUBLIC, PAGES[url.pathname] ?? path.normalize(decodeURIComponent(url.pathname)));
      const type = TYPES[path.extname(file)];
      if (file.startsWith(PUBLIC + path.sep) && type && (await exists(file))) {
        res.writeHead(200, { 'content-type': type.startsWith('text/') ? `${type}; charset=utf-8` : type, 'cache-control': 'no-cache' });
        return res.end(await readFile(file));
      }
    }
    json(404, { error: 'Not found' });
  } catch (error) {
    if (!res.headersSent) json(500, { error: error.message });
    else res.end();
  }
});

setInterval(() => { for (const res of clients) res.write(': keep-alive\n\n'); }, 20_000).unref();

const control = `http://localhost:${PORT}/control`;
const openBrowser = () => {
  if (process.argv.includes('--open') && process.platform === 'win32') {
    spawn('cmd', ['/c', 'start', '', control], { detached: true, stdio: 'ignore' }).unref();
  }
};

server.on('error', (error) => {
  if (error.code !== 'EADDRINUSE') throw error;
  console.log(`Port ${PORT} is already in use. The stage is probably running in another window.\nControl panel: ${control}`);
  openBrowser();
  process.exitCode = 1;
});
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Tenhou stage is running. Keep this window open while you stream.

  Control panel   ${control}
  OBS stage       http://localhost:${PORT}/stage   (Browser source, 1920 x 1080)
`);
  openBrowser();
});
