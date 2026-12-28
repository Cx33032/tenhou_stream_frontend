import { RANKS, applyPoints, dayStats, plain, pointsFor, replay, signed } from './rules.js';
import { lengthName, lobbyName, rankName, setLanguage, t } from './i18n.js';
import { follow } from './live.js';
import { relabel, tile } from './tile.js';

const $ = (id) => document.getElementById(id);
const el = (tag, className = '', ...children) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter((c) => c !== null));
  return node;
};
const NUMERALS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const tone = (n) => (n < 0 ? 'minus' : '');

const params = new URLSearchParams(location.search);
const pinned = params.get('scene'); // ?scene=starting keeps one browser source on one scene
document.documentElement.classList.toggle('obs', Boolean(window.obsstudio));
document.documentElement.classList.toggle('clean', params.has('clean'));

const stage = $('stage');
const rankTile = tile();
$('rank-tile').append(rankTile);
function fit() {
  const scale = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.style.transform = scale === 1 ? '' : `scale(${scale})`;
}
addEventListener('resize', fit);
fit();

let last = null; // what was on screen before, so only real changes animate
let state = null;
let promotedUntil = 0;

function render(next) {
  state = next;
  const { mode } = state;
  const day = replay(state);
  const stats = dayStats(day, mode);
  const rank = RANKS[day.rank];
  const newest = day.games.at(-1);
  const same = last && last.mode === mode;
  const drew = same && day.games.length === last.games + 1 && newest.event.id !== last.newest;
  const rankChanged = same && last.rank !== day.rank;
  if (drew && newest.change === 'up') promotedUntil = Date.now() + 12_000;
  else if (rankChanged || !same) promotedUntil = 0;

  document.documentElement.dataset.theme = state.stage.theme;
  setLanguage(state.stage.lang);
  document.querySelector('#game-hole small').textContent = t('holeAt', GAME.w, GAME.h, GAME.x, GAME.y);
  document.querySelector('#cam-hole small').textContent = t('holeAt', CAM.w, CAM.h, CAM.x, CAM.y);
  stage.classList.toggle('cam', state.stage.cam);
  stage.classList.toggle('three', mode === '3');
  cutHoles(state.stage.cam);

  renderStanding(day, stats, rank, rankChanged, same ? last.pt : day.pt);
  renderStakes(day, rank);
  renderToday(stats);
  renderHand(day, drew);
  $('goal').textContent = state.stage.goal;
  $('message').textContent = state.stage.message;
  $('notes').classList.toggle('bare', !state.stage.goal && !state.stage.message);
  stage.hidden = false;
  renderChart(stats);
  renderScene(day, stats, rank);

  last = { mode, games: day.games.length, newest: newest?.event.id, rank: day.rank, pt: day.pt };
}

// Where the sources sit in OBS. Tenhou draws its table in the middle of the window with black at
// both sides, so a full-size capture is shifted left until the table meets the edge of the stage.
const GAME = { x: -223, y: 0, w: 1920, h: 1080 };
const CAM = { x: 1525, y: 847, w: 371, h: 209 };
// Left edge of the table, bottom to top, measured on a 1440 × 810 capture; the right edge mirrors it around x = 730.
const TABLE = (() => {
  const k = GAME.w / 1440;
  const at = (x, y) => `${GAME.x + x * k} ${GAME.y + y * k}`;
  const right = (x, y) => at(1460 - x, y);
  return `M${at(167, 810)}L${at(167, 384)}C${at(172, 330)} ${at(182, 250)} ${at(190, 170)}`
    + `C${at(196, 110)} ${at(190, 90)} ${at(208, 54)}C${at(220, 30)} ${at(238, 10)} ${at(262, 0)}`
    + `L${right(262, 0)}C${right(238, 10)} ${right(220, 30)} ${right(208, 54)}`
    + `C${right(190, 90)} ${right(196, 110)} ${right(190, 170)}`
    + `C${right(182, 250)} ${right(172, 330)} ${right(167, 384)}L${right(167, 810)}z`;
})();
document.querySelector('#frame path').setAttribute('d', TABLE);

// The cloth covers everything except the table and the webcam, so nothing else shows through.
function cutHoles(cam) {
  const box = ({ x, y, w, h }) => `M${x} ${y}h${w}v${h}h${-w}z`;
  const holes = TABLE + (cam ? box(CAM) : '');
  $('cloth').style.clipPath = `path(evenodd, "${box({ x: 0, y: 0, w: 1920, h: 1080 })}${holes}")`;
}

let counting;
function countTo(node, from, to) {
  cancelAnimationFrame(counting);
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { node.textContent = plain(to); return; }
  const began = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - began) / 800);
    node.textContent = plain(Math.round(from + (to - from) * (1 - (1 - t) ** 3)));
    if (t < 1) counting = requestAnimationFrame(step);
  };
  counting = requestAnimationFrame(step);
  setTimeout(() => { if (last?.pt === to) node.textContent = plain(to); }, 1000);
}

function renderStanding(day, stats, rank, rankChanged, fromPt) {
  relabel(rankTile, ...rank.tile);
  if (rankChanged) {
    $('rank-tile').classList.remove('flip');
    void $('rank-tile').offsetWidth;
    $('rank-tile').classList.add('flip');
  }
  $('name').textContent = state.stage.name;
  $('rank-en').textContent = t('rankLine', rank, t('mode', state.mode));

  const [value, target] = $('pt').children;
  const ladder = rank.goal !== null;
  $('pt').classList.toggle('long', !ladder);
  if (ladder) countTo(value, rankChanged ? day.pt : fromPt, day.pt);
  else { cancelAnimationFrame(counting); value.textContent = rankName(rank); }
  target.textContent = ladder ? t('ofPoints', plain(rank.goal)) : t('topRank');

  $('rate').replaceChildren(`R ${plain(day.rate)}`, ...(stats.rateNet ? [' ', el('span', tone(stats.rateNet), signed(stats.rateNet))] : []));
  $('progress').hidden = !ladder;
  $('progress').firstElementChild.style.width = ladder ? `${(day.pt / rank.goal) * 100}%` : '0';
  renderToGo(day, rank);
}

function renderToGo(day, rank) {
  const promoted = Date.now() < promotedUntil;
  $('standing').classList.toggle('promoted', promoted);
  $('to-go').textContent = promoted ? t('promoted', rankName(rank))
    : rank.goal === null ? '' : t('toGo', plain(rank.goal - day.pt), rankName(RANKS[day.rank + 1]));
  if (promoted) setTimeout(() => state && renderToGo(replay(state), RANKS[replay(state).rank]), promotedUntil - Date.now() + 50);
}

function renderStakes(day, rank) {
  $('stakes').querySelector('h2').textContent = t('thisGame', lobbyName(state.lobby), lengthName(state.length));
  $('stakes').querySelector('ol').replaceChildren(...Array.from({ length: Number(state.mode) }, (_, i) => {
    const delta = pointsFor(day.rank, state, i + 1);
    const result = applyPoints(day.rank, day.pt, delta);
    return el('li', tone(delta), t('place', i + 1), el('b', '', rank.goal === null ? '–' : signed(delta)),
      result.change ? el('em', '', `${result.change === 'up' ? '▲' : '▼'} ${rankName(RANKS[result.rank])}`) : null);
  }));
}

function renderToday(stats) {
  $('games').textContent = t('games', stats.total);
  $('average').textContent = stats.average === null ? '–' : stats.average.toFixed(2);
  $('net').textContent = stats.total ? signed(stats.net) : '–';
  $('net').className = tone(stats.net);
  const most = Math.max(1, ...stats.counts);
  $('places').replaceChildren(...stats.counts.map((count, i) => {
    const bar = el('i', count ? '' : 'none');
    bar.style.width = `${(count / most) * 100}%`;
    return el('li', '', el('span', '', t('place', i + 1)), bar, el('span', '', String(count)),
      el('span', '', stats.total ? `${Math.round((count / stats.total) * 100)}%` : ''));
  }));
  const lastPlace = t('place', Number(state.mode));
  $('streak').textContent = stats.firsts >= 2 ? t('wins', stats.firsts)
    : stats.noLast >= 3 ? t('noLast', stats.noLast, lastPlace)
      : stats.best !== null ? t('best', plain(stats.best)) : '';
}

// Fills the height left between the other panels, so it is drawn last.
function renderChart(stats) {
  const box = $('chart');
  box.replaceChildren();
  const W = 371, H = box.clientHeight, left = 20, right = 8, pad = 8;
  if (!stats.total || state.stage.cam || H < 40) return;
  const low = Math.min(...stats.line), high = Math.max(...stats.line);
  const span = high - low || 1;
  const x = (i) => left + (i / (stats.line.length - 1)) * (W - left - right);
  const y = (v) => pad + ((high - v) / span) * (H - pad * 2);
  const ns = (tag, attrs, content) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (content) node.textContent = content;
    return node;
  };
  const points = stats.line.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const svg = ns('svg', { width: W, height: H, role: 'img', 'aria-label': t('chartLabel', stats.total, signed(stats.net)) });
  svg.append(
    ns('line', { x1: left, x2: W - right, y1: y(0), y2: y(0), stroke: 'var(--rule)', 'stroke-width': 2 }),
    ns('text', { x: 0, y: y(0) + 5 }, '0'),
    ns('polyline', { points, fill: 'none', stroke: 'var(--back)', 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }),
    ns('circle', { cx: W - right, cy: y(stats.net), r: 6, fill: 'var(--back)', stroke: 'var(--cloth)', 'stroke-width': 2 }));
  box.append(svg);
}

function renderHand(day, drew) {
  const room = state.stage.cam ? 7 : 14;
  const shown = day.games.slice(-room);
  $('hand').replaceChildren(...Array.from({ length: room }, (_, i) => {
    const g = shown[i];
    if (!g) return el('div', 'slot', tile('', '', 'empty'), el('div', 'worth'));
    const mark = { up: '▲', down: '▼' }[g.change] ?? '';
    return el('div', `slot ${drew && i === shown.length - 1 ? 'drawn' : ''}`,
      tile(NUMERALS[g.event.place], '萬'),
      el('div', `worth ${tone(g.delta)}`, mark + signed(g.delta)));
  }));
  $('hand-title').textContent = day.games.length > room ? t('lastGames', room, day.games.length) : t('results');
}

// Nine gates (九蓮宝燈). The countdown turns this hand over tile by tile.
const NINE_GATES = [1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9, 5];
const COVERS = ['starting', 'break', 'ending'];
let shownScene = 'live';

function renderScene(day, stats, rank) {
  const scene = COVERS.includes(pinned) || pinned === 'live' ? pinned : state.stage.scene;
  const root = $('scene');
  root.classList.toggle('on', scene !== 'live');
  if (scene === 'live') { shownScene = scene; return; } // keep the old content while it fades out
  root.className = `on ${scene}`;
  shownScene = scene;

  const top = el('div', 'top', tile(...rank.tile), el('div', '',
    state.stage.name ? el('p', 'player', state.stage.name) : null,
    el('p', '', t('sceneRank', rank, plain(day.pt), rank.goal === null ? null : plain(rank.goal))),
    el('p', '', `R ${plain(day.rate)}`)));
  const parts = [top, el('h1', '', t(scene)), el('p', 'sub', state.stage.message || state.stage.goal)];

  if (scene === 'ending' && stats.total) {
    const from = RANKS[day.start.rank];
    const figure = (value, label, className = '') => el('div', '', el('b', className, value), el('span', '', label));
    parts.push(el('div', 'sums',
      figure(String(stats.total), t('sumGames', stats.total)),
      figure(String(stats.counts[0]), t('sumWins', stats.counts[0])),
      figure(stats.average.toFixed(2), t('averagePlace')),
      figure(signed(stats.net), t('pointsToday'), tone(stats.net)),
      from.name !== rank.name ? figure(`${rankName(from)} → ${rankName(rank)}`, t('sumRank')) : null,
      stats.best !== null ? figure(plain(stats.best), t('sumBest')) : null));
  }

  const playedHand = scene !== 'starting' && stats.total > 0;
  const wall = el('div', `wall ${playedHand && stats.total > 14 ? 'many' : ''}`);
  wall.append(...(playedHand
    ? day.games.slice(-48).map((g) => tile(NUMERALS[g.event.place], '萬'))
    : NINE_GATES.map((n) => tile(NUMERALS[n], '萬', scene === 'starting' ? 'down' : ''))));
  parts.push(el('div', 'clock'), wall);
  root.replaceChildren(...parts);
  tick(true);
}

function tick(fresh = false) {
  if (!state || shownScene === 'live' || shownScene === 'ending') return;
  const { countdownTo, countdownFrom } = state.stage;
  const left = countdownTo ? Math.max(0, countdownTo - Date.now()) : null;
  const clock = document.querySelector('#scene .clock');
  const seconds = left === null ? 0 : Math.ceil(left / 1000);
  clock.textContent = left ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : '';

  if (shownScene !== 'starting') return;
  const total = countdownTo && countdownFrom ? countdownTo - countdownFrom : 0;
  const open = left === null ? 14 : total > 0 ? Math.floor((1 - left / total) * 14) : 14;
  document.querySelectorAll('#scene .wall .tile').forEach((t, i) => {
    const down = i >= open;
    if (t.classList.contains('down') && !down) {
      t.classList.remove('down');
      if (fresh !== true) t.classList.add('turn');
    }
  });
}
setInterval(tick, 250);

// Keeps showing the last state if the server stops, and catches up when it is back.
follow((snapshot) => { if (snapshot) render(snapshot.state); });
