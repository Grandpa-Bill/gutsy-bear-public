// The Chocolate Bear's face as a shaded drawing, for the desktop, which can show one.
// The terminal cannot, and keeps the face in bear.tsx.
const ball = (fill: string, cx: number, cy: number, rx: number, ry = rx, turn = 0) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${fill})"` +
  `${turn === 0 ? '' : ` transform="rotate(${turn} ${cx} ${cy})"`}/>`

// Lit from the upper left, which is what makes each part look round.
const shade = (id: string, light: string, mid: string, dark: string) =>
  `<radialGradient id="${id}" cx="0.35" cy="0.3" r="0.75">` +
  `<stop offset="0" stop-color="${light}"/><stop offset="0.5" stop-color="${mid}"/>` +
  `<stop offset="1" stop-color="${dark}"/></radialGradient>`

// A blink every 7 seconds.
const blink = (size: number) =>
  `<animate attributeName="ry" values="${size};${size};1;${size}" keyTimes="0;0.96;0.98;1" dur="7s" repeatCount="indefinite"/>`

const eye = (x: number) =>
  `<ellipse cx="${x}" cy="66" rx="10" ry="11" fill="url(#white)">${blink(11)}</ellipse>` +
  `<ellipse cx="${x}" cy="67" rx="6" ry="7" fill="#120608">${blink(7)}</ellipse>` +
  `<circle cx="${x - 2}" cy="64" r="2" fill="#fff"/>`

export const FIGURE = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="30 2 140 122">',
  '<defs>',
  shade('choc', '#9a5a30', '#4a200e', '#1c0a04'),
  shade('deep', '#5a2c14', '#2a1208', '#100502'),
  shade('yellow', '#fff0a0', '#f2c230', '#b07c10'),
  shade('white', '#ffffff', '#f3e6c2', '#c4b48a'),
  '</defs>',
  ball('choc', 56, 28, 24),
  ball('choc', 144, 28, 24),
  ball('deep', 57, 30, 13),
  ball('deep', 143, 30, 13),
  ball('choc', 100, 70, 58, 52),
  eye(80),
  eye(120),
  ball('yellow', 100, 94, 28, 22),
  ball('deep', 100, 85, 10, 7),
  '<path d="M90 100 Q100 110 110 100" fill="none" stroke="#120608" stroke-width="3.5" stroke-linecap="round"/>',
  '</svg>',
].join('')
