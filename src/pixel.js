// 像素风图标与展示小工具。
//
// 图标全部由 16×16 网格上的矩形拼成（shape-rendering: crispEdges），
// 用 currentColor 做主体、固定主题色做点缀，避免混用 Emoji 与现代线性图标。
// 这里只负责「画」，不碰任何业务数据。

const SVG_NS = 'http://www.w3.org/2000/svg';

const GOLD = '#F2CE76';
const GREEN = '#85C67D';
const RED = '#D85B58';
const CREAM = '#E8E6D9';
const DARK = '#101820';
const BLUE = '#6FA8C7';
const SILVER = '#C9D2D8';
const BRONZE = '#C98A5B';

// 每个图标是一组 [tag, attrs, fillKey]；fillKey 省略时使用 currentColor。
const ICONS = {
  ball: [
    ['rect', { x: 5, y: 1, width: 6, height: 2 }, 'cream'],
    ['rect', { x: 3, y: 3, width: 10, height: 2 }, 'cream'],
    ['rect', { x: 2, y: 5, width: 12, height: 6 }, 'cream'],
    ['rect', { x: 3, y: 11, width: 10, height: 2 }, 'cream'],
    ['rect', { x: 5, y: 13, width: 6, height: 2 }, 'cream'],
    ['rect', { x: 6, y: 6, width: 4, height: 4 }, 'dark'],
    ['rect', { x: 7, y: 5, width: 2, height: 1 }, 'dark'],
    ['rect', { x: 7, y: 10, width: 2, height: 1 }, 'dark'],
    ['rect', { x: 5, y: 7, width: 1, height: 2 }, 'dark'],
    ['rect', { x: 10, y: 7, width: 1, height: 2 }, 'dark'],
  ],
  boot: [
    ['rect', { x: 3, y: 2, width: 4, height: 6 }, 'cream'],
    ['rect', { x: 7, y: 6, width: 3, height: 3 }, 'cream'],
    ['rect', { x: 3, y: 8, width: 10, height: 3 }, 'cream'],
    ['rect', { x: 10, y: 8, width: 3, height: 2 }, 'cream'],
    ['rect', { x: 3, y: 11, width: 1, height: 2 }, 'dark'],
    ['rect', { x: 6, y: 11, width: 1, height: 2 }, 'dark'],
    ['rect', { x: 9, y: 11, width: 1, height: 2 }, 'dark'],
    ['rect', { x: 12, y: 11, width: 1, height: 2 }, 'dark'],
    ['rect', { x: 3, y: 3, width: 3, height: 1 }, 'gold'],
  ],
  trophy: [
    ['rect', { x: 1, y: 2, width: 2, height: 4 }, 'gold'],
    ['rect', { x: 13, y: 2, width: 2, height: 4 }, 'gold'],
    ['rect', { x: 3, y: 1, width: 10, height: 7 }, 'gold'],
    ['rect', { x: 4, y: 3, width: 8, height: 4 }, 'dark'],
    ['rect', { x: 4, y: 3, width: 8, height: 1 }, 'gold'],
    ['rect', { x: 7, y: 8, width: 2, height: 3 }, 'gold'],
    ['rect', { x: 5, y: 11, width: 6, height: 2 }, 'gold'],
    ['rect', { x: 3, y: 13, width: 10, height: 2 }, 'gold'],
    ['rect', { x: 6, y: 3, width: 1, height: 3 }, 'cream'],
  ],
  medal: [
    ['rect', { x: 7, y: 0, width: 1, height: 4 }, 'gold'],
    ['rect', { x: 8, y: 0, width: 1, height: 4 }, 'gold'],
    ['rect', { x: 6, y: 3, width: 1, height: 2 }, 'red'],
    ['rect', { x: 9, y: 3, width: 1, height: 2 }, 'red'],
    ['rect', { x: 5, y: 6, width: 6, height: 2 }, 'gold'],
    ['rect', { x: 3, y: 8, width: 10, height: 6 }, 'gold'],
    ['rect', { x: 5, y: 14, width: 6, height: 1 }, 'gold'],
    ['rect', { x: 6, y: 9, width: 4, height: 4 }, 'cream'],
    ['rect', { x: 7, y: 10, width: 2, height: 1 }, 'gold'],
    ['rect', { x: 7, y: 11, width: 2, height: 2 }, 'gold'],
  ],
  newspaper: [
    ['rect', { x: 1, y: 2, width: 14, height: 12 }, 'cream'],
    ['rect', { x: 2, y: 3, width: 7, height: 2 }, 'dark'],
    ['rect', { x: 10, y: 3, width: 4, height: 2 }, 'gold'],
    ['rect', { x: 2, y: 6, width: 4, height: 6 }, 'blue'],
    ['rect', { x: 7, y: 6, width: 6, height: 1 }, 'dark'],
    ['rect', { x: 7, y: 8, width: 6, height: 1 }, 'dark'],
    ['rect', { x: 7, y: 10, width: 4, height: 1 }, 'dark'],
    ['rect', { x: 2, y: 13, width: 12, height: 1 }, 'dark'],
  ],
  calendar: [
    ['rect', { x: 2, y: 2, width: 12, height: 12 }, 'cream'],
    ['rect', { x: 2, y: 2, width: 12, height: 3 }, 'green'],
    ['rect', { x: 4, y: 0, width: 2, height: 3 }, 'gold'],
    ['rect', { x: 10, y: 0, width: 2, height: 3 }, 'gold'],
    ['rect', { x: 4, y: 6, width: 2, height: 2 }, 'dark'],
    ['rect', { x: 7, y: 6, width: 2, height: 2 }, 'dark'],
    ['rect', { x: 10, y: 6, width: 2, height: 2 }, 'gold'],
    ['rect', { x: 4, y: 9, width: 2, height: 2 }, 'dark'],
    ['rect', { x: 7, y: 9, width: 2, height: 2 }, 'dark'],
    ['rect', { x: 10, y: 9, width: 2, height: 2 }, 'dark'],
    ['rect', { x: 4, y: 12, width: 2, height: 1 }, 'dark'],
  ],
  chart: [
    ['rect', { x: 2, y: 2, width: 12, height: 1 }, 'cream'],
    ['rect', { x: 2, y: 13, width: 12, height: 1 }, 'cream'],
    ['rect', { x: 3, y: 8, width: 2, height: 5 }, 'cream'],
    ['rect', { x: 7, y: 5, width: 2, height: 8 }, 'gold'],
    ['rect', { x: 11, y: 10, width: 2, height: 3 }, 'green'],
  ],
  star: [
    ['rect', { x: 7, y: 1, width: 2, height: 3 }, 'gold'],
    ['rect', { x: 6, y: 3, width: 1, height: 3 }, 'gold'],
    ['rect', { x: 9, y: 3, width: 1, height: 3 }, 'gold'],
    ['rect', { x: 2, y: 5, width: 4, height: 2 }, 'gold'],
    ['rect', { x: 10, y: 5, width: 4, height: 2 }, 'gold'],
    ['rect', { x: 3, y: 7, width: 3, height: 1 }, 'gold'],
    ['rect', { x: 10, y: 7, width: 3, height: 1 }, 'gold'],
    ['rect', { x: 4, y: 8, width: 2, height: 3 }, 'gold'],
    ['rect', { x: 9, y: 8, width: 3, height: 2 }, 'gold'],
    ['rect', { x: 5, y: 10, width: 2, height: 2 }, 'gold'],
    ['rect', { x: 8, y: 10, width: 2, height: 2 }, 'gold'],
    ['rect', { x: 4, y: 12, width: 3, height: 1 }, 'gold'],
    ['rect', { x: 9, y: 12, width: 3, height: 1 }, 'gold'],
    ['rect', { x: 6, y: 12, width: 1, height: 1 }, 'gold'],
  ],
  whistle: [
    ['rect', { x: 2, y: 6, width: 8, height: 4 }, 'cream'],
    ['rect', { x: 10, y: 5, width: 4, height: 2 }, 'cream'],
    ['rect', { x: 12, y: 4, width: 2, height: 1 }, 'cream'],
    ['rect', { x: 13, y: 7, width: 2, height: 2 }, 'cream'],
    ['rect', { x: 3, y: 7, width: 2, height: 2 }, 'gold'],
    ['rect', { x: 8, y: 8, width: 1, height: 1 }, 'dark'],
    ['rect', { x: 4, y: 11, width: 4, height: 2 }, 'cyan'],
  ],
  shield: [
    ['rect', { x: 4, y: 1, width: 8, height: 2 }, 'green'],
    ['rect', { x: 2, y: 3, width: 12, height: 6 }, 'green'],
    ['rect', { x: 3, y: 9, width: 10, height: 3 }, 'green'],
    ['rect', { x: 5, y: 12, width: 6, height: 2 }, 'green'],
    ['rect', { x: 7, y: 13, width: 2, height: 2 }, 'green'],
    ['rect', { x: 7, y: 4, width: 2, height: 6 }, 'gold'],
    ['rect', { x: 4, y: 6, width: 8, height: 2 }, 'gold'],
  ],
  save: [
    ['rect', { x: 3, y: 1, width: 10, height: 12 }, 'cream'],
    ['rect', { x: 4, y: 2, width: 6, height: 4 }, 'dark'],
    ['rect', { x: 4, y: 9, width: 8, height: 3 }, 'gold'],
    ['rect', { x: 2, y: 12, width: 12, height: 2 }, 'cream'],
    ['rect', { x: 1, y: 2, width: 1, height: 10 }, 'dark'],
  ],
  export: [
    ['rect', { x: 7, y: 1, width: 2, height: 8 }, 'gold'],
    ['rect', { x: 5, y: 2, width: 2, height: 2 }, 'gold'],
    ['rect', { x: 9, y: 2, width: 2, height: 2 }, 'gold'],
    ['rect', { x: 3, y: 9, width: 10, height: 1 }, 'cream'],
    ['rect', { x: 2, y: 10, width: 2, height: 3 }, 'cream'],
    ['rect', { x: 12, y: 10, width: 2, height: 3 }, 'cream'],
    ['rect', { x: 4, y: 13, width: 8, height: 1 }, 'cream'],
  ],
  import: [
    ['rect', { x: 7, y: 7, width: 2, height: 8 }, 'gold'],
    ['rect', { x: 5, y: 12, width: 2, height: 2 }, 'gold'],
    ['rect', { x: 9, y: 12, width: 2, height: 2 }, 'gold'],
    ['rect', { x: 3, y: 1, width: 10, height: 1 }, 'cream'],
    ['rect', { x: 2, y: 2, width: 2, height: 3 }, 'cream'],
    ['rect', { x: 12, y: 2, width: 2, height: 3 }, 'cream'],
    ['rect', { x: 4, y: 5, width: 8, height: 1 }, 'cream'],
  ],
  reset: [
    ['rect', { x: 3, y: 5, width: 10, height: 7 }, 'cream'],
    ['rect', { x: 5, y: 3, width: 7, height: 2 }, 'cream'],
    ['rect', { x: 11, y: 4, width: 2, height: 2 }, 'cream'],
    ['rect', { x: 12, y: 6, width: 2, height: 3 }, 'cream'],
    ['rect', { x: 2, y: 6, width: 2, height: 2 }, 'red'],
    ['rect', { x: 1, y: 8, width: 2, height: 2 }, 'red'],
    ['rect', { x: 3, y: 9, width: 2, height: 2 }, 'red'],
    ['rect', { x: 7, y: 6, width: 2, height: 4 }, 'dark'],
  ],
  play: [
    ['rect', { x: 4, y: 2, width: 2, height: 12 }, 'gold'],
    ['rect', { x: 6, y: 4, width: 2, height: 8 }, 'gold'],
    ['rect', { x: 8, y: 6, width: 2, height: 4 }, 'gold'],
    ['rect', { x: 10, y: 7, width: 2, height: 2 }, 'gold'],
  ],
  menu: [
    ['rect', { x: 2, y: 3, width: 12, height: 2 }, 'cream'],
    ['rect', { x: 2, y: 7, width: 12, height: 2 }, 'cream'],
    ['rect', { x: 2, y: 11, width: 12, height: 2 }, 'cream'],
    ['rect', { x: 2, y: 3, width: 2, height: 2 }, 'gold'],
  ],
  close: [
    ['rect', { x: 3, y: 3, width: 2, height: 2 }, 'cream'],
    ['rect', { x: 5, y: 5, width: 2, height: 2 }, 'cream'],
    ['rect', { x: 11, y: 3, width: 2, height: 2 }, 'cream'],
    ['rect', { x: 9, y: 5, width: 2, height: 2 }, 'cream'],
    ['rect', { x: 7, y: 7, width: 2, height: 2 }, 'cream'],
    ['rect', { x: 5, y: 9, width: 2, height: 2 }, 'cream'],
    ['rect', { x: 9, y: 9, width: 2, height: 2 }, 'cream'],
    ['rect', { x: 3, y: 11, width: 2, height: 2 }, 'cream'],
    ['rect', { x: 11, y: 11, width: 2, height: 2 }, 'cream'],
  ],
  plus: [
    ['rect', { x: 7, y: 2, width: 2, height: 12 }, 'gold'],
    ['rect', { x: 2, y: 7, width: 12, height: 2 }, 'gold'],
  ],
  back: [
    ['rect', { x: 2, y: 7, width: 12, height: 2 }, 'cream'],
    ['rect', { x: 3, y: 5, width: 3, height: 2 }, 'cream'],
    ['rect', { x: 3, y: 9, width: 3, height: 2 }, 'cream'],
    ['rect', { x: 5, y: 3, width: 2, height: 2 }, 'cream'],
    ['rect', { x: 5, y: 11, width: 2, height: 2 }, 'cream'],
  ],
  next: [
    ['rect', { x: 2, y: 7, width: 12, height: 2 }, 'cream'],
    ['rect', { x: 10, y: 5, width: 3, height: 2 }, 'cream'],
    ['rect', { x: 10, y: 9, width: 3, height: 2 }, 'cream'],
    ['rect', { x: 9, y: 3, width: 2, height: 2 }, 'cream'],
    ['rect', { x: 9, y: 11, width: 2, height: 2 }, 'cream'],
  ],
  crown: [
    ['rect', { x: 2, y: 4, width: 2, height: 5 }, 'gold'],
    ['rect', { x: 12, y: 4, width: 2, height: 5 }, 'gold'],
    ['rect', { x: 4, y: 6, width: 8, height: 3 }, 'gold'],
    ['rect', { x: 3, y: 3, width: 2, height: 1 }, 'gold'],
    ['rect', { x: 11, y: 3, width: 2, height: 1 }, 'gold'],
    ['rect', { x: 7, y: 2, width: 2, height: 3 }, 'gold'],
    ['rect', { x: 4, y: 9, width: 9, height: 2 }, 'gold'],
    ['rect', { x: 3, y: 11, width: 10, height: 2 }, 'cream'],
    ['rect', { x: 7, y: 7, width: 2, height: 1 }, 'red'],
  ],
  jersey: [
    ['rect', { x: 5, y: 1, width: 6, height: 2 }, 'cream'],
    ['rect', { x: 2, y: 2, width: 3, height: 4 }, 'cream'],
    ['rect', { x: 11, y: 2, width: 3, height: 4 }, 'cream'],
    ['rect', { x: 4, y: 4, width: 8, height: 9 }, 'cream'],
    ['rect', { x: 6, y: 6, width: 4, height: 4 }, 'green'],
    ['rect', { x: 7, y: 1, width: 2, height: 2 }, 'gold'],
  ],
  coin: [
    ['rect', { x: 4, y: 2, width: 8, height: 2 }, 'gold'],
    ['rect', { x: 2, y: 4, width: 12, height: 8 }, 'gold'],
    ['rect', { x: 4, y: 12, width: 8, height: 2 }, 'gold'],
    ['rect', { x: 6, y: 5, width: 4, height: 1 }, 'dark'],
    ['rect', { x: 6, y: 6, width: 1, height: 4 }, 'dark'],
    ['rect', { x: 9, y: 6, width: 1, height: 4 }, 'dark'],
    ['rect', { x: 6, y: 10, width: 4, height: 1 }, 'dark'],
    ['rect', { x: 7, y: 3, width: 2, height: 1 }, 'cream'],
  ],
  dice: [
    ['rect', { x: 2, y: 2, width: 12, height: 12 }, 'cream'],
    ['rect', { x: 4, y: 4, width: 2, height: 2 }, 'dark'],
    ['rect', { x: 10, y: 4, width: 2, height: 2 }, 'dark'],
    ['rect', { x: 7, y: 7, width: 2, height: 2 }, 'gold'],
    ['rect', { x: 4, y: 10, width: 2, height: 2 }, 'dark'],
    ['rect', { x: 10, y: 10, width: 2, height: 2 }, 'dark'],
  ],
  book: [
    ['rect', { x: 2, y: 2, width: 5, height: 11 }, 'green'],
    ['rect', { x: 7, y: 2, width: 2, height: 11 }, 'gold'],
    ['rect', { x: 9, y: 2, width: 5, height: 11 }, 'red'],
    ['rect', { x: 3, y: 4, width: 3, height: 1 }, 'cream'],
    ['rect', { x: 10, y: 4, width: 3, height: 1 }, 'cream'],
    ['rect', { x: 3, y: 6, width: 3, height: 1 }, 'cream'],
    ['rect', { x: 10, y: 6, width: 3, height: 1 }, 'cream'],
    ['rect', { x: 2, y: 13, width: 12, height: 1 }, 'cream'],
  ],
  manager: [
    ['rect', { x: 6, y: 1, width: 4, height: 4 }, 'cream'],
    ['rect', { x: 5, y: 3, width: 1, height: 2 }, 'dark'],
    ['rect', { x: 10, y: 3, width: 1, height: 2 }, 'dark'],
    ['rect', { x: 4, y: 6, width: 8, height: 2 }, 'gold'],
    ['rect', { x: 2, y: 8, width: 12, height: 6 }, 'green'],
    ['rect', { x: 7, y: 9, width: 2, height: 3 }, 'cream'],
    ['rect', { x: 1, y: 10, width: 2, height: 4 }, 'green'],
    ['rect', { x: 13, y: 10, width: 2, height: 4 }, 'green'],
  ],
  flag: [
    ['rect', { x: 3, y: 1, width: 2, height: 13 }, 'cream'],
    ['rect', { x: 5, y: 2, width: 8, height: 2 }, 'gold'],
    ['rect', { x: 5, y: 4, width: 6, height: 1 }, 'gold'],
    ['rect', { x: 5, y: 5, width: 4, height: 1 }, 'gold'],
    ['rect', { x: 2, y: 13, width: 4, height: 1 }, 'cream'],
  ],
  card: [
    ['rect', { x: 4, y: 1, width: 8, height: 12 }, 'cream'],
    ['rect', { x: 5, y: 2, width: 6, height: 10 }, 'red'],
    ['rect', { x: 3, y: 13, width: 10, height: 1 }, 'dark'],
  ],
  net: [
    ['rect', { x: 2, y: 2, width: 12, height: 1 }, 'cream'],
    ['rect', { x: 2, y: 2, width: 1, height: 11 }, 'cream'],
    ['rect', { x: 13, y: 2, width: 1, height: 11 }, 'cream'],
    ['rect', { x: 2, y: 12, width: 12, height: 1 }, 'cream'],
    ['rect', { x: 5, y: 3, width: 1, height: 9 }, 'cyan'],
    ['rect', { x: 8, y: 3, width: 1, height: 9 }, 'cyan'],
    ['rect', { x: 11, y: 3, width: 1, height: 9 }, 'cyan'],
    ['rect', { x: 3, y: 5, width: 10, height: 1 }, 'cyan'],
    ['rect', { x: 3, y: 8, width: 10, height: 1 }, 'cyan'],
  ],
  sparkle: [
    ['rect', { x: 7, y: 1, width: 2, height: 5 }, 'gold'],
    ['rect', { x: 7, y: 10, width: 2, height: 5 }, 'gold'],
    ['rect', { x: 1, y: 7, width: 5, height: 2 }, 'gold'],
    ['rect', { x: 10, y: 7, width: 5, height: 2 }, 'gold'],
    ['rect', { x: 4, y: 4, width: 2, height: 2 }, 'cream'],
    ['rect', { x: 10, y: 4, width: 2, height: 2 }, 'cream'],
    ['rect', { x: 4, y: 10, width: 2, height: 2 }, 'cream'],
    ['rect', { x: 10, y: 10, width: 2, height: 2 }, 'cream'],
  ],
  lock: [
    ['rect', { x: 5, y: 6, width: 6, height: 2 }, 'cream'],
    ['rect', { x: 4, y: 7, width: 8, height: 6 }, 'gold'],
    ['rect', { x: 7, y: 9, width: 2, height: 2 }, 'dark'],
    ['rect', { x: 6, y: 3, width: 4, height: 3 }, 'cream'],
    ['rect', { x: 5, y: 2, width: 6, height: 2 }, 'cream'],
  ],
  check: [
    ['rect', { x: 3, y: 8, width: 2, height: 2 }, 'green'],
    ['rect', { x: 5, y: 10, width: 2, height: 2 }, 'green'],
    ['rect', { x: 7, y: 8, width: 2, height: 2 }, 'green'],
    ['rect', { x: 9, y: 6, width: 2, height: 2 }, 'green'],
    ['rect', { x: 11, y: 4, width: 2, height: 2 }, 'green'],
  ],
  warning: [
    ['rect', { x: 7, y: 1, width: 2, height: 3 }, 'red'],
    ['rect', { x: 5, y: 4, width: 6, height: 2 }, 'red'],
    ['rect', { x: 3, y: 6, width: 10, height: 2 }, 'red'],
    ['rect', { x: 2, y: 8, width: 12, height: 5 }, 'red'],
    ['rect', { x: 4, y: 13, width: 8, height: 1 }, 'red'],
    ['rect', { x: 11, y: 9, width: 1, height: 2 }, 'cream'],
    ['rect', { x: 11, y: 12, width: 1, height: 1 }, 'cream'],
  ],
  info: [
    ['rect', { x: 4, y: 1, width: 8, height: 2 }, 'blue'],
    ['rect', { x: 2, y: 3, width: 12, height: 10 }, 'blue'],
    ['rect', { x: 4, y: 13, width: 8, height: 2 }, 'blue'],
    ['rect', { x: 11, y: 5, width: 1, height: 2 }, 'cream'],
    ['rect', { x: 11, y: 8, width: 1, height: 4 }, 'cream'],
    ['rect', { x: 4, y: 5, width: 3, height: 1 }, 'cream'],
  ],
  edit: [
    ['rect', { x: 10, y: 1, width: 3, height: 3 }, 'gold'],
    ['rect', { x: 11, y: 2, width: 2, height: 2 }, 'dark'],
    ['rect', { x: 2, y: 9, width: 9, height: 2 }, 'cream'],
    ['rect', { x: 3, y: 11, width: 8, height: 2 }, 'cream'],
    ['rect', { x: 2, y: 13, width: 2, height: 1 }, 'red'],
  ],
  clock: [
    ['rect', { x: 5, y: 1, width: 6, height: 2 }, 'cream'],
    ['rect', { x: 3, y: 3, width: 10, height: 2 }, 'cream'],
    ['rect', { x: 2, y: 5, width: 12, height: 6 }, 'cream'],
    ['rect', { x: 3, y: 11, width: 10, height: 2 }, 'cream'],
    ['rect', { x: 5, y: 13, width: 6, height: 2 }, 'cream'],
    ['rect', { x: 7, y: 5, width: 2, height: 4 }, 'dark'],
    ['rect', { x: 8, y: 8, width: 4, height: 2 }, 'dark'],
  ],
  swap: [
    ['rect', { x: 2, y: 4, width: 10, height: 2 }, 'cream'],
    ['rect', { x: 10, y: 2, width: 3, height: 2 }, 'cream'],
    ['rect', { x: 10, y: 6, width: 3, height: 2 }, 'cream'],
    ['rect', { x: 4, y: 10, width: 10, height: 2 }, 'gold'],
    ['rect', { x: 3, y: 8, width: 3, height: 2 }, 'gold'],
    ['rect', { x: 3, y: 12, width: 3, height: 2 }, 'gold'],
  ],
  arrowUp: [
    ['rect', { x: 7, y: 3, width: 2, height: 11 }, 'green'],
    ['rect', { x: 5, y: 4, width: 2, height: 2 }, 'green'],
    ['rect', { x: 9, y: 4, width: 2, height: 2 }, 'green'],
    ['rect', { x: 3, y: 6, width: 2, height: 2 }, 'green'],
    ['rect', { x: 11, y: 6, width: 2, height: 2 }, 'green'],
  ],
  arrowDown: [
    ['rect', { x: 7, y: 2, width: 2, height: 11 }, 'red'],
    ['rect', { x: 5, y: 10, width: 2, height: 2 }, 'red'],
    ['rect', { x: 9, y: 10, width: 2, height: 2 }, 'red'],
    ['rect', { x: 3, y: 8, width: 2, height: 2 }, 'red'],
    ['rect', { x: 11, y: 8, width: 2, height: 2 }, 'red'],
  ],
};

const FILLS = {
  gold: GOLD,
  green: GREEN,
  red: RED,
  cream: CREAM,
  dark: DARK,
  blue: BLUE,
  cyan: '#8FD6D0',
  silver: SILVER,
  bronze: BRONZE,
};

function svgEl(tag, attrs = {}, children = []) {
  const node = typeof document.createElementNS === 'function'
    ? document.createElementNS(SVG_NS, tag)
    : document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined) continue;
    node.setAttribute(key, String(value));
  }
  for (const child of children) {
    if (child === null || child === undefined) continue;
    node.append(child);
  }
  return node;
}

// 像素图标。name 见上；className 用来在上下文里着色；title 可提供悬停说明。
export function pixelIcon(name, options = {}) {
  const shapes = ICONS[name] ?? ICONS.star;
  const className = options.className ? `px-icon ${options.className}` : 'px-icon';
  const node = svgEl('svg', {
    class: className,
    viewBox: '0 0 16 16',
    width: options.size ?? 16,
    height: options.size ?? 16,
    'shape-rendering': 'crispEdges',
    'aria-hidden': options.title ? 'false' : 'true',
    focusable: 'false',
    role: options.title ? 'img' : null,
    'aria-label': options.title ?? null,
  });

  for (const [tag, attrs, fillKey] of shapes) {
    const fill = fillKey ? FILLS[fillKey] : 'currentColor';
    node.append(svgEl(tag, { ...attrs, fill }));
  }
  return node;
}

// 图标 + 短文字的行内组合，统一「操作按钮 / 标签」的排版。
export function iconText(name, text, className = '') {
  const wrap = document.createElement('span');
  wrap.className = `px-icon-text${className ? ` ${className}` : ''}`;
  wrap.append(pixelIcon(name));
  const label = document.createElement('span');
  label.textContent = text;
  wrap.append(label);
  return wrap;
}

export const ICON_NAMES = Object.keys(ICONS);


// 业务模块里历史遗留的 Emoji 图标 → 像素图标映射。
// 视图只替换“画法”，新闻/纪录的文案仍是原来的数据。
const EMOJI_ICONS = {
  '⚽': 'ball',
  '🏆': 'trophy',
  '🏅': 'medal',
  '🥇': 'medal',
  '🥈': 'medal',
  '🥉': 'medal',
  '👟': 'boot',
  '🎯': 'net',
  '⭐': 'star',
  '🌟': 'star',
  '📰': 'newspaper',
  '📅': 'calendar',
  '🗓️': 'calendar',
  '📊': 'chart',
  '📈': 'arrowUp',
  '📚': 'book',
  '🗂️': 'book',
  '🛡️': 'shield',
  '🛡': 'shield',
  '⚔️': 'shield',
  '⚔': 'shield',
  '🥅': 'net',
  '👑': 'crown',
  '🫅': 'crown',
  '🔥': 'sparkle',
  '⚡': 'sparkle',
  '💥': 'sparkle',
  '✨': 'sparkle',
  '🎁': 'coin',
  '💰': 'coin',
  '💾': 'save',
  '📤': 'export',
  '📥': 'import',
  '🔄': 'reset',
  '🔁': 'reset',
  '➕': 'plus',
  '✕': 'close',
  '❌': 'close',
  '✅': 'check',
  '⚠️': 'warning',
  '⚠': 'warning',
  'ℹ️': 'info',
  '🔒': 'lock',
  '🎲': 'dice',
  '🃏': 'card',
  '🧑‍🏫': 'manager',
  '👥': 'manager',
  '🏟️': 'net',
  '🌍': 'ball',
  '✈️': 'flag',
  '🚀': 'arrowUp',
  '💤': 'warning',
  '😬': 'warning',
  '😰': 'warning',
  '😴': 'warning',
  '😵': 'warning',
  '🚫': 'close',
  '🤝': 'shield',
  '🤷': 'info',
  '🥊': 'card',
  '🆕': 'plus',
  '🔵': 'ball',
  '🟣': 'star',
  '⚪': 'ball',
  '🕳️': 'net',
  '🎩': 'crown',
  '🎪': 'flag',
  '🎬': 'play',
  '⚖️': 'shield',
  '❄️': 'star',
  '🐌': 'arrowDown',
  '🏠': 'shield',
  '💧': 'ball',
  '🚂': 'arrowUp',
};

export function emojiIcon(emoji, options = {}) {
  return pixelIcon(EMOJI_ICONS[emoji] ?? 'star', options);
}
