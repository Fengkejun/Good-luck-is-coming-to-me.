/* 纯 HTML 站点：不依赖任何 JavaScript，靠 <a> 链接 + GET 参数驱动 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { GAMES, ORDER, makeEngine, esc, ticketBalls, OUT } = require('./build_static.js');

const WEB = path.join(__dirname, 'web');
const css = fs.readFileSync(path.join(WEB, 'style.css'), 'utf8');

/* ---------- 生成一批号码 ---------- */
function gen(gameKey, presetId, seed) {
  const G = GAMES[gameKey];
  const { ctx } = makeEngine(gameKey);
  const run = (c) => vm.runInContext(c, ctx);

  // 用 seed 控制随机，保证同一 URL 结果一样（刷新换 seed 就换号码）
  run(`(function(){ let s = ${seed} >>> 0;
    Math.random = function(){ s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  })()`);

  const opts = run(`(function(){
    const p = presetParams(${JSON.stringify(presetId)}, GAMES[${JSON.stringify(gameKey)}]);
    return Object.assign({}, p, { count: 10, fitFloor: 0.55, zoneMode: p.zoneMode || 'balanced', pattern: 'any' });
  })()`);

  const res = run(`pickNumbers(${JSON.stringify(opts)})`);
  const stat = run(`({ n: S.DATA.length, first: S.DATA[0].code, last: S.DATA.at(-1).code, date: S.DATA.at(-1).date })`);
  return { list: res.out || [], tries: res.tries || 0, opts, stat };
}

/* ---------- 页面 ---------- */
function buildPage(gameKey, presetId, seed) {
  const G = GAMES[gameKey];
  const { list, tries, opts, stat } = gen(gameKey, presetId, seed);
  const preset = G.presets.find((p) => p.id === presetId) || G.presets[1];
  const nextSeed = (seed * 1103515245 + 12345) >>> 0;

  const nav = ORDER.map((k) =>
    `<a class="gnav${k === gameKey ? ' on' : ''}" href="${k}-${presetId}.html">${esc(GAMES[k].name)}</a>`
  ).join('');

  const presets = G.presets.map((p) => {
    const on = p.id === presetId ? ' on' : '';
    return `<a class="preset${on}" href="${gameKey}-${p.id}.html">
  <span class="radio"></span>
  <span class="pbody"><span class="pt">${esc(p.name)}</span><span class="pd">${esc(p.desc)}</span></span>
</a>`;
  }).join('\n');

  const tickets = list.length ? list.map((a, i) => {
    const sc = a.score >= 72 ? 's-hi' : a.score >= 55 ? 's-mid' : 's-low';
    const dims = a.dims.map((d) =>
      `<div class="metric"><div class="mk"><span>${esc(d[0])}</span><span>${esc(d[2])}</span></div>
       <div class="mbar"><i style="width:${Math.round(Math.min(1, Math.max(0, d[1])) * 100)}%"></i></div></div>`
    ).join('');
    const notes = (a.notes || []).map((n) => `<li class="${esc(n.c || '')}">${esc(n.t)}</li>`).join('');
    const nums = a.st.nums.map((v) => String(v).padStart(2, '0')).join(' ') +
      (a.extra && a.extra.length ? ' + ' + a.extra.map((v) => String(v).padStart(2, '0')).join(' ') : '');
    return `<div class="ticket-static">
  <span class="idx">${i + 1}</span>
  <div class="balls">${ticketBalls(a.st.nums, a.extra, G)}</div>
  <div class="meta"><span class="score ${sc}">贴合 ${a.score}</span></div>
  <div class="plain-nums">${nums}</div>
  <details class="inline"><summary>查看分析</summary>
    <div class="metrics">${dims}</div>
    <ul class="an-notes">${notes}</ul>
  </details>
</div>`;
  }).join('\n') : `<div class="empty"><span class="big">◦</span>约束太严格，换一个配置试试</div>`;

  const psum = [
    ['和值', `${opts.sumMin} ~ ${opts.sumMax}`],
    ['奇数', `${opts.oddMin} ~ ${opts.oddMax}`],
    ...(G.key === 'pl3' || G.key === 'kl8' ? [] : [['大号', `${opts.bigMin} ~ ${opts.bigMax}`], ['跨度', `${opts.spanMin} ~ ${opts.spanMax}`]]),
    ...(opts.backSpanMin != null ? [[`${G.extra.label}跨度`, `${opts.backSpanMin} ~ ${opts.backSpanMax}`]] : []),
    ...(opts.backSumMin != null ? [[`${G.extra.label}和值`, `${opts.backSumMin} ~ ${opts.backSumMax}`]] : []),
    ['组数', String(list.length)],
  ].map(([k, v]) => `<div class="psum-item"><span>${k}</span><b>${v}</b></div>`).join('');

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#080a11">
<title>${esc(G.name)}选号辅助器 · 小微</title>
<link rel="stylesheet" href="style.css?v=30">
</head>
<body>
<div class="wrap">
  <div class="hero">
    <div class="kicker"><i></i>基于真实开奖数据的结构分析 · 不预测号码</div>
    <h1><span class="g">${esc(G.name)}</span> <span style="color:#eef2ff">选号辅助器</span></h1>
    <p>${esc(G.rules)}</p>
  </div>

  <nav class="gameNav">${nav}</nav>

  <div class="truth"><div class="ic">!</div><div>
    一等奖概率固定为 <span class="prob">${esc(G.jackpot)}</span>，每期开奖是独立随机事件，任何"分析"都不能提高中奖率。评分只代表"结构是否常见、是否容易被别人同样选中"。买彩娱乐，量力而行。
  </div></div>

  <div class="grid">
    <div>
      <div class="card">
        <h2><span class="dot"></span>当前配置 <span class="hint">${esc(preset.name)}</span></h2>
        <div class="psum">${psum}</div>
      </div>

      <div class="card">
        <h2><span class="dot"></span>推荐配置 <span class="hint">点一下换这套</span></h2>
        <div class="presets">${presets}</div>
      </div>

      <div class="card">
        <h2><span class="dot"></span>操作</h2>
        <a class="bigbtn primary" href="${gameKey}-${presetId}-${nextSeed}.html">换一批号码</a>
        <a class="bigbtn ghost" href="${gameKey}-${presetId}.html">重新开始</a>
        <div class="footnote" style="margin-top:10px">点「换一批号码」即刻生成新的 10 组</div>
      </div>

      <div class="card">
        <h2><span class="dot"></span>数据概览</h2>
        <div class="stats">
          <div class="stat"><div class="k">历史期数</div><div class="v">${stat.n.toLocaleString()}</div></div>
          <div class="stat"><div class="k">最新期号</div><div class="v">${esc(stat.last)}</div></div>
          <div class="stat"><div class="k">开奖日期</div><div class="v">${esc(stat.date)}</div></div>
          <div class="stat"><div class="k">起始期号</div><div class="v">${esc(stat.first)}</div></div>
        </div>
      </div>
    </div>

    <div>
      <div class="card" style="margin-top:0">
        <h2><span class="dot"></span>推荐号码 <span class="hint">共 ${list.length} 组 · 按贴合分排序</span></h2>
        <div class="tickets">${tickets}</div>
        <div class="footnote">尝试 ${tries} 次 · 评分只反映结构是否常见，不改变中奖概率</div>
      </div>
    </div>
  </div>
</div>
</body>
</html>`;
}

/* ---------- 输出 ---------- */
const OUT2 = path.join(__dirname, 'pure');
fs.rmSync(OUT2, { recursive: true, force: true });
fs.mkdirSync(OUT2, { recursive: true });
fs.writeFileSync(path.join(OUT2, 'style.css'), css, 'utf8');

let n = 0;
for (const k of ORDER) {
  for (const p of GAMES[k].presets) {
    fs.writeFileSync(path.join(OUT2, `${k}-${p.id}.html`), buildPage(k, p.id, 20261031), 'utf8');
    n++;
  }
}
fs.writeFileSync(path.join(OUT2, 'index.html'), buildPage('ssq', GAMES.ssq.defaultPreset, 20261031), 'utf8');
console.log(`生成 ${n} 页 + index`);
