const fs = require('fs');
const path = require('path');
const { GAMES, ORDER, OUT } = require('./build_static.js');
const { buildPage, css } = require('./gen_dynamic.js');

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// 样式
fs.writeFileSync(path.join(OUT, 'style.css'), css, 'utf8');

// 历史数据（供 JS 增强模式使用）
fs.mkdirSync(path.join(OUT, 'data'), { recursive: true });
const SRC_DATA = path.join(__dirname, 'web', 'data');
for (const f of fs.readdirSync(SRC_DATA)) {
  fs.copyFileSync(path.join(SRC_DATA, f), path.join(OUT, 'data', f));
}

let n = 0;
for (const key of ORDER) {
  const G = GAMES[key];
  for (const p of G.presets) {
    fs.writeFileSync(path.join(OUT, `${key}-${p.id}.html`), buildPage(key, p.id), 'utf8');
    n++;
  }
  // 游戏主入口 = 默认配置（多页站点的保底入口）
  const def = G.defaultPreset || G.presets[0].id;
  fs.writeFileSync(path.join(OUT, `${key}.html`), buildPage(key, def), 'utf8');
  n++;
}

// 首页 = 双色球默认
const home = buildPage('ssq', GAMES.ssq.defaultPreset || GAMES.ssq.presets[0].id);
fs.writeFileSync(path.join(OUT, 'index.html'), home, 'utf8');

console.log(`生成 ${n} 个游戏页 + index.html + style.css + data/`);
