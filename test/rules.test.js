import test from 'node:test';
import assert from 'node:assert/strict';
import { RANKS, applyPoints, cleanState, dayStats, newDay, pointsFor, replay } from '../public/rules.js';

const at = (name) => RANKS.findIndex((r) => r.name === name);
const game = (place, extra = {}) => ({ id: String(Math.random()), type: 'game', mode: '4', lobby: 'tokujou', length: 'nan', place, ...extra });
const day = (rank, pt, events, extra = {}) => cleanState({ start: { 4: { rank: at(rank), pt, rate: 1900 } }, events, ...extra });

test('points match the Tenhou manual', () => {
  const nan = { mode: '4', length: 'nan', lobby: 'tokujou' };
  assert.deepEqual([1, 2, 3, 4].map((p) => pointsFor(at('四段'), nan, p)), [75, 30, 0, -90]);
  assert.deepEqual([1, 2, 3, 4].map((p) => pointsFor(at('七段'), { mode: '4', length: 'ton', lobby: 'houou' }, p)), [60, 30, 0, -90]);
  assert.deepEqual([1, 2, 3].map((p) => pointsFor(at('十段'), { mode: '3', length: 'nan', lobby: 'houou' }, p)), [135, 0, -180]);
  assert.equal(pointsFor(at('三級'), nan, 4), 0);
});

test('promotion discards surplus, demotion lands on the starting points', () => {
  assert.deepEqual(applyPoints(at('四段'), 1590, 75), { rank: at('五段'), pt: 1000, change: 'up' });
  assert.deepEqual(applyPoints(at('四段'), 90, -90), { rank: at('四段'), pt: 0, change: null });
  assert.deepEqual(applyPoints(at('四段'), 50, -90), { rank: at('三段'), pt: 600, change: 'down' });
  assert.deepEqual(applyPoints(at('初段'), 0, -45), { rank: at('一級'), pt: 0, change: 'down' });
  assert.deepEqual(applyPoints(at('一級'), 10, -30), { rank: at('一級'), pt: 0, change: null });
  assert.equal(applyPoints(at('十段'), 3990, 90).rank, at('天鳳位'));
});

test('editing an earlier game changes everything after it', () => {
  const state = day('四段', 1500, [game(4), game(1), game(2)]);
  assert.equal(replay(state).pt, 1515);
  state.events[0].place = 1;
  const edited = replay(state);
  assert.equal(RANKS[edited.rank].name, '五段');
  assert.equal(edited.pt, 1030);
});

test('corrections override the running total but not the day net', () => {
  const state = day('四段', 800, [game(1), { type: 'set', mode: '4', rank: at('四段'), pt: 1000, rate: 1950 }, game(2)]);
  const d = replay(state);
  assert.equal(d.pt, 1030);
  assert.equal(d.rate, 1950);
  assert.equal(dayStats(d, '4').net, 105);
});

test('stats, manual points and streaks', () => {
  const d = replay(day('四段', 800, [game(4), game(1, { score: 41200 }), game(1, { delta: 10, rate: 1912 })]));
  const s = dayStats(d, '4');
  assert.deepEqual(s.counts, [2, 0, 0, 1]);
  assert.deepEqual(s.line, [0, -90, -15, -5]);
  assert.deepEqual([s.average, s.firsts, s.noLast, s.best, s.rateNet], [2, 2, 2, 41200, 12]);
});

test('3-player and 4-player standings are separate, and a new day carries both over', () => {
  const next = newDay(day('四段', 800, [game(1), game(3, { mode: '3' })]));
  assert.equal(next.start[4].pt, 875);
  assert.equal(next.start[3].rank, 0);
  assert.equal(next.events.length, 0);
});

test('bad input is cleaned', () => {
  const s = cleanState({ mode: 'x', start: { 4: { rank: 99, pt: 5 } }, events: [{ place: 9, mode: '3', delta: '' }], stage: { name: 5 } });
  assert.equal(s.mode, '4');
  assert.equal(RANKS[s.start[4].rank].name, '天鳳位');
  assert.equal(s.events[0].place, 3);
  assert.equal(s.events[0].delta, null);
  assert.equal(s.stage.name, '');
});

test('both languages have the same texts', async () => {
  const source = await import('node:fs/promises').then((fs) => fs.readFile(new URL('../public/i18n.js', import.meta.url), 'utf8'));
  const [en, zh] = source.split('\n  zh: {').map((part) => new Set([...part.matchAll(/(?:^ {4}|, )([a-zA-Z]+): (?=['(])/gm)].map((m) => m[1])));
  assert.ok(en.size > 80);
  assert.deepEqual([...en].filter((k) => !zh.has(k)), []);
  assert.deepEqual([...zh].filter((k) => !en.has(k)), []);
});
