import { LENGTHS, LOBBIES, RANKS, applyPoints, dayStats, plain, pointsFor, replay, signed, today } from './rules.js';
import { lengthName, lobbyName, rankName, setLanguage, standingText, t } from './i18n.js';
import { follow } from './live.js';
import { tile } from './tile.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined));
  return node;
};
const NUMERALS = ['', '一', '二', '三', '四'];

let rev = null;
let state = null;

// ---------- talking to the server ----------

function receive(snapshot) {
  if (rev !== null && snapshot.rev < rev && snapshot.rev > rev - 1000) return; // an older message arriving late
  ({ rev, state } = snapshot);
  setLanguage(state.stage.lang);
  $('undo').disabled = !snapshot.undo;
  $('undo').title = snapshot.undo ? t('undoWhat', snapshot.undo) : t('undoNone');
  render();
}

function status(message) {
  $('status').textContent = message;
  $('status').hidden = !message;
}

let queue = Promise.resolve();
function send(path, build) {
  queue = queue.then(async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rev, ...build() }), signal: AbortSignal.timeout(8000) });
      const reply = await res.json();
      if (res.ok || res.status === 409) receive(reply);
      if (res.ok) return status('');
      if (res.status !== 409) throw new Error(reply.error);
    }
    throw new Error(t('keptChanging'));
  }).catch((error) => {
    status(error instanceof TypeError || error.name === 'TimeoutError' ? t('notRunning') : t('notSaved', error.message));
    if (state) render();
  });
  return queue;
}

// Each change is re-applied to the newest state, so nothing from another panel is lost.
const change = (label, edit) => send('/api/state', () => {
  const next = structuredClone(state);
  edit(next);
  return { state: next, label };
});

let online = true;
follow((snapshot) => {
  if (!online) status('');
  online = true;
  if (snapshot && snapshot.rev !== rev) receive(snapshot);
}, () => { online = false; status(t('offline')); });

// ---------- small helpers ----------

// Accepts "45,200", "−30", full-width digits. Returns null for empty, undefined for not a number.
function readNumber(input) {
  const raw = input.value.normalize('NFKC').replace(/[\s,]/g, '').replace(/[−–ー]/g, '-');
  if (raw === '') return null;
  return /^[+-]?\d+(\.\d+)?$/.test(raw) ? Math.round(Number(raw)) : undefined;
}
function mark(input, ok, message = t('needNumber')) {
  input.setCustomValidity(ok ? '' : message);
  if (!ok) input.reportValidity();
  return ok;
}
document.addEventListener('input', (e) => e.target.setCustomValidity?.(''));

function segmented(id, options, value, onPick) {
  const root = $(id);
  if (!root.children.length) {
    for (const [key] of options) {
      const b = el('button', { type: 'button' });
      b.dataset.value = key;
      b.onclick = () => onPick(key);
      root.append(b);
    }
  }
  options.forEach(([key, label, english], i) => {
    root.children[i].textContent = label;
    root.children[i].title = state.stage.lang === 'en' ? english ?? '' : '';
    root.children[i].setAttribute('aria-pressed', String(key === value));
  });
}

const fill = (input, value) => { if (document.activeElement !== input) input.value = value; };

// ---------- drawing ----------

function render() {
  const day = replay(state);
  const { stage, mode } = state;
  document.documentElement.dataset.theme = stage.theme;

  segmented('scene', [['starting', t('tabStarting')], ['live', t('tabLive')], ['break', t('tabBreak')], ['ending', t('tabEnding')]], stage.scene,
    (v) => change(t('didEdit', t('scene')), (s) => { s.stage.scene = v; }));
  segmented('mode', ['4', '3'].map((k) => [k, t('mode', k)]), mode, (v) => change(t('didEdit', t('playersGroup')), (s) => { s.mode = v; }));
  segmented('length', Object.entries(LENGTHS).map(([k, v]) => [k, lengthName(k), v.en]), state.length, (v) => change(t('didEdit', t('lengthGroup')), (s) => { s.length = v; }));
  segmented('lobby', Object.entries(LOBBIES).map(([k, v]) => [k, lobbyName(k), v.en]), state.lobby, (v) => change(t('didEdit', t('lobbyGroup')), (s) => { s.lobby = v; }));
  segmented('theme', ['felt', 'indigo', 'wine'].map((k) => [k, t(k)]), stage.theme, (v) => change(t('didEdit', t('themeGroup')), (s) => { s.stage.theme = v; }));
  segmented('lang', [['zh', '中文'], ['en', 'English']], stage.lang, (v) => change(t('didEdit', t('language')), (s) => { s.stage.lang = v; }));

  renderPlaces(day);
  renderGames(day);
  renderStanding(day);

  for (const key of ['name', 'goal', 'message']) fill($(key), stage[key]);
  $('cam').checked = stage.cam;
  $('count-stop').disabled = !stage.countdownTo;

  const count = state.events.filter((e) => e.type === 'game').length;
  const old = state.date !== today() && count > 0;
  $('day-hint').textContent = (old ? t('oldDay', state.date) : '') + t('dayHint');
}

function renderPlaces(day) {
  $('places').replaceChildren(...Array.from({ length: Number(state.mode) }, (_, i) => {
    const place = i + 1;
    const delta = pointsFor(day.rank, state, place);
    const { change: moved, rank } = applyPoints(day.rank, day.pt, delta);
    const note = moved ? `${signed(delta)} ${moved === 'up' ? '▲' : '▼'} ${rankName(RANKS[rank])}` : `${signed(delta)} pt`;
    const button = el('button', { type: 'button', className: delta < 0 ? 'minus' : '', onclick: () => addGame(place) },
      tile(NUMERALS[place], '萬'),
      el('span', {}, el('b', { textContent: t('place', place) }), el('small', { textContent: note })));
    button.dataset.place = place;
    return button;
  }));
}

function addGame(place) {
  const score = readNumber($('new-score'));
  const rate = readNumber($('new-rate'));
  if (!mark($('new-score'), score !== undefined) || !mark($('new-rate'), rate !== undefined)) return;
  const id = crypto.randomUUID();
  const at = Date.now();
  $('new-score').value = '';
  $('new-rate').value = '';
  change(t('didPlace', t('place', place)), (s) => {
    s.events.push({ id, type: 'game', at, mode: s.mode, lobby: s.lobby, length: s.length, place, score, rate, delta: null });
  }).then(() => document.querySelector(`#places [data-place='${place}']`)?.focus({ preventScroll: true }));
}

function editEvent(id, label, edit) {
  return change(label, (s) => {
    const event = s.events.find((e) => e.id === id);
    if (event) edit(event);
  });
}

function renderGames(day) {
  const root = $('games');
  const focused = root.contains(document.activeElement) ? document.activeElement : null;
  const keep = focused && { key: focused.dataset.key, value: focused.value, typing: focused.tagName === 'INPUT' && focused.value !== focused.defaultValue };

  const picker = (g, field, label, options) => {
    const node = el('select', { ariaLabel: label }, ...options.map(([v, t]) => el('option', { value: v, textContent: t })));
    node.value = String(g.event[field]);
    node.dataset.key = `${g.event.id}-${field}`;
    node.onchange = () => editEvent(g.event.id, t('didEdit', label), (e) => { e[field] = node.value; });
    return node;
  };
  const number = (g, field, label, shown, placeholder) => {
    const node = el('input', { ariaLabel: label, inputMode: 'numeric', autocomplete: 'off', defaultValue: shown, placeholder, className: `c-${field}` });
    node.dataset.key = `${g.event.id}-${field}`;
    node.onchange = () => {
      const value = readNumber(node);
      if (mark(node, value !== undefined)) editEvent(g.event.id, t('didEdit', label), (e) => { e[field] = value; });
    };
    node.onkeydown = (e) => { if (e.key === 'Enter') node.blur(); };
    return node;
  };
  const remove = (id, label) => {
    const b = el('button', { type: 'button', className: 'del', textContent: '×', ariaLabel: `${t('del')} ${label}`, title: t('del') });
    b.onclick = () => change(t('didDelete', label), (s) => { s.events = s.events.filter((e) => e.id !== id); });
    return b;
  };

  let n = 0;
  const rows = day.log.map((g) => {
    const now = standingText(g.after);
    if (g.event.type === 'set') {
      return el('div', { className: 'game' }, el('span', { className: 'n' }),
        el('span', { className: 'fix', textContent: t('setTo', now, plain(g.after.rate)) }), remove(g.event.id, t('correction')));
    }
    n++;
    const delta = number(g, 'delta', t('colPoints'), g.event.delta === null ? '' : signed(g.event.delta), signed(g.auto));
    if (g.event.delta !== null) delta.classList.add('manual');
    const places = Array.from({ length: Number(g.event.mode) }, (_, i) => [String(i + 1), t('place', i + 1)]);
    const time = new Date(g.event.at).toLocaleTimeString(state.stage.lang === 'zh' ? 'zh-CN' : [], { hour: '2-digit', minute: '2-digit' });
    const moved = g.change === 'up' ? t('wasPromoted') : g.change === 'down' ? t('wasDemoted') : '';
    return el('div', { className: 'game' },
      el('span', { className: 'n', textContent: n }),
      picker(g, 'place', t('colPlace'), places),
      picker(g, 'length', t('colLength'), Object.keys(LENGTHS).map((k) => [k, lengthName(k)])),
      picker(g, 'lobby', t('colLobby'), Object.keys(LOBBIES).map((k) => [k, lobbyName(k)])),
      delta,
      number(g, 'score', t('colScore'), g.event.score === null ? '' : plain(g.event.score), t('colScore')),
      number(g, 'rate', t('colRate'), g.event.rate === null ? '' : String(g.event.rate), 'R'),
      remove(g.event.id, t('gameNo', n)),
      el('span', { className: 'after', textContent: t('then', time, now) + moved }));
  }).reverse();

  const s = dayStats(day, state.mode);
  $('games-hint').textContent = s.total
    ? t('gamesHint', s.average.toFixed(2), signed(s.net))
    : t('noGames');
  const head = el('div', { className: 'game head' }, el('span'), ...['colPlace', 'colLength', 'colLobby', 'colPoints', 'colScore', 'colRate'].map((key) => el('span', { textContent: t(key) })));
  root.replaceChildren(...(s.total ? [head] : []), ...rows);

  if (keep) {
    const again = [...root.querySelectorAll('[data-key]')].find((node) => node.dataset.key === keep.key);
    if (again) {
      if (keep.typing) again.value = keep.value;
      again.focus({ preventScroll: true });
    }
  }
}

let standingTouched = false;
function renderStanding(day) {
  const rank = $('set-rank');
  if (!rank.children.length) rank.append(...RANKS.map((r, i) => el('option', { value: i })));
  RANKS.forEach((r, i) => { rank.children[i].textContent = state.stage.lang === 'zh' ? rankName(r) : `${r.name} ${r.en}`; });
  if (!standingTouched) {
    rank.value = day.rank;
    $('set-pt').value = day.pt;
    $('set-rate').value = day.rate;
  }
  $('standing-hint').textContent = day.log.length
    ? t('standingLater')
    : t('standingFirst', t('mode', state.mode));
}

// ---------- input ----------

$('standing').addEventListener('input', () => { standingTouched = true; });
$('set-rank').addEventListener('change', () => { $('set-pt').value = RANKS[$('set-rank').value].start; });
$('standing').addEventListener('submit', (e) => {
  e.preventDefault();
  const rank = Number($('set-rank').value);
  const pt = readNumber($('set-pt'));
  const rate = readNumber($('set-rate'));
  const { goal } = RANKS[rank];
  const okPt = goal === null || (Number.isInteger(pt) && pt >= 0 && pt < goal);
  if (!mark($('set-pt'), okPt, t('needPoints', rankName(RANKS[rank]), goal - 1))) return;
  if (!mark($('set-rate'), Number.isInteger(rate) && rate >= 0, t('needRate'))) return;
  const id = crypto.randomUUID();
  const at = Date.now();
  standingTouched = false;
  document.activeElement.blur();
  change(t('didEdit', t('standingShort')), (s) => {
    const standing = { rank, pt: pt ?? 0, rate };
    // Before the first game this is simply where the day starts.
    if (s.events.some((ev) => ev.mode === s.mode)) s.events.push({ id, type: 'set', at, mode: s.mode, ...standing });
    else s.start[s.mode] = standing;
  });
});

for (const [key, label] of [['name', 'playerName'], ['goal', 'goal'], ['message', 'message']]) {
  $(key).onchange = () => { const value = $(key).value.trim(); change(t('didEdit', t(label)), (s) => { s.stage[key] = value; }); };
  $(key).onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) $(key).blur(); };
}
$('cam').onchange = () => { const on = $('cam').checked; change(t('didEdit', t('webcam')), (s) => { s.stage.cam = on; }); };

$('count-start').onclick = () => {
  const minutes = readNumber($('minutes'));
  if (!mark($('minutes'), minutes > 0 && minutes <= 600, t('needMinutes'))) return;
  const from = Date.now();
  change(t('didEdit', t('countdown')), (s) => { s.stage.countdownFrom = from; s.stage.countdownTo = from + minutes * 60_000; });
};
$('count-stop').onclick = () => change(t('didEdit', t('countdown')), (s) => { s.stage.countdownFrom = null; s.stage.countdownTo = null; });

$('undo').onclick = () => { standingTouched = false; send('/api/undo', () => ({})); };
$('new-day').onclick = () => { standingTouched = false; send('/api/new-day', () => ({ label: t('didNewDay') })); };

$('url').textContent = `${location.origin}/stage`;
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('url').textContent);
    $('copy').textContent = t('copied');
  } catch {
    getSelection().selectAllChildren($('url'));
    $('copy').textContent = t('pressCopy');
  }
  setTimeout(() => { $('copy').textContent = t('copy'); }, 2000);
};

if (matchMedia('(min-width: 1000px)').matches) document.querySelector('#preview iframe').src = '/stage?clean';
