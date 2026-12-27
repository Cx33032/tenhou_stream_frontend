// Mahjong tiles: brush-painted characters on an off-white face with a jade body.
import { NUMERAL_ART, WAN } from './tile-art.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}, ...children) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
};

// Rank characters (段, 級, 新...) are not in the tile set, so they are written in a brush typeface.
function character(char, row) {
  const art = char === '萬' ? WAN : NUMERAL_ART[char];
  if (!art) return [svg('text', { x: 150, y: row === 'top' ? 130 : 356, class: row }, char)];
  return art.map(([transform, paths]) => svg('g', { transform, class: row }, ...paths.map((d) => svg('path', { d }))));
}

function draw(ink, top, bottom) {
  ink.replaceChildren(...(top ? character(top, 'top') : []), ...(bottom ? character(bottom, 'bottom') : []));
}

// A tile with one character above another. "down" shows its back; "empty" is just an outline.
export function tile(top = '', bottom = '', className = '') {
  const ink = svg('g', { class: 'ink', transform: 'translate(3.4 7.2) scale(.16)' });
  draw(ink, top, bottom);
  return svg('svg', { viewBox: '0 0 55 85', class: `tile ${className}`, 'aria-hidden': 'true' },
    svg('rect', { x: 1, y: 1, width: 53, height: 83, rx: 4.5, class: 'outline' }),
    svg('rect', { y: 6, width: 55, height: 79, rx: 4.5, class: 'body' }),
    svg('g', { class: 'front' },
      svg('rect', { width: 55, height: 79, rx: 4.5, class: 'lip' }),
      svg('rect', { width: 55, height: 76, rx: 4.5, class: 'face' }),
      ink),
    svg('g', { class: 'back' },
      svg('rect', { width: 55, height: 79, rx: 4.5, class: 'back-face' })));
}

export function relabel(node, top, bottom) {
  const key = top + bottom;
  if (node.dataset.label === key) return;
  node.dataset.label = key;
  draw(node.querySelector('.ink'), top, bottom);
}
