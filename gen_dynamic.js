/* 生成「静态保底 + JS 增强」的页面：号码先渲染好，JS 可用时再接管交互 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { GAMES, ORDER, makeEngine, esc, ballHtml, ticketBalls, WEB, OUT } = require('./build_static.js');

const css = fs.readFileSync(path.join(WEB, 'style.css'), 'utf8');
const jsGames = fs.readFileSync(path.join(WEB, 'games.js'), 'utf8');
const jsEngine = fs.readFileSync(path.join(WEB, 'engine.js'), 'utf8');
const jsApp = fs.readFileSync(path.join(WEB, 'app.js'), 'utf8');

const pad = (n) => String(n).padStart(2, '0');

/* 严格转义，防止内联脚本被提前闭合 */
function safeJs(s) {
  return s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
}

/* ---------- 静态渲染：号码卡片 ---------- */
function staticTickets(list, G) {
  if (!list.length) {
    return `<div class="empty"><span class="big">◦</span>约束太严格，一组都没凑出来</div>`;
  }
  return list.map((a, i) => {
    const sc = a.score >= 72 ? 's-hi' : a.score >= 55 ? 's-mid' : 's-low';
    const balls = ticketBalls(a.st.nums, a.extra, G);
    return `<div class="ticket sel" data-i="${i}">
  <div class="pick"></div>
  <span class="idx">${i + 1}</span>
  <div class="balls">${balls}</div>
  <div class="meta">
    <span class="score ${sc}">贴合 ${a.score}</span>
    <button type="button" class="view-btn" data-view="${i}">查看分析</button>
  </div>
</div>`;
  }).join('\n');
}

/* ---------- 静态渲染：推荐配置 ---------- */
function staticPresets(gameKey, activeId) {
  const G = GAMES[gameKey];
  return G.presets.map((p) => {
    const on = p.id === activeId ? ' on' : '';
    return `<label class="preset${on}" data-id="${p.id}">
  <input type="radio" name="preset" value="${p.id}"${p.id === activeId ? ' checked' : ''}>
  <div class="pbody"><div class="pt">${esc(p.name)}</div><div class="pd">${esc(p.desc)}</div></div>
</label>`;
  }).join('\n');
}

/* ---------- 静态渲染：参数表单 ---------- */
function staticParams(opts, G) {
  if (G.key === 'pl3') {
    return `<div class="field" style="margin-bottom:0"><div class="lab"><span>和值区间</span><b><span id="vSum">${opts.sumMin} ~ ${opts.sumMax}</span></b></div>
      <div class="duo"><input type="number" id="sumMin" value="${opts.sumMin}"><input type="number" id="sumMax" value="${opts.sumMax}"></div></div>`;
  }
  const f = (label, id, a, b) => `<div class="field">
      <div class="lab"><span>${label}</span><b><span id="v${id[0].toUpperCase() + id.slice(1)}">${a} ~ ${b}</span></b></div>
      <div class="duo"><input type="number" id="${id}Min" value="${a}"><input type="number" id="${id}Max" value="${b}"></div>
    </div>`;
  let h = f('和值区间', 'sum', opts.sumMin, opts.sumMax);
  h += f('奇数个数', 'odd', opts.oddMin, opts.oddMax);
  if (G.key !== 'kl8') h += f('大号个数', 'big', opts.bigMin, opts.bigMax);
  if (G.key !== 'kl8') h += f('跨度区间', 'span', opts.spanMin, opts.spanMax);
  h += `<div class="field"><div class="lab"><span>最大连号 ≤</span><b><span id="vConsec">${opts.maxConsec || 2}</span></b></div>
    <input type="range" id="consec" min="1" max="8" step="1" value="${opts.maxConsec || 2}"></div>`;
  h += `<div class="field" style="margin-bottom:0"><div class="lab"><span>生成组数</span><b><span id="vCount">10</span></b></div>
    <input type="range" id="count" min="1" max="30" step="1" value="10"></div>`;
  return h;
}

function staticPsum(opts, G) {
  const items = [
    ['和值', `${opts.sumMin} ~ ${opts.sumMax}`],
    ['奇数', `${opts.oddMin} ~ ${opts.oddMax}`],
  ];
  if (G.key !== 'kl8' && G.key !== 'pl3') {
    items.push(['大号', `${opts.bigMin} ~ ${opts.bigMax}`]);
    items.push(['跨度', `${opts.spanMin} ~ ${opts.spanMax}`]);
  }
  items.push(['组数', '10']);
  return items.map(([k, v]) => `<div class="psum-item"><span>${k}</span><b>${v}</b></div>`).join('');
}

/* ---------- 组装整页 ---------- */
function buildPage(gameKey, presetId) {
  const G = GAMES[gameKey];
  const { ctx } = makeEngine(gameKey);
  const run = (c) => vm.runInContext(c, ctx);

  const opts = run(`(function(){
    const p = presetParams(${JSON.stringify(presetId)}, GAMES[${JSON.stringify(gameKey)}]);
    return Object.assign({}, p, { count: 10, fitFloor: 0.75, zoneMode: p.zoneMode || 'balanced', pattern: 'any' });
  })()`);

  const res = run(`pickNumbers(${JSON.stringify(opts)})`);
  const list = res.out || [];

  const nav = ORDER.map((k) =>
    `<button type="button" class="gnav${k === gameKey ? ' on' : ''}" data-game="${k}">${esc(GAMES[k].name)}</button>`
  ).join('');

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#080a11">
<title>${esc(G.name)}选号辅助器 · 小微</title>
<link rel="stylesheet" href="style.css?v=20">
</head>
<body data-game="${gameKey}">
<div class="toast" id="toast"></div>
<div class="wrap">
  <div class="hero">
    <div class="kicker"><i></i>基于真实开奖数据的结构分析 · 不预测号码</div>
    <h1><span class="g" id="gName">${esc(G.name)}</span> <span style="color:#eef2ff">选号辅助器</span></h1>
    <p id="gRules">${esc(G.rules)}</p>
  </div>

  <nav class="gameNav" id="gameNav">${nav}</nav>

  <div class="truth">
    <div class="ic">!</div>
    <div>一等奖概率固定为 <span class="prob" id="gProb">${esc(G.jackpot)}</span>，每期开奖是独立随机事件，任何"分析"都不能提高中奖率。本工具用历史数据做<b>结构贴合度筛选</b>与<b>平分风险规避</b>，评分只代表"结构是否常见、是否容易被别人同样选中"。买彩娱乐，量力而行。</div>
  </div>

  <div class="grid">
    <div>
      <div class="card" id="summaryCard">
        <h2><span class="dot"></span>当前参数 <span class="hint" id="paramState">来自「${esc((G.presets.find(p => p.id === presetId) || {}).name || presetId)}」</span></h2>
        <div class="psum" id="paramSummary">${staticPsum(opts, G)}</div>
      </div>

      <div class="card">
        <h2><span class="dot"></span>推荐配置 <span class="hint">选中后参数自动同步</span></h2>
        <div class="presets" id="presets">${staticPresets(gameKey, presetId)}</div>
      </div>

      <div class="card">
        <h2><span class="dot"></span>选号参数 <span class="hint">可手动微调</span></h2>
        <div id="paramDynamic">${staticParams(opts, G)}</div>
        <div class="field" style="margin-bottom:12px">
          <div class="lab"><span>结构贴合阈值</span><b><span id="vFit">75</span></b></div>
          <input type="range" id="fitFloor" min="50" max="92" step="1" value="75">
        </div>
        <div class="btnrow">
          <button type="button" class="primary" id="gen">生成号码</button>
          <button type="button" class="ghost" id="keep">保留所选</button>
        </div>
        <div class="btnrow2">
          <button type="button" class="ghost" id="pasteBtn">粘贴号码分析</button>
          <button type="button" class="ghost" id="analyzeAll">分析所选</button>
          <button type="button" class="ghost" id="copySel">复制所选</button>
          <button type="button" class="ghost" id="copyAll">全复制</button>
        </div>
      </div>

      <div class="card">
        <h2><span class="dot"></span>数据概览</h2>
        <div class="stats">
          <div class="stat"><div class="k">历史期数</div><div class="v" id="sN">-</div></div>
          <div class="stat"><div class="k">最新期号</div><div class="v" id="sLatest">-</div></div>
          <div class="stat"><div class="k">开奖日期</div><div class="v" id="sDate">-</div></div>
          <div class="stat"><div class="k">起始期号</div><div class="v" id="sFirst">-</div></div>
        </div>
      </div>
    </div>

    <div>
      <div class="tabs">
        <button type="button" class="tab on" data-tab="pick">推荐号码</button>
        <button type="button" class="tab" data-tab="freq">号码频次</button>
        <button type="button" class="tab" data-tab="omit">遗漏分析</button>
        <button type="button" class="tab" data-tab="recent">最近开奖</button>
      </div>

      <div class="pane" id="pane-pick">
        <div class="card" style="margin-top:0">
          <div class="tickets" id="result">${staticTickets(list, G)}</div>
          <div class="footnote">共 ${list.length} 组 · 尝试 ${res.tries || 0} 次 · 评分只反映结构是否常见，不改变中奖概率</div>
        </div>
      </div>
      <div class="pane" id="pane-freq" style="display:none"><div class="card" style="margin-top:0"><div id="freqBox" class="empty">需要启用 JS 才能看到频次图</div></div></div>
      <div class="pane" id="pane-omit" style="display:none"><div class="card" style="margin-top:0"><div id="omitBox" class="empty">需要启用 JS 才能看到遗漏图</div></div></div>
      <div class="pane" id="pane-recent" style="display:none"><div class="card" style="margin-top:0"><div id="recentBox" class="empty">需要启用 JS 才能看到历史</div></div></div>
    </div>
  </div>
</div>

<div class="modal" id="modal">
  <div class="modal-box">
    <div class="modal-head"><span class="ttl" id="modalTitle">结构分析</span><button type="button" class="x" data-close>&times;</button></div>
    <div class="modal-body" id="modalBody"></div>
    <div class="modal-foot"><button type="button" class="primary" id="modalCopy">复制所选</button><button type="button" class="ghost" data-close>关闭</button></div>
  </div>
</div>

<div class="modal" id="pasteModal">
  <div class="modal-box">
    <div class="modal-head"><span class="ttl">粘贴号码分析 · <span id="pmGame">${esc(G.name)}</span></span><button type="button" class="x" data-pclose>&times;</button></div>
    <div class="modal-body" id="pasteBody"></div>
    <div class="modal-foot">
      <button type="button" class="primary" id="pmAnalyze">开始分析</button>
      <button type="button" class="ghost" id="pmUse">用优化后号码再生成</button>
      <button type="button" class="ghost" id="pmCopy">复制优化结果</button>
      <button type="button" class="ghost" data-pclose>关闭</button>
    </div>
  </div>
</div>

<script>
${safeJs(jsGames)}
</script>
<script>
${safeJs(jsEngine)}
</script>
<script>
${safeJs(jsApp)}
</script>
</body>
</html>`;
}

module.exports = { buildPage, css, staticTickets, staticPresets, staticParams, staticPsum, safeJs, pad };
