const fs = require('fs');
const path = require('path');
const { GAMES, ORDER, makeEngine, esc, ballHtml, ticketBalls, WEB, OUT } = require('./build_static.js');

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

/* 复制样式与数据 */
fs.copyFileSync(path.join(WEB, 'style.css'), path.join(OUT, 'style.css'));
fs.mkdirSync(path.join(OUT, 'data'), { recursive: true });
for (const f of fs.readdirSync(path.join(WEB, 'data'))) {
  fs.copyFileSync(path.join(WEB, 'data', f), path.join(OUT, 'data', f));
}

const css = fs.readFileSync(path.join(WEB, 'style.css'), 'utf8');

/* ---------- 通用页面骨架 ---------- */
function page({ gameKey, title, body, activeNav }) {
  const G = GAMES[gameKey];
  const nav = ORDER.map((k) => {
    const on = k === activeNav ? ' on' : '';
    return `<a class="gnav${on}" href="${k}.html">${esc(GAMES[k].name)}</a>`;
  }).join('');

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#080a11">
<title>${esc(title)}</title>
<link rel="stylesheet" href="style.css">
</head>
<body>
<div class="wrap">
  <div class="hero">
    <div class="kicker"><i></i>基于真实开奖数据的结构分析 · 不预测号码</div>
    <h1><span class="g">${esc(G.name)}</span> <span style="color:#eef2ff">选号辅助器</span></h1>
    <p>${esc(G.rules)}</p>
  </div>

  <nav class="gameNav">${nav}</nav>

  <div class="truth">
    <div class="ic">!</div>
    <div>
      一等奖概率固定为 <span class="prob">${esc(G.jackpot)}</span>，每期开奖是独立随机事件，任何"分析"都不能提高中奖率。
      本工具用历史数据做<b>结构贴合度筛选</b>与<b>平分风险规避</b>，评分只代表"结构是否常见、是否容易被别人同样选中"。
      买彩娱乐，量力而行。
    </div>
  </div>

${body}

</div>
</body>
</html>`;
}

/* ---------- 推荐配置卡片（链接形式，无 JS） ---------- */
function presetsHtml(gameKey, activeId) {
  const G = GAMES[gameKey];
  return G.presets.map((p) => {
    const on = p.id === activeId ? ' on' : '';
    return `<a class="preset${on}" href="${gameKey}-${p.id}.html">
  <span class="radio"></span>
  <span class="pbody"><span class="pt">${esc(p.name)}</span><span class="pd">${esc(p.desc)}</span></span>
</a>`;
  }).join('\n');
}

module.exports = { page, presetsHtml };
