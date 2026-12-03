const fs = require('fs');
const path = require('path');
const { GAMES, ORDER, makeEngine, esc, ballHtml, ticketBalls, WEB, OUT } = require('./build_static.js');
const { page, presetsHtml } = require('./gen_site.js');

/* ---------- 单页：某游戏 + 某配置，直接生成号码 ---------- */
function buildGamePage(gameKey, presetId) {
  const G = GAMES[gameKey];
  const { ctx } = makeEngine(gameKey);
  const run = (c) => require('vm').runInContext(c, ctx);

  const opts = run(`(function(){
    const p = presetParams(${JSON.stringify(presetId)}, GAMES[${JSON.stringify(gameKey)}]);
    return Object.assign({}, p, { count: 10, fitFloor: 0.75, zoneMode: p.zoneMode || 'balanced', pattern: 'any' });
  })()`);

  const res = run(`pickNumbers(${JSON.stringify(opts)})`);
  const list = res.out || [];

  /* 统计概览 */
  const stats = run(`(function(){
    return { n: S.DATA.length, first: S.DATA[0].code, last: S.DATA.at(-1).code,
             date: S.DATA.at(-1).date };
  })()`);

  /* 号码区 */
  let tickets = '';
  if (list.length) {
    tickets = list.map((a, i) => {
      const score = a.score;
      const sc = score >= 72 ? 's-hi' : score >= 55 ? 's-mid' : 's-low';
      const extra = a.extra || [];
      const detail = a.dims.map((d) =>
        `<div class="metric"><div class="mk"><span>${esc(d[0])}</span><span>${esc(d[2])}</span></div>
         <div class="mbar"><i style="width:${Math.round(Math.min(1, Math.max(0, d[1])) * 100)}%"></i></div></div>`
      ).join('');
      const notes = (a.notes || []).map((n) => `<li class="${esc(n.c || '')}">${esc(n.t)}</li>`).join('');
      return `<div class="ticket">
  <span class="idx">${i + 1}</span>
  <div class="balls">${ticketBalls(a.st.nums, extra, G)}</div>
  <div class="meta"><span class="score ${sc}">贴合 ${score}</span></div>
  <details class="an-card inline">
    <summary>查看分析</summary>
    <div class="metrics">${detail}</div>
    <ul class="an-notes">${notes}</ul>
  </details>
</div>`;
    }).join('\n');
  } else {
    tickets = `<div class="empty"><span class="big">◦</span>约束太严格，一组都没凑出来<br><span style="font-size:12px">换一个推荐配置</span></div>`;
  }

  const presetName = (G.presets.find((p) => p.id === presetId) || {}).name || presetId;

  const body = `<div class="grid">
  <div>
    <div class="card">
      <h2><span class="dot"></span>当前配置 <span class="hint">${esc(presetName)}</span></h2>
      <div class="psum">
        <div class="psum-item"><span>和值</span><b>${opts.sumMin} ~ ${opts.sumMax}</b></div>
        <div class="psum-item"><span>奇数</span><b>${opts.oddMin} ~ ${opts.oddMax}</b></div>
        ${G.key === 'pl3' ? '' : `<div class="psum-item"><span>大号</span><b>${opts.bigMin} ~ ${opts.bigMax}</b></div>`}
        ${G.key === 'pl3' || G.key === 'kl8' ? '' : `<div class="psum-item"><span>跨度</span><b>${opts.spanMin} ~ ${opts.spanMax}</b></div>`}
        <div class="psum-item"><span>组数</span><b>${list.length}</b></div>
      </div>
    </div>

    <div class="card">
      <h2><span class="dot"></span>推荐配置 <span class="hint">点一下立即出号</span></h2>
      <div class="presets">${presetsHtml(gameKey, presetId)}</div>
    </div>

    <div class="card">
      <h2><span class="dot"></span>数据概览</h2>
      <div class="stats">
        <div class="stat"><span>历史期数</span><b>${stats.n.toLocaleString()}</b></div>
        <div class="stat"><span>最新期号</span><b>${esc(stats.last)}</b></div>
        <div class="stat"><span>开奖日期</span><b>${esc(stats.date)}</b></div>
      </div>
    </div>
  </div>

  <div>
    <div class="card">
      <h2><span class="dot"></span>推荐号码 <span class="hint">共 ${list.length} 组 · 按贴合分排序</span></h2>
      <div class="tickets">${tickets}</div>
      <div class="footnote">评分只反映结构是否常见、是否容易被他人同样选中，不改变中奖概率</div>
    </div>
  </div>
</div>`;

  const title = `${G.name} · ${presetName} · 选号辅助器`;
  return page({ gameKey, title, body, activeNav: gameKey });
}

/* ---------- 生成全部页面 ---------- */
let count = 0;
for (const key of ORDER) {
  const G = GAMES[key];
  for (const p of G.presets) {
    const html = buildGamePage(key, p.id);
    fs.writeFileSync(path.join(OUT, `${key}-${p.id}.html`), html, 'utf8');
    count++;
  }
  // 该游戏首页 = 默认配置
  const defHtml = buildGamePage(key, G.defaultPreset || G.presets[0].id);
  fs.writeFileSync(path.join(OUT, `${key}.html`), defHtml, 'utf8');
  count++;
}

console.log(`生成 ${count} 个页面`);
