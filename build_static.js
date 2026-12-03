/* 生成纯静态多页站点：不依赖任何 JS 也能切换游戏 / 选配置 / 出号码 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const WEB = path.join(__dirname, 'web');
const OUT = path.join(__dirname, 'static');

/* ---- 1. 载入游戏配置 ---- */
const gctx = { console };
vm.createContext(gctx);
vm.runInContext(fs.readFileSync(path.join(WEB, 'games.js'), 'utf8') + '\n;globalThis.__G=GAMES;', gctx);
const GAMES = gctx.__G;
const ORDER = ['ssq', 'dlt', 'qlc', 'kl8', 'pl3'];

/* ---- 2. 在沙箱里跑引擎（复用真实逻辑） ---- */
function makeEngine(gameKey) {
  const store = {};
  const mkEl = (id) => ({
    id, textContent: '', innerHTML: '', value: '', style: {}, dataset: {},
    className: '', disabled: false, scrollTop: 0,
    classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} },
    querySelector: () => mkEl(), querySelectorAll: () => [],
    insertAdjacentHTML() {}, appendChild() {}, focus() {}, addEventListener() {},
    onclick: null, oninput: null, selectedOptions: [{ text: '不限' }],
  });
  const doc = {
    querySelector: (s) => store[s] || (store[s] = mkEl(s)),
    querySelectorAll: () => [],
    getElementById: (id) => store['#' + id] || (store['#' + id] = mkEl(id)),
    addEventListener() {}, body: { style: {} }, title: '',
  };
  const ctx = {
    console: { log() {}, error() {}, warn() {} },
    Math, Object, Array, JSON, Set, Map, Number, String, Date, Boolean, RegExp, Error, Promise,
    setTimeout: (fn) => fn(), clearTimeout() {},
    encodeURIComponent, decodeURIComponent,
    location: { search: '?game=' + gameKey, href: 'https://x/ssq/?game=' + gameKey },
    URLSearchParams, document: doc, window: {}, history: { pushState() {} }, URL,
    fetch: async () => ({ json: async () => [] }),
  };
  ctx.globalThis = ctx;
  ctx.window = ctx;
  vm.createContext(ctx);

  // 只载入 games + engine，不载入 app（app 依赖 DOM 行为）
  vm.runInContext(fs.readFileSync(path.join(WEB, 'games.js'), 'utf8'), ctx, { filename: 'games.js' });
  vm.runInContext(fs.readFileSync(path.join(WEB, 'engine.js'), 'utf8'), ctx, { filename: 'engine.js' });

  // 注入数据
  const raw = JSON.parse(fs.readFileSync(path.join(WEB, 'data', GAMES[gameKey].file), 'utf8'));
  vm.runInContext(
    `S.G = GAMES[${JSON.stringify(gameKey)}];
     S.game = ${JSON.stringify(gameKey)};
     S.DATA = norm(__RAW, ${JSON.stringify(gameKey)});
     S.STATS = buildStats(S.DATA, S.G);
     buildPools();`,
    Object.assign(ctx, { __RAW: raw })
  );
  return { ctx, raw };
}

/* ---- 3. 工具 ---- */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function pad(n) { return String(n).padStart(2, '0'); }

function ballHtml(n, cls, size) {
  return `<span class="ball ${cls}${size ? ' ' + size : ''}">${pad(n)}</span>`;
}

function ticketBalls(nums, extra, G) {
  let h = nums.map((v) => ballHtml(v, G.main.cls)).join('');
  if (extra && extra.length) {
    h += '<span class="sep">|</span>' + extra.map((v) => ballHtml(v, G.extra.cls)).join('');
  }
  return h;
}

console.log('准备完成', Object.keys(GAMES));
module.exports = { GAMES, ORDER, makeEngine, esc, pad, ballHtml, ticketBalls, WEB, OUT };
