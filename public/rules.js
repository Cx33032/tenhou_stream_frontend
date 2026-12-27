// Tenhou rank rules and the maths behind the stage. Shared by server, stage and control panel.
// Point tables: https://tenhou.net/man/ (段級位制). If Tenhou changes them, edit GAINS / RANKS here.

const rank = (top, bottom, en, start, goal, lastTon, drops = false) => ({
  tile: [top, bottom], name: top + bottom, en, start, goal, lastTon, drops,
});

export const RANKS = [
  rank('新', '人', 'Newcomer', 0, 20, 0),
  rank('九', '級', '9-kyu', 0, 20, 0),
  rank('八', '級', '8-kyu', 0, 20, 0),
  rank('七', '級', '7-kyu', 0, 20, 0),
  rank('六', '級', '6-kyu', 0, 40, 0),
  rank('五', '級', '5-kyu', 0, 60, 0),
  rank('四', '級', '4-kyu', 0, 80, 0),
  rank('三', '級', '3-kyu', 0, 100, 0),
  rank('二', '級', '2-kyu', 0, 100, 10),
  rank('一', '級', '1-kyu', 0, 100, 20),
  rank('初', '段', '1-dan', 200, 400, 30, true),
  rank('二', '段', '2-dan', 400, 800, 40, true),
  rank('三', '段', '3-dan', 600, 1200, 50, true),
  rank('四', '段', '4-dan', 800, 1600, 60, true),
  rank('五', '段', '5-dan', 1000, 2000, 70, true),
  rank('六', '段', '6-dan', 1200, 2400, 80, true),
  rank('七', '段', '7-dan', 1400, 2800, 90, true),
  rank('八', '段', '8-dan', 1600, 3200, 100, true),
  rank('九', '段', '9-dan', 1800, 3600, 110, true),
  rank('十', '段', '10-dan', 2000, 4000, 120, true),
  { ...rank('天', '鳳', 'Tenhou-i', 0, null, 0), name: '天鳳位' },
];

export const LOBBIES = {
  ippan: { name: '一般', en: 'General' },
  joukyuu: { name: '上級', en: 'Upper' },
  tokujou: { name: '特上', en: 'Expert' },
  houou: { name: '鳳凰', en: 'Phoenix' },
};
export const LENGTHS = {
  ton: { name: '東風', en: 'East only' },
  nan: { name: '東南', en: 'East-South' },
};
export const SCENES = ['starting', 'live', 'break', 'ending'];
export const LANGS = ['zh', 'en'];
export const THEMES = ['felt', 'indigo', 'wine'];

// Points for every place except last. Last place depends on rank instead.
const GAINS = {
  4: {
    ton: { ippan: [20, 10, 0], joukyuu: [40, 10, 0], tokujou: [50, 20, 0], houou: [60, 30, 0] },
    nan: { ippan: [30, 15, 0], joukyuu: [60, 15, 0], tokujou: [75, 30, 0], houou: [90, 45, 0] },
  },
  3: {
    ton: { ippan: [30, 0], joukyuu: [50, 0], tokujou: [70, 0], houou: [90, 0] },
    nan: { ippan: [45, 0], joukyuu: [75, 0], tokujou: [105, 0], houou: [135, 0] },
  },
};

export function pointsFor(rankIndex, { mode, length, lobby }, place) {
  const r = RANKS[rankIndex];
  if (r.goal === null) return 0;
  if (place < Number(mode)) return GAINS[mode][length][lobby][place - 1];
  const loss = length === 'nan' ? r.lastTon * 1.5 : r.lastTon;
  return loss ? -loss : 0;
}

export function applyPoints(rankIndex, pt, delta) {
  const r = RANKS[rankIndex];
  if (r.goal === null) return { rank: rankIndex, pt: 0, change: null };
  const next = pt + delta;
  if (next >= r.goal) return { rank: rankIndex + 1, pt: RANKS[rankIndex + 1].start, change: 'up' };
  if (next < 0 && r.drops) return { rank: rankIndex - 1, pt: RANKS[rankIndex - 1].start, change: 'down' };
  return { rank: rankIndex, pt: Math.max(0, next), change: null };
}

// Walk the day's events from the starting rank. Editing any earlier game re-derives everything after it.
export function replay(state, mode = state.mode) {
  let now = { ...state.start[mode] };
  const log = [];
  for (const event of state.events) {
    if (event.mode !== mode) continue;
    const before = now;
    if (event.type === 'set') {
      now = { rank: event.rank, pt: event.pt, rate: event.rate };
      log.push({ event, before, after: now, delta: 0, change: null });
      continue;
    }
    const auto = pointsFor(before.rank, event, event.place);
    const delta = event.delta ?? auto;
    const { rank, pt, change } = applyPoints(before.rank, before.pt, delta);
    now = { rank, pt, rate: event.rate ?? before.rate };
    log.push({ event, before, after: now, delta, auto, change });
  }
  return { ...now, start: state.start[mode], log, games: log.filter((e) => e.event.type === 'game') };
}

export function dayStats(day, mode) {
  const players = Number(mode);
  const { games } = day;
  const counts = Array(players).fill(0);
  let net = 0;
  let placeSum = 0;
  let best = null;
  let rateNet = 0;
  let rated = false;
  const line = [0];
  for (const g of games) {
    counts[g.event.place - 1]++;
    placeSum += g.event.place;
    net += g.delta;
    line.push(net);
    if (g.event.score !== null) best = best === null ? g.event.score : Math.max(best, g.event.score);
    if (g.event.rate !== null) { rated = true; rateNet += g.after.rate - g.before.rate; }
  }
  const streak = (test) => {
    let n = 0;
    while (n < games.length && test(games[games.length - 1 - n].event.place)) n++;
    return n;
  };
  return {
    total: games.length, counts, net, line, best,
    average: games.length ? placeSum / games.length : null,
    rateNet: rated ? rateNet : null,
    firsts: streak((p) => p === 1),
    noLast: streak((p) => p !== players),
  };
}

const num = (v, min, max, fallback) => {
  if (v === null || v === undefined || v === '') return fallback;
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const oneOf = (v, list, fallback) => (list.includes(String(v)) ? String(v) : fallback);
const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

function cleanStanding(s = {}) {
  const r = num(s?.rank, 0, RANKS.length - 1, 0);
  const goal = RANKS[r].goal;
  return { rank: r, pt: goal === null ? 0 : num(s?.pt, 0, goal - 1, RANKS[r].start), rate: num(s?.rate, 0, 9999, 1500) };
}

// Everything that reaches disk or the stage goes through here, so bad input can't break the overlay.
export function cleanState(s = {}) {
  s = s && typeof s === 'object' ? s : {};
  const stage = s.stage ?? {};
  return {
    date: /^\d{4}-\d{2}-\d{2}$/.test(s.date) ? s.date : today(),
    mode: oneOf(s.mode, ['4', '3'], '4'),
    lobby: oneOf(s.lobby, Object.keys(LOBBIES), 'ippan'),
    length: oneOf(s.length, Object.keys(LENGTHS), 'nan'),
    start: { 4: cleanStanding(s.start?.[4]), 3: cleanStanding(s.start?.[3]) },
    events: (Array.isArray(s.events) ? s.events : []).slice(0, 500).map((e) => {
      const mode = oneOf(e.mode, ['4', '3'], '4');
      const base = { id: text(String(e.id ?? ''), 40), type: e.type === 'set' ? 'set' : 'game', at: num(e.at, 0, 1e14, 0), mode };
      if (base.type === 'set') return { ...base, ...cleanStanding(e) };
      return {
        ...base,
        lobby: oneOf(e.lobby, Object.keys(LOBBIES), 'ippan'),
        length: oneOf(e.length, Object.keys(LENGTHS), 'nan'),
        place: num(e.place, 1, Number(mode), 1),
        delta: num(e.delta, -9999, 9999, null),
        score: num(e.score, -999999, 999999, null),
        rate: num(e.rate, 0, 9999, null),
      };
    }),
    stage: {
      scene: oneOf(stage.scene, SCENES, 'live'),
      name: text(stage.name, 24),
      goal: text(stage.goal, 70),
      message: text(stage.message, 90),
      countdownTo: num(stage.countdownTo, 0, 1e14, null),
      countdownFrom: num(stage.countdownFrom, 0, 1e14, null),
      cam: Boolean(stage.cam),
      theme: oneOf(stage.theme, THEMES, 'felt'),
      lang: oneOf(stage.lang, LANGS, 'zh'),
    },
  };
}

export function newDay(state) {
  const carry = (mode) => { const { rank, pt, rate } = replay(state, mode); return { rank, pt, rate }; };
  return { ...state, date: today(), start: { 4: carry('4'), 3: carry('3') }, events: [] };
}

export function today(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const signed = (n) => (n > 0 ? `+${n.toLocaleString('en-US')}` : n < 0 ? `–${Math.abs(n).toLocaleString('en-US')}` : '0');
export const plain = (n) => n.toLocaleString('en-US');
