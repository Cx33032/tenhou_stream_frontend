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
  renderRates(stats);
  renderChart(stats);
  renderHand(day, drew);
  $('goal').textContent = state.stage.goal;
  $('message').textContent = state.stage.message;
  $('notes').classList.toggle('bare', !state.stage.goal && !state.stage.message);
  renderScene(day, stats, rank);

  last = { mode, games: day.games.length, newest: newest?.event.id, rank: day.rank, pt: day.pt };
  stage.hidden = false;
}

// Where the sources sit in OBS. Tenhou draws its table in the middle of the window with black at
// both sides, so the capture is shifted left and the opening follows the table's own outline.
const GAME = { x: -140, y: 24, w: 1440, h: 810 };
const CAM = { x: 1550, y: 639, w: 346, h: 195 };
// Left edge of the table inside the capture, bottom to top; the right edge mirrors it around x = 730.
const TABLE = (() => {
  const at = (x, y) => `${GAME.x + x} ${GAME.y + y}`;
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
    return el('li', '', el('span', '', t('place', i + 1)), bar, el('span', '', String(count)));
  }));
  const lastPlace = t('place', Number(state.mode));
  $('streak').textContent = stats.firsts >= 2 ? t('wins', stats.firsts)
    : stats.noLast >= 3 ? t('noLast', stats.noLast, lastPlace)
      : state.stage.cam && stats.best !== null ? t('best', plain(stats.best)) : '';
}

function renderRates({ total, counts, best }) {
  const percent = (n) => (total ? `${Math.round((n / total) * 100)}%` : '–');
  const [first, topTwo, notLast, score] = $('rates').children;
  first.firstElementChild.textContent = percent(counts[0]);
  topTwo.firstElementChild.textContent = percent(counts[0] + counts[1]);
  notLast.firstElementChild.textContent = percent(total - counts.at(-1));
  notLast.lastElementChild.textContent = t('notLastRate', state.mode);
  score.firstElementChild.textContent = best === null ? '–' : plain(best);
}

function renderChart(stats) {
  const box = $('chart').lastElementChild;
  if (!stats.total) { box.replaceChildren(el('p', '', t('chartEmpty'))); return; }
  const W = 346, H = 282, left = 58, right = 76, pad = 14;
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
  const svg = ns('svg', { width: W, height: H, role: 'img', 'aria-label': t('chartLabel', stats.total, signed(stats.net)) });
  // Zero is always labelled; the high and low only when there is room beside it.
  const ticks = [0, high, low].filter((v, i, all) => all.indexOf(v) === i && (v === 0 || Math.abs(y(v) - y(0)) > 24));
  for (const v of ticks) {
    svg.append(ns('line', { x1: left, x2: W - right, y1: y(v), y2: y(v), stroke: 'var(--rule)', 'stroke-width': v === 0 ? 2 : 1 }));
    svg.append(ns('text', { x: left - 10, y: y(v) + 6, 'text-anchor': 'end' }, signed(v)));
  }
  const points = stats.line.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  svg.append(ns('polyline', { points, fill: 'none', stroke: 'var(--back)', 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
  svg.append(ns('circle', { cx: W - right, cy: y(stats.net), r: 6, fill: 'var(--back)', stroke: 'var(--cloth)', 'stroke-width': 2 }));
  svg.append(ns('text', { x: W - right + 14, y: y(stats.net) + 8, class: 'end' }, signed(stats.net)));
  box.replaceChildren(svg);
}

function renderHand(day, drew) {
  const shown = day.games.slice(-14);
  const slots = Array.from({ length: 14 }, (_, i) => {
    const g = shown[i];
    if (!g) return el('div', 'slot', el('div', 'mark'), tile('', '', 'empty'), el('div', 'worth'));
    return el('div', `slot ${drew && i === shown.length - 1 ? 'drawn' : ''}`,
      el('div', 'mark', g.change ? `${g.change === 'up' ? '▲' : '▼'} ${rankName(RANKS[g.after.rank])}` : ''),
      tile(NUMERALS[g.event.place], '萬'),
      el('div', `worth ${tone(g.delta)}`, signed(g.delta)));
  });
  $('hand').replaceChildren(...slots);
  $('hand-title').textContent = day.games.length > 14 ? t('lastGames', 14, day.games.length) : t('results');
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
