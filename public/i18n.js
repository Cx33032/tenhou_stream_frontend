// All wording for the stage and the control panel. To add a language, add a block here and its key to LANGS in rules.js.
import { LENGTHS, LOBBIES, RANKS, plain } from './rules.js';

const TEXT = {
  en: {
    // Stage
    gameHole: 'Tenhou goes here', camHole: 'Webcam goes here',
    holeAt: (w, h, x, y) => `${w} × ${h} at X ${x}, Y ${y}`,
    today: 'Today', averagePlace: 'Average place', pointsToday: 'Points today', chart: 'Points over the day',
    chartEmpty: 'Starts with the first result',
    chartLabel: (n, net) => `Points over ${n} games, now ${net}`,
    rankLine: (rank, mode) => `${rank.en}, ${mode}`,
    ofPoints: (goal) => `of ${goal} pt`, topRank: 'Top of the ladder',
    toGo: (pt, rank) => `${pt} pt to ${rank}`, promoted: (rank) => `昇段 Promoted to ${rank}`,
    thisGame: (lobby, length) => `This game: ${lobby} ${length}`,
    games: (n) => (n === 1 ? '1 game' : `${n} games`),
    wins: (n) => `${n} wins in a row`, noLast: (n, last) => `${n} games without a ${last}`, best: (s) => `Best score ${s}`,
    firstRate: '1st place', topTwoRate: 'Top two', notLastRate: (m) => (m === '3' ? 'Avoided 3rd' : 'Avoided 4th'),
    results: 'Results so far', lastGames: (shown, total) => `Last ${shown} of ${total} games`,
    starting: 'Starting soon', break: 'Back in a moment', ending: 'Thanks for watching',
    sceneRank: (rank, pt, goal) => `${rank.name} ${rank.en}${goal ? `, ${pt} of ${goal} pt` : ''}`,
    sumGames: (n) => (n === 1 ? 'Game' : 'Games'), sumWins: (n) => (n === 1 ? 'Win' : 'Wins'), sumRank: 'Rank', sumBest: 'Best score',
    place: (n) => ['', '1st', '2nd', '3rd', '4th'][n], mode: (m) => `${m}-player`,
    // Control panel
    title: 'Stage control', undo: 'Undo', undoWhat: (what) => `Undo ${what}`, undoNone: 'Nothing to undo',
    sceneGroup: 'Scene on stream', playersGroup: 'Players', lengthGroup: 'Game length', lobbyGroup: 'Lobby', themeGroup: 'Table colour', languageGroup: 'Language',
    tabStarting: 'Starting', tabLive: 'Live', tabBreak: 'Break', tabEnding: 'Ending',
    addResult: 'Add a result', finalScore: 'Final score', newRate: 'New R', optional: 'Optional',
    todaysGames: 'Today’s games', noGames: 'No games yet. Click a tile above when a game ends.',
    gamesHint: (avg, net) => `Average place ${avg}, ${net} pt. Leave Points empty to use Tenhou’s table.`,
    colPlace: 'Place', colLength: 'Length', colLobby: 'Lobby', colPoints: 'Points', colScore: 'Score', colRate: 'R after',
    then: (time, now) => `${time}, then ${now}`, wasPromoted: ', promoted', wasDemoted: ', demoted',
    setTo: (now, rate) => `Set to ${now}, R ${rate}`, del: 'Delete', gameNo: (n) => `game ${n}`, correction: 'this correction',
    standing: 'Current rank and points', rank: 'Rank', points: 'Points', save: 'Save',
    standingLater: 'Updated for you after every game. Change it here only if it differs from Tenhou.',
    standingFirst: (mode) => `Enter what Tenhou shows for your ${mode} account before the first game.`,
    preview: 'Preview', onStage: 'On the stage', language: 'Language', playerName: 'Player name', goal: 'Goal for today', message: 'Message to viewers',
    minutes: 'Countdown, minutes', countStart: 'Start countdown', clear: 'Clear', countHint: 'Shown on the Starting and Break scenes.',
    webcam: 'Webcam space (replaces the percentages)', felt: 'Green', indigo: 'Indigo', wine: 'Wine',
    newDay: 'New day', startDay: 'Start a new day',
    oldDay: (date) => `These results are from ${date}. `,
    dayHint: 'Clears the results and keeps your rank, points and R. Past days are saved in data/history.',
    address: 'OBS address', copy: 'Copy', copied: 'Copied', pressCopy: 'Press Ctrl+C', addressHint: 'Browser source, width 1920, height 1080.',
    notRunning: 'Not saved: the server is not running. Start start.bat and try again.',
    notSaved: (why) => `Not saved: ${why}. Try again.`, keptChanging: 'the stage kept changing',
    offline: 'Not connected. Start start.bat; this page reconnects by itself.',
    needNumber: 'Enter a number', needRate: 'Enter your R', needMinutes: 'Enter 1 to 600 minutes',
    needPoints: (rank, max) => `${rank} runs from 0 to ${max} points`,
    didEdit: (what) => `${what.toLowerCase()} edit`, didDelete: (what) => `deleting ${what}`, didPlace: (place) => `${place} place`,
    didNewDay: 'start of a new day', scene: 'Scene', countdown: 'Countdown', standingShort: 'Rank and points',
  },
  zh: {
    gameHole: '天凤画面放这里', camHole: '摄像头放这里',
    holeAt: (w, h, x, y) => `${w} × ${h}，位置 X ${x}，Y ${y}`,
    today: '今日', averagePlace: '平均顺位', pointsToday: '今日 pt', chart: '今日 pt 走势',
    chartEmpty: '打完第一场后开始显示',
    chartLabel: (n, net) => `${n} 场的 pt 走势，目前 ${net}`,
    rankLine: (rank, mode) => `${mode}${rankName(rank)}`,
    ofPoints: (goal) => `/ ${goal} pt`, topRank: '最高段位',
    toGo: (pt, rank) => `距${rank}还差 ${pt} pt`, promoted: (rank) => `恭喜晋升${rank}`,
    thisGame: (lobby, length) => `本场：${lobby} ${length}`,
    games: (n) => `${n} 场`,
    wins: (n) => `连续 ${n} 场一位`, noLast: (n, last) => `连续 ${n} 场没有${last}`, best: (s) => `最高得点 ${s}`,
    firstRate: '一位率', topTwoRate: '连对率', notLastRate: (m) => (m === '3' ? '避三率' : '避四率'),
    results: '今日战绩', lastGames: (shown, total) => `最近 ${shown} 场，共 ${total} 场`,
    starting: '即将开始', break: '马上回来', ending: '感谢观看',
    sceneRank: (rank, pt, goal) => `${rankName(rank)}${goal ? `  ${pt} / ${goal} pt` : ''}`,
    sumGames: () => '场数', sumWins: () => '一位', sumRank: '段位', sumBest: '最高得点',
    place: (n) => ['', '一位', '二位', '三位', '四位'][n], mode: (m) => (m === '3' ? '三麻' : '四麻'),
    title: '直播控制台', undo: '撤销', undoWhat: (what) => `撤销：${what}`, undoNone: '没有可撤销的操作',
    sceneGroup: '直播场景', playersGroup: '人数', lengthGroup: '场次长度', lobbyGroup: '桌别', themeGroup: '桌布颜色', languageGroup: '语言',
    tabStarting: '开场', tabLive: '对局', tabBreak: '休息', tabEnding: '结束',
    addResult: '记录结果', finalScore: '最终得点', newRate: '新的 R 值', optional: '可不填',
    todaysGames: '今日对局', noGames: '还没有对局。打完一场后点上面的牌。',
    gamesHint: (avg, net) => `平均顺位 ${avg}，${net} pt。pt 留空则按天凤规则计算。`,
    colPlace: '顺位', colLength: '长度', colLobby: '桌别', colPoints: 'pt', colScore: '得点', colRate: '赛后 R',
    then: (time, now) => `${time}，之后 ${now}`, wasPromoted: '，升段', wasDemoted: '，降段',
    setTo: (now, rate) => `手动设为 ${now}，R ${rate}`, del: '删除', gameNo: (n) => `第 ${n} 场`, correction: '这次修正',
    standing: '当前段位和 pt', rank: '段位', points: 'pt', save: '保存',
    standingLater: '每场结束后自动更新。只有和天凤显示不一致时才需要在这里修改。',
    standingFirst: (mode) => `开打前，请填写天凤上显示的${mode}段位、pt 和 R 值。`,
    preview: '预览', onStage: '画面内容', language: '语言', playerName: '玩家名', goal: '今日目标', message: '给观众的话',
    minutes: '倒计时（分钟）', countStart: '开始倒计时', clear: '清除', countHint: '显示在“开场”和“休息”场景。',
    webcam: '摄像头位置（替换百分比统计）', felt: '绿色', indigo: '靛蓝', wine: '酒红',
    newDay: '新的一天', startDay: '开始新的一天',
    oldDay: (date) => `这些是 ${date} 的战绩。`,
    dayHint: '清空战绩，保留段位、pt 和 R 值。以往的战绩保存在 data/history。',
    address: 'OBS 地址', copy: '复制', copied: '已复制', pressCopy: '请按 Ctrl+C', addressHint: '浏览器源，宽 1920，高 1080。',
    notRunning: '未保存：服务器没有运行。请启动 start.bat 后重试。',
    notSaved: (why) => `未保存：${why}。请重试。`, keptChanging: '画面正被其他窗口修改',
    offline: '未连接。请启动 start.bat，本页会自动重连。',
    needNumber: '请输入数字', needRate: '请输入 R 值', needMinutes: '请输入 1 到 600 分钟',
    needPoints: (rank, max) => `${rank}的 pt 范围是 0 到 ${max}`,
    didEdit: (what) => `修改${what}`, didDelete: (what) => `删除${what}`, didPlace: (place) => `记录${place}`,
    didNewDay: '开始新的一天', scene: '场景', countdown: '倒计时', standingShort: '段位和 pt',
  },
};

let lang = 'zh';
export function setLanguage(next) {
  lang = TEXT[next] ? next : 'zh';
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  for (const node of document.querySelectorAll('[data-t]')) node.textContent = t(node.dataset.t);
  for (const node of document.querySelectorAll('[data-t-label]')) node.setAttribute('aria-label', t(node.dataset.tLabel));
  for (const node of document.querySelectorAll('[data-t-hint]')) node.placeholder = t(node.dataset.tHint);
}

export function t(key, ...args) {
  const value = TEXT[lang][key];
  return typeof value === 'function' ? value(...args) : value;
}

// Tenhou's own names use Japanese characters; Chinese text shows the simplified forms (tiles keep the originals).
const SIMPLE = { 級: '级', 鳳: '凤', 東: '东', 風: '风' };
const local = (s) => (lang === 'zh' ? s.replace(/[級鳳東風]/g, (c) => SIMPLE[c]) : s);
export const rankName = (rank) => local(rank.name);
export const lobbyName = (key) => local(LOBBIES[key].name);
export const lengthName = (key) => local(LENGTHS[key].name);
// "四段 1,480 pt" reads the same in both languages.
export const standingText = ({ rank, pt }) => (RANKS[rank].goal === null ? rankName(RANKS[rank]) : `${rankName(RANKS[rank])} ${plain(pt)} pt`);
