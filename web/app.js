/* ===== 界面交互 v2（多游戏） ===== */
const GKEY = (new URLSearchParams(location.search)).get('game') || 'ssq';
let CUR = null;

const fmt = (v, d = 1) => Number(v).toFixed(d);
const ballEl = (n, cls) => `<span class="ball ${cls}">${pad(n)}</span>`;

function toast(msg) {
  const t = $('#toast');
  if (!t) return;
  t.textContent = msg; t.classList.add('on');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 1900);
}

/* ---------- 启动 ---------- */
async function boot() {
  CUR = GAMES[window.__ssqGame || new URLSearchParams(location.search).get('game') || GKEY] || GAMES.ssq;
  document.title = `${CUR.name}选号辅助器 · 小微`;
  $('#gName').textContent = CUR.name;
  $('#gRules').textContent = CUR.rules;
  $('#gProb').textContent = CUR.jackpot;
  renderGameNav();

  renderPresets();
  buildParamPanel();
  applyPreset(CUR.defaultPreset);
  renderParamSummary();
  bindParamEvents();
  bindGameNav();

  const { data, stats } = await loadGame(CUR.key);
  $('#sN').textContent = data.length.toLocaleString();
  $('#sLatest').textContent = data.at(-1).code;
  $('#sDate').textContent = data.at(-1).date;
  $('#sFirst').textContent = data[0].code;
  renderFreq(); renderOmit(); renderRecent();
}

function renderGameNav() {
  const nav = $('#gameNav');
  if (!nav) return;
  nav.innerHTML = Object.values(GAMES).map(g =>
    `<button type="button" class="gnav ${g.key === CUR.key ? 'on' : ''}" data-game="${g.key}">${g.name}</button>`).join('');
}

/* 游戏切换：纯 JS，不依赖页面跳转 */
function switchGame(key) {
  if (!GAMES[key] || key === CUR.key) return;
  try {
    const base = String(location.href).split('?')[0];
    history.pushState({ game: key }, '', base + '?game=' + key);
  } catch (e) { /* 忽略 */ }
  window.__ssqGame = key;
  S.kept = []; S.keptN = 0; S.selected.clear(); S.lastGen = [];
  const r = $('#result'); if (r) r.innerHTML = '<div class="empty"><span class="big">◦</span>选一个推荐配置，点「生成号码」开始</div>';
  if (typeof globalThis.__ssqBoot === 'function') globalThis.__ssqBoot(); else if (typeof boot === 'function') boot();
}

function bindGameNav() {
  if (window.__ssqNavBound) return;
  window.__ssqNavBound = true;
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.gnav') : null;
    if (!b || !b.dataset.game) return;
    e.preventDefault();
    switchGame(b.dataset.game);
  });
}

function renderPresets() {
  $('#presets').innerHTML = CUR.presets.map(p => `
    <label class="preset" data-id="${p.id}">
      <input type="radio" name="preset" value="${p.id}">
      <div class="pbody">
        <div class="pt">${p.name}</div>
        <div class="pd">${p.desc}</div>
      </div>
    </label>`).join('');
  if (!window.__ssqPresetBound) {
    window.__ssqPresetBound = true;
    document.addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('#presets .preset') : null;
      if (!el || !el.dataset.id) return;
      e.preventDefault();
      applyPreset(el.dataset.id);
    });
  }
}

function applyPreset(id) {
  CUR._preset = id;
  const p = presetParams(id, CUR);
  $$('#presets .preset').forEach(el => {
    const on = el.dataset.id === id;
    el.classList.toggle('on', on);
    const r = el.querySelector('input'); if (r) r.checked = on;
  });
  syncInputs(p);
  window.__ssqManual = false;
  renderParamSummary();
  toast(`已应用：${(CUR.presets.find(x => x.id === id) || {}).name || id}`);
}

/* 当前参数摘要（顶部，可点击展开编辑） */
function paramSnapshot() {
  const v = id => { const el = $('#' + id); return el ? el.value : ''; };
  if (CUR.key === 'pl3') {
    return [
      ['和值', `${v('sumMin')} ~ ${v('sumMax')}`],
      ['奇数', `${v('oddMin')} ~ ${v('oddMax')}`],
      ['形态', (($('#pattern') || {}).selectedOptions || [{ text: '不限' }])[0].text],
    ];
  }
  const arr = [
    ['和值', `${v('sumMin')} ~ ${v('sumMax')}`],
    ['奇数', `${v('oddMin')} ~ ${v('oddMax')}`],
    ['大号', `${v('bigMin')} ~ ${v('bigMax')}`],
    ['跨度', `${v('spanMin')} ~ ${v('spanMax')}`],
    ['连号', `≤ ${v('consec')}`],
  ];
  if (CUR.key === 'kl8') return arr.filter(x => x[0] !== '跨度' && x[0] !== '连号');
  return arr;
}

function renderParamSummary() {
  const box = $('#paramSummary');
  if (!box) return;
  const manual = !!window.__ssqManual;
  const name = ((CUR.presets || []).find(x => x.id === CUR._preset) || {}).name || '自定义';
  const tag = $('#paramState');
  if (tag) {
    tag.innerHTML = manual ? `已手动微调 <span class="manual-tag">手动</span>` : `来自「${name}」`;
  }
  box.innerHTML = paramSnapshot().map(([k, val]) =>
    `<div class="psum-item"><span>${k}</span><b>${val}</b></div>`).join('') +
    `<div class="psum-item"><span>组数</span><b>${$('#count') ? $('#count').value : 10}</b></div>`;
}

/* 参数被改动 → 标记为手动 */
function bindParamEvents() {
  const mark = () => { window.__ssqManual = true; renderParamSummary(); };
  ['sumMin','sumMax','oddMin','oddMax','bigMin','bigMax','spanMin','spanMax','consec','zoneMode','pattern','count','fitFloor']
    .forEach(id => {
      const el = $('#' + id);
      if (!el || el.__marked) return;
      el.__marked = true;
      el.addEventListener('input', mark);
      el.addEventListener('change', mark);
    });
}

/* 参数面板根据游戏动态生成 */
function buildParamPanel() {
  const P = { ssq: true, dlt: true, qlc: true, kl8: true, pl3: false }[CUR.key];
  $('#paramDynamic').innerHTML = P ? `
    <div class="field">
      <div class="lab"><span>和值区间（${CUR.main.label}）</span><b><span id="vSum"></span></b></div>
      <div class="duo"><input type="number" id="sumMin"><input type="number" id="sumMax"></div>
    </div>
    <div class="field">
      <div class="lab"><span>奇数个数</span><b><span id="vOdd"></span></b></div>
      <div class="duo"><input type="number" id="oddMin"><input type="number" id="oddMax"></div>
    </div>
    <div class="field">
      <div class="lab"><span>大号个数</span><b><span id="vBig"></span></b></div>
      <div class="duo"><input type="number" id="bigMin"><input type="number" id="bigMax"></div>
    </div>
    <div class="field">
      <div class="lab"><span>跨度区间</span><b><span id="vSpan"></span></b></div>
      <div class="duo"><input type="number" id="spanMin"><input type="number" id="spanMax"></div>
    </div>
    <div class="field">
      <div class="lab"><span>最大连号 ≤</span><b><span id="vConsec"></span></b></div>
      <input type="range" id="consec" min="1" max="8" step="1">
    </div>
    <div class="field">
      <div class="lab"><span>三区约束</span></div>
      <select id="zoneMode">
        <option value="any">不限</option>
        <option value="balanced">每区至少 1 个</option>
      </select>
    </div>` : `
    <div class="field">
      <div class="lab"><span>和值区间</span><b><span id="vSum"></span></b></div>
      <div class="duo"><input type="number" id="sumMin"><input type="number" id="sumMax"></div>
    </div>
    <div class="field">
      <div class="lab"><span>奇数个数</span><b><span id="vOdd"></span></b></div>
      <div class="duo"><input type="number" id="oddMin"><input type="number" id="oddMax"></div>
    </div>
    <div class="field">
      <div class="lab"><span>号码形态</span></div>
      <select id="pattern">
        <option value="any">不限</option><option value="组六">组六（三个不同）</option>
        <option value="组三">组三（两个相同）</option><option value="豹子">豹子</option>
      </select>
    </div>`;

  const ids = ['sumMin', 'sumMax', 'oddMin', 'oddMax', 'bigMin', 'bigMax', 'spanMin', 'spanMax', 'consec'];
  ids.forEach(id => { const el = $('#' + id); if (el) el.oninput = syncLabels; });
  ['zoneMode', 'pattern'].forEach(id => { const el = $('#' + id); if (el) el.onchange = syncLabels; });
}

function syncInputs(p) {
  const set = (id, v) => { const el = $('#' + id); if (el && v != null) el.value = v; };
  set('sumMin', p.sumMin); set('sumMax', p.sumMax);
  set('oddMin', p.oddMin); set('oddMax', p.oddMax);
  set('bigMin', p.bigMin); set('bigMax', p.bigMax);
  set('spanMin', p.spanMin); set('spanMax', p.spanMax);
  set('consec', p.maxConsec);
  const z = $('#zoneMode'); if (z && p.zoneMode) z.value = p.zoneMode;
  const pt = $('#pattern'); if (pt && p.pattern) pt.value = p.pattern;
  syncLabels();
}

function syncLabels() {
  const v = id => { const el = $('#' + id); return el ? el.value : ''; };
  const out = (k, s) => { const el = $('#' + k); if (el) el.textContent = s; };
  out('vSum', `${v('sumMin')} ~ ${v('sumMax')}`);
  out('vOdd', `${v('oddMin')} ~ ${v('oddMax')}`);
  out('vBig', `${v('bigMin')} ~ ${v('bigMax')}`);
  out('vSpan', `${v('spanMin')} ~ ${v('spanMax')}`);
  out('vConsec', v('consec'));
  out('vCount', $('#count') ? $('#count').value : '');
  $('#count') && ($('#vCount').textContent = $('#count').value);
}

function readOpts() {
  const num = id => {
    const el = $('#' + id);
    if (!el) return undefined;
    const v = parseFloat(el.value);
    return isFinite(v) ? v : undefined;
  };
  const p = presetParams(CUR._preset, CUR);
  return {
    sumMin: num('sumMin') ?? p.sumMin, sumMax: num('sumMax') ?? p.sumMax,
    oddMin: num('oddMin') ?? p.oddMin, oddMax: num('oddMax') ?? p.oddMax,
    bigMin: num('bigMin') ?? p.bigMin, bigMax: num('bigMax') ?? p.bigMax,
    spanMin: num('spanMin') ?? p.spanMin, spanMax: num('spanMax') ?? p.spanMax,
    maxConsec: num('consec') ?? p.maxConsec ?? 3,
    zoneMode: $('#zoneMode') ? $('#zoneMode').value : 'any',
    pattern: $('#pattern') ? $('#pattern').value : 'any',
    avoidCrowd: $('#avoidCrowd') ? $('#avoidCrowd').checked : true,
    backSpanMin: p.backSpanMin, backSpanMax: p.backSpanMax,
    backSumMin: p.backSumMin, backSumMax: p.backSumMax,
    backOddMin: p.backOddMin, backOddMax: p.backOddMax,
    fitFloor: ($('#fitFloor') ? +$('#fitFloor').value : 75) / 100,
    count: (function () { const v = parseInt($('#count') ? $('#count').value : 10, 10); return v > 0 ? v : 10; })(),
    maxOverlap: $('#maxOverlap') ? +$('#maxOverlap').value : 1,
  };
}

/* ---------- 生成 ---------- */
function doGenerate() {
  const opts = readOpts();
  const btn = $('#gen');
  const kept = S.kept.slice();
  const need = Math.max(0, opts.count - kept.length);
  btn.disabled = true; btn.textContent = '分析中…';
  setTimeout(() => {
    /* 组间去重 + 蓝/后区去重：已保留的号码也参与，保证新旧号码同样分散 */
    const maxOv = (S.maxOverlap == null ? 1 : S.maxOverlap);
    const { out, tries } = need > 0
      ? pickNumbers({ ...opts, count: need, maxOverlap: maxOv, maxExtraOverlap: maxOv }, kept)
      : { out: [], tries: 0 };
    const keptKeys = new Set(kept.map(k => k.st.nums.join(',') + '|' + (k.extra || []).join(',')));
    const fresh = out.filter(a => !keptKeys.has(a.st.nums.join(',') + '|' + (a.extra || []).join(',')));
    S.lastGen = kept.concat(fresh).slice(0, opts.count);
    S.selected.clear(); S.lastGen.forEach((_, i) => S.selected.add(i));
    S.keptN = kept.length;
    renderTickets(S.lastGen, tries, kept.length);
    btn.disabled = false; btn.textContent = '生成号码';
    toast(kept.length ? `保留 ${kept.length} 组，补充 ${fresh.length} 组` : `已生成 ${S.lastGen.length} 组`);
  }, 30);
}

function scoreClass(s) { return s >= 72 ? 's-hi' : s >= 55 ? 's-mid' : 's-low'; }

function renderTickets(list, tries, keptN = 0) {
  if (!list.length) {
    $('#result').innerHTML = `<div class="empty"><span class="big">◦</span>约束太严格，一组都没凑出来<br><span style="font-size:12px">换一个推荐配置，或放宽参数</span></div>`;
    return;
  }
  $('#result').innerHTML = list.map((a, i) => {
    const st = a.st, isKept = i < keptN;
    const balls = st.nums.map(v => ballEl(v, CUR.main.cls)).join('') +
      (a.extra && a.extra.length ? `<span class="sep">|</span>` + a.extra.map(v => ballEl(v, CUR.extra.cls)).join('') : '');
    return `<div class="ticket sel${isKept ? ' locked' : ''}" data-i="${i}" style="animation-delay:${i * 18}ms">
      ${isKept ? '<span class="badge-keep">已保留</span>' : ''}
      <div class="pick"></div>
      <span class="idx">${i + 1}</span>
      <div class="balls">${balls}</div>
      <div class="meta">
        <span class="score ${scoreClass(a.score)}">贴合 ${a.score}</span>
        <button class="view-btn" data-view="${i}">查看分析</button>
      </div>
    </div>`;
  }).join('');

  $$('#result .ticket').forEach(el => {
    el.onclick = e => {
      if (e.target.closest('.view-btn')) return;
      const i = +el.dataset.i;
      if (S.selected.has(i)) { S.selected.delete(i); el.classList.remove('sel'); }
      else { S.selected.add(i); el.classList.add('sel'); }
      updateSelHint();
    };
  });
  $$('#result .view-btn').forEach(b => {
    b.onclick = e => { e.stopPropagation(); openSingle(+b.dataset.view); };
  });

  $('#result').insertAdjacentHTML('beforeend', `<div class="footnote"></div>`);
  setFootnote(`共 ${list.length} 组${keptN ? ` · 其中 ${keptN} 组为已保留` : ''} · 尝试 ${tries} 次`);
}

function setFootnote(base) {
  const fn = $('#result .footnote');
  if (fn) { fn.dataset.base = base; fn.innerHTML = `${base} · 已勾选 ${S.selected.size}/${S.lastGen.length} 组`; }
}
function updateSelHint() {
  const fn = $('#result .footnote');
  if (!fn) return;
  fn.innerHTML = `${fn.dataset.base || ''} · 已勾选 ${S.selected.size}/${S.lastGen.length} 组`;
}


/* =========================================================
   粘贴号码分析：解析 → 体检 → 给出调整建议 → 输出优化后号码
   ========================================================= */

/* 把用户粘贴的文本解析成若干组号码 */
function parsePasted(text) {
  const G = CUR, out = [], seen = new Set();
  const lines = String(text || '').replace(/\r/g, '\n').split('\n');

  for (const raw of lines) {
    let line = (raw || '').trim();
    if (!line) continue;
    // 去掉行首序号 / 期号前缀：只处理「独立序号段」，避免把开头的号码一起吃掉
    // 例："1. 3 8 15 ..." → "3 8 15 ..."；"第3组 3 8 ..." → "3 8 ..."；"3 8 15 ..." 保持不变
    line = line.replace(/^(?:第\s*[0-9一二三四五六七八九十]+\s*[组注]?)\s*[:：\-]?\s*/, '');
    line = line.replace(/^[0-9]+\s*[\.、)）]\s+/, '');
    line = line.replace(/^(红球|前区|号码|开奖|我的|本期)[:：\s]*/, '');
    // 统一分隔符
    line = line.replace(/[\[\]【】()（）]/g, ' ')
               .replace(/[，,、;；\/|+]+/g, ' ')
               .trim();
    if (!line) continue;

    const nums = (line.match(/\d+/g) || []).map(Number);
    if (!nums.length) continue;
    const key = nums.join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(nums);
  }
  return out;
}

/* 把一组数字按游戏规则拆成「主号 + 附加号」，容忍直接粘整组 */
function splitGroup(nums) {
  const G = CUR;
  if (G.key === 'pl3') return { main: nums.slice(0, 3), extra: nums.slice(3) };

  const mp = G.main.pick;
  const ep = G.extra ? G.extra.pick : 0;
  const total = mp + ep;

  if (nums.length === total) {
    return { main: nums.slice(0, mp), extra: nums.slice(mp) };
  }
  // 长度不对，交给 diagnose 报错
  return { main: nums, extra: [] };
}

/* 单组体检：结构 + 与历史分布差距 + 逐项问题 */
function diagnose(nums) {
  const G = CUR;
  const pick = G.main.pick;

  if (G.key === 'pl3') {
    if (nums.length !== 3 || nums.some(v => v < 0 || v > 9)) {
      return { error: '排列3 需要 3 个 0-9 的数字，例如：3 5 8' };
    }
    const st = structureOf(nums, G);
    const a = analyze(st, G);
    return { st, a, ok: true, main: nums, extra: [] };
  }

  const sp = splitGroup(nums);
  const mainAll = sp.main.filter(v => v >= 1 && v <= G.main.max);
  const extraAll = sp.extra.filter(v => v >= 1 && v <= (G.extra ? G.extra.max : 0));

  const uniq = [...new Set(mainAll)];
  if (uniq.length !== mainAll.length) return { error: `${G.main.label}有重复号码` };
  if (uniq.length !== pick) return { error: `${G.main.label}需要 ${pick} 个不重复号码（1-${G.main.max}），现在有 ${uniq.length} 个` };
  if (G.extra) {
    const eu = [...new Set(extraAll)];
    if (eu.length !== G.extra.pick) return { error: `${G.extra.label}需要 ${G.extra.pick} 个不重复号码（1-${G.extra.max}），现在有 ${eu.length} 个` };
  }
  const main = uniq.slice().sort((x, y) => x - y);
  const extra = extraAll.slice().sort((x, y) => x - y);
  const st = structureOf(main, G);
  const a = analyze(st, G);
  return { st, a, ok: true, main, extra };
}

/* 生成「这一组该怎么调」的具体建议 */
function adjustAdvice(d) {
  const G = CUR, st = d.st, p = presetParams('recommended', G);
  const n = S.STATS.n;
  const pct = (k, v) => {
    const bucket = S.STATS[k];
    if (!bucket) return 0;
    return ((bucket[v] || 0) / n) * 100;
  };
  const adv = [];

  if (G.key === 'pl3') {
    if (st.sum < p.sumMin) adv.push({ k: '和值', v: `和值 ${st.sum} 偏低（历史主流 ${p.sumMin}-${p.sumMax}），可把某位调大 1-2` });
    else if (st.sum > p.sumMax) adv.push({ k: '和值', v: `和值 ${st.sum} 偏高（历史主流 ${p.sumMin}-${p.sumMax}），可把某位调小 1-2` });
    if (st.pattern === '豹子') adv.push({ k: '形态', v: '豹子号（三位相同）历史仅 0.87%，且被大量彩民追捧，建议改成组六' });
    else if (st.pattern === '组三') adv.push({ k: '形态', v: '组三（两位相同）历史 28.3%，若想贴合主流可改为组六（三位不同）' });
    if (st.span <= 1 && st.pattern !== '豹子') adv.push({ k: '跨度', v: `跨度只有 ${st.span}，号码过于集中` });
    return adv;
  }

  if (st.sum < p.sumMin) adv.push({ k: '和值', v: `和值 ${st.sum} 低于主流区间 ${p.sumMin}-${p.sumMax}，整体偏小，可把 1-2 个号码换成大号` });
  else if (st.sum > p.sumMax) adv.push({ k: '和值', v: `和值 ${st.sum} 高于主流区间 ${p.sumMin}-${p.sumMax}，整体偏大，可把 1-2 个号码换成小号` });

  if (st.odd < p.oddMin || st.odd > p.oddMax) {
    adv.push({ k: '奇偶', v: `当前奇偶 ${st.odd}:${st.nums.length - st.odd}，主流是 ${p.oddMin}-${p.oddMax} 个奇数，建议调整奇偶配比` });
  }
  if (G.key !== 'kl8') {
    if (st.big < p.bigMin || st.big > p.bigMax) {
      adv.push({ k: '大小', v: `当前大小 ${st.big}:${st.nums.length - st.big}（大号 ≥${Math.ceil(G.main.max / 2)}），主流是 ${p.bigMin}-${p.bigMax} 个大号` });
    }
    if (st.span < p.spanMin || st.span > p.spanMax) {
      adv.push({ k: '跨度', v: `跨度 ${st.span}，历史主流 ${p.spanMin}-${p.spanMax}，号码分布偏${st.span < p.spanMin ? '集中' : '分散'}` });
    }
    if (st.maxRun > p.maxConsec) {
      adv.push({ k: '连号', v: `有 ${st.maxRun} 连号，历史占比仅 ${pct('consec', st.maxRun).toFixed(1)}%，建议拆开其中 1 个` });
    }
  }
  if (st.zone.some(z => z === 0) && G.main.pick >= 6) {
    adv.push({ k: '分区', v: `三区分布 ${st.zone.join('-')}，有分区空缺，历史占比仅 ${pct('zone', st.zone.join('-')).toFixed(2)}%` });
  }
  if (st.tailRepeat >= 3) {
    adv.push({ k: '同尾', v: `有 ${st.tailRepeat} 组同尾号（如 3/13/23），是常见手选套路，容易被别人同样选中` });
  }
  if (st.birthdayOnly && G.main.max >= 33) {
    adv.push({ k: '生日号', v: '全部号码在 1-31，可能与他人重号（提示项：大乐透约 54% 的真实开奖都属此类，不是必须改）' });
  }
  if (G.extra) {
    const bs = d.extra.length > 1 ? d.extra[d.extra.length - 1] - d.extra[0] : 0;
    if (p.backSpanMin != null && (bs < p.backSpanMin || bs > p.backSpanMax)) {
      adv.push({ k: G.extra.label, v: `跨度 ${bs}，历史主流 ${p.backSpanMin}-${p.backSpanMax}，建议换一个${G.extra.label}` });
    }
    const es = d.extra.reduce((a, b) => a + b, 0);
    if (d.extra.length > 1 && p.backSumMin != null && (es < p.backSumMin || es > p.backSumMax)) {
      adv.push({ k: G.extra.label + '和值', v: `和值 ${es}，历史主流 ${p.backSumMin}-${p.backSumMax}` });
    }
  }
  if (!adv.length) adv.push({ k: '结构', v: '结构各项都在历史主流区间内，无需大改，可只做小幅替换' });
  return adv;
}

/* 优化：在保留大部分原号码的前提下，逐位替换直到通过约束 */
function optimizeGroup(d, opts) {
  const G = CUR;
  if (G.key === 'pl3') {
    // 排列3：逐位微调，找到贴合分更高且满足推荐的组合
    let best = { nums: d.main.slice(), a: analyze(structureOf(d.main, G), G) };
    for (let pass = 0; pass < 3; pass++) {
      for (let pos = 0; pos < 3; pos++) {
        for (let v = 0; v <= 9; v++) {
          if (v === best.nums[pos]) continue;
          const t = best.nums.slice(); t[pos] = v;
          const st = structureOf(t, G);
          if (!valid(st, { ...opts, zoneMode: 'any' }, G)) continue;
          const a = analyze(st, G);
          if (a.score > best.a.score || (a.score === best.a.score && a.fit > best.a.fit)) best = { nums: t, a };
        }
      }
    }
    return best;
  }

  const all = Array.from({ length: G.main.max }, (_, i) => i + 1);
  const extraAll = G.extra ? Array.from({ length: G.extra.max }, (_, i) => i + 1) : [];
  let cur = d.main.slice();
  let best = { nums: cur.slice(), extra: d.extra.slice(), a: analyze(structureOf(cur, G), G) };

  const scoreOf = (nums, extra) => {
    const st = structureOf(nums, G);
    if (!valid(st, opts, G)) return null;
    const a = analyze(st, G);
    return { nums: nums.slice(), extra: extra.slice(), a };
  };

  // 贪心：先只换 1 个号，能提升就换；提到瓶颈后允许一次换 2 个，最多 8 轮
  for (let round = 0; round < 8; round++) {
    let bestStep = null;
    // 保留优先：原号码最多改动 maxChange 个
    const maxChange = best.a.score >= 50 ? 2 : 3;
    const tryStep = (cand) => {
      const keptCnt = cand.filter(v => d.main.includes(v)).length;
      if (d.main.length - keptCnt > maxChange) return;
      const r = scoreOf(cand, best.extra);
      if (!r) return;
      if (r.a.score > (bestStep ? bestStep.a.score : best.a.score) || (!bestStep && r.a.score > best.a.score)) {
        bestStep = r;
      }
    };

    // 1 号替换
    for (let i = 0; i < cur.length; i++) {
      for (const v of all) {
        if (cur.includes(v)) continue;
        const t = cur.slice(); t[i] = v; t.sort((x, y) => x - y);
        tryStep(t);
      }
    }
    // 2 号替换（只在 1 号提不动时启用，控制计算量）
    if (!bestStep) {
      for (let i = 0; i < cur.length; i++) {
        for (let j = i + 1; j < cur.length; j++) {
          for (const v1 of all) {
            if (cur.includes(v1)) continue;
            for (const v2 of all) {
              if (v2 === v1 || cur.includes(v2)) continue;
              const t = cur.slice(); t[i] = v1; t[j] = v2; t.sort((x, y) => x - y);
              tryStep(t);
            }
          }
        }
      }
    }

    if (bestStep) { best = bestStep; cur = best.nums.slice(); continue; }

    // 主号提不动了 → 试着调附加号
    if (G.extra && best.extra.length) {
      let better = null;
      for (let i = 0; i < best.extra.length; i++) {
        for (const v of extraAll) {
          if (best.extra.includes(v)) continue;
          const e = best.extra.slice(); e[i] = v; e.sort((x, y) => x - y);
          if (opts.backSpanMin != null) {
            const bs = e.length > 1 ? e[e.length - 1] - e[0] : 0;
            if (bs < opts.backSpanMin || bs > opts.backSpanMax) continue;
          }
          const st = structureOf(best.nums, G);
          const a = analyze(st, G);
          if (!better || a.score > better.a.score) better = { nums: best.nums.slice(), extra: e, a };
        }
      }
      if (better && better.a.score > best.a.score) { best = better; continue; }
    }
    break;
  }
  return best;
}

/* 渲染粘贴分析弹层 */
function openPasteModal() {
  $('#pmGame').textContent = CUR.name;
  const ph = {
    ssq: '3 8 15 22 27 31 + 09', dlt: '5 12 20 28 33 + 04 11',
    qlc: '2 7 11 16 21 25 29 + 14', kl8: '3 8 12 15 19 24 28 33 37 41 46 50 55 58 63 67 71 75 78 80',
    pl3: '3 5 8',
  }[CUR.key] || '';
  const hint = CUR.key === 'pl3'
    ? '每行一组 3 个数字（空格 / 逗号分隔都行）'
    : `每行一组：${CUR.main.label} ${CUR.main.pick} 个${CUR.extra ? ` + ${CUR.extra.label} ${CUR.extra.pick} 个` : ''}（空格、逗号、加号都行）`;

  $('#pasteBody').innerHTML = `
    <div class="paste-area">
      <div class="pa-head">
        <b>把你的号码粘贴进来</b>
        <span>${hint}</span>
      </div>
      <textarea id="pmText" rows="7" placeholder="例如：\n${ph}"></textarea>
      <div class="pa-tip">支持一次粘贴多组，每组一行。会自动识别空格 / 逗号 / 加号分隔。</div>
    </div>
    <div id="pmResult"></div>`;

  const ta = $('#pmText');
  ta.value = window.__pmLastText || '';
  ta.focus();
  window.__pmResult = null;
  $('#pasteModal').classList.add('on');
  document.body.style.overflow = 'hidden';
  $('#pasteBody').scrollTop = 0;

  if (ta.value.trim()) setTimeout(runPasteAnalyze, 60);
}

function closePasteModal() {
  $('#pasteModal').classList.remove('on');
  document.body.style.overflow = '';
}

function runPasteAnalyze() {
  const G = CUR;
  const text = $('#pmText').value;
  window.__pmLastText = text;
  if (!text.trim()) { toast('先粘贴你的号码'); return; }

  const rawGroups = parsePasted(text);
  if (!rawGroups.length) { toast('没读到数字，检查一下格式'); return; }

  const opts = { ...presetParams('recommended', G), zoneMode: 'any', avoidCrowd: false,
                 pattern: 'any', fitFloor: 0, backSpanMin: null, backSpanMax: null };

  const results = rawGroups.map((nums, idx) => {
    const d = diagnose(nums);
    if (d.error) return { idx, input: nums, error: d.error };
    const adv = adjustAdvice(d);
    const opt = optimizeGroup(d, opts);
    const before = d.a, after = opt.a;
    const beforeVals = d.main;
    const afterVals = opt.nums;
    const changed = afterVals.filter(v => !beforeVals.includes(v));
    const removed = beforeVals.filter(v => !afterVals.includes(v));
    const extraChanged = (opt.extra || []).filter(v => !(d.extra || []).includes(v));
    return { idx, input: nums, d, adv, opt, before, after, changed, removed, extraChanged,
             gain: after.score - before.score };
  });

  window.__pmResult = results;
  renderPasteResult(results);
}

function scoreArrow(before, after) {
  const g = after - before;
  const cls = g > 0 ? 'up' : g < 0 ? 'down' : 'flat';
  const sym = g > 0 ? '↑' : g < 0 ? '↓' : '→';
  return `<span class="gain ${cls}">${sym}${Math.abs(g)}</span>`;
}

function renderPasteResult(results) {
  const okList = results.filter(r => !r.error);
  const errList = results.filter(r => r.error);
  const avgBefore = okList.length ? Math.round(okList.reduce((s, r) => s + r.before.score, 0) / okList.length) : 0;
  const avgAfter = okList.length ? Math.round(okList.reduce((s, r) => s + r.after.score, 0) / okList.length) : 0;

  const sumCard = okList.length ? `
    <div class="an-card pm-sum">
      <div class="an-head"><span>体检结果 · ${okList.length} 组</span>
        <span class="verdict ${avgAfter >= avgBefore ? 'v-keep' : 'v-adjust'}">${avgBefore} → ${avgAfter} 分</span></div>
      <ul class="an-notes">
        <li>评分衡量「结构是否常见 + 是否容易被别人同样选中」，<b>不改变中奖概率</b>，概率恒为 ${CUR.jackpot}</li>
        <li>优化方式：保留你大部分号码，只替换少数与历史主流结构差距最大的号</li>
      </ul>
    </div>` : '';

  const errCard = errList.length ? `
    <div class="an-card">
      <div class="an-head"><span>格式问题 · ${errList.length} 条</span></div>
      <ul class="an-notes">${errList.map(r => `<li class="warn">第 ${r.idx + 1} 条「${r.input.join(' ')}」：${r.error}</li>`).join('')}</ul>
    </div>` : '';

  const cards = okList.map(r => {
    const G = CUR, before = r.before, after = r.after;
    const bBalls = r.d.main.map(v => ballEl(v, G.main.cls)).join('') +
      (r.d.extra.length ? `<span class="sep">|</span>` + r.d.extra.map(v => ballEl(v, G.extra.cls)).join('') : '');
    const aBalls = r.opt.nums.map(v => ballEl(v, G.main.cls)).join('') +
      ((r.opt.extra || []).length ? `<span class="sep">|</span>` + r.opt.extra.map(v => ballEl(v, G.extra.cls)).join('') : '');

    const chg = [];
    if (r.removed.length) chg.push(`去掉 ${r.removed.join('、')}`);
    if (r.changed.length) chg.push(`换成 ${r.changed.join('、')}`);
    if (r.extraChanged.length) chg.push(`${G.extra.label}调整 ${r.extraChanged.join('、')}`);
    const chgText = chg.length ? chg.join(' · ') : '无需改动，结构已经很贴合历史主流';

    return `<div class="an-card pm-card">
      <div class="an-head">
        <span>第 ${r.idx + 1} 组</span>
        <span class="verdict ${after.vclass}">${after.verdict} · ${before.score} → ${after.score} 分 ${scoreArrow(before.score, after.score)}</span>
      </div>

      <div class="pm-row">
        <div class="pm-lab">你的号码<span>贴合 ${before.score}</span></div>
        <div class="balls sm">${bBalls}</div>
      </div>
      <div class="pm-row opt">
        <div class="pm-lab">优化后<span>贴合 ${after.score}</span></div>
        <div class="balls sm">${aBalls}</div>
      </div>
      <div class="pm-chg"><b>改动：</b>${chgText}</div>

      <div class="metrics">
        ${after.dims.map((dd, k) => {
          const bd = before.dims[k];
          const bv = clamp(bd[1], 0, 1) * 100, av = clamp(dd[1], 0, 1) * 100;
          return `<div class="metric dual">
            <div class="mk"><span>${dd[0]}</span><span>${bd[2]} → ${dd[2]}</span></div>
            <div class="mbar2"><i class="b" style="width:${bv.toFixed(0)}%"></i><i class="a" style="width:${av.toFixed(0)}%"></i></div>
          </div>`;
        }).join('')}
      </div>

      <div class="pm-adv">
        <div class="pm-adv-t">逐项诊断</div>
        <ul class="an-notes">${r.adv.map(x => `<li><b>${x.k}</b>：${x.v}</li>`).join('')}</ul>
      </div>
      ${after.notes && after.notes.length ? `<ul class="an-notes pm-after">${after.notes.map(n => `<li class="${n.c || ''}">${n.t}</li>`).join('')}</ul>` : ''}
    </div>`;
  }).join('');

  $('#pmResult').innerHTML = sumCard + errCard + cards;
}

/* 复制优化结果 */
function pmCopyResult() {
  const res = window.__pmResult;
  if (!res || !res.length) { toast('先点「开始分析」'); return; }
  const lines = res.filter(r => !r.error).map(r => r.opt.nums.join(' ') + ((r.opt.extra || []).length ? ' + ' + r.opt.extra.join(' ') : ''));
  if (!lines.length) { toast('没有可复制的号码'); return; }
  copyText(lines.join('\n'), `已复制 ${lines.length} 组优化号码`);
}

/* 把优化结果直接放进结果区 */
function pmUseOptimized() {
  const res = window.__pmResult;
  if (!res || !res.length) { toast('先点「开始分析」'); return; }
  const okList = res.filter(r => !r.error);
  if (!okList.length) { toast('没有可用的优化结果'); return; }
  S.lastGen = okList.map(r => Object.assign({}, r.after, { extra: r.opt.extra || [] }))
                     .sort((x, y) => y.score - x.score);
  S.selected.clear(); S.lastGen.forEach((_, i) => S.selected.add(i));
  S.kept = []; S.keptN = 0;
  renderTickets(S.lastGen, 0, 0);
  closePasteModal();
  toast(`已放入 ${S.lastGen.length} 组优化号码`);
}


/* ---------- 分析弹层：单组 / 多组 ---------- */
function openSingle(i) {
  const a = S.lastGen[i];
  if (!a) return;
  $('#modalTitle').textContent = `第 ${i + 1} 组 · 单独分析`;
  $('#modalBody').innerHTML = analysisCard(a, i);
  openModal();
}
function openMulti() {
  const idxs = [...S.selected].sort((a, b) => a - b);
  if (!idxs.length) { toast('先勾选需要分析的号码'); return; }
  $('#modalTitle').textContent = `所选 ${idxs.length} 组 · 综合分析`;
  $('#modalBody').innerHTML = summaryCard(idxs) + idxs.map(i => analysisCard(S.lastGen[i], i)).join('');
  openModal();
}
function openModal() {
  $('#modal').classList.add('on');
  document.body.style.overflow = 'hidden';
  $('#modalBody').scrollTop = 0;
}
function closeModal() {
  $('#modal').classList.remove('on');
  document.body.style.overflow = '';
}

function summaryCard(idxs) {
  const list = idxs.map(i => S.lastGen[i]);
  const avgScore = Math.round(list.reduce((s, a) => s + a.score, 0) / list.length);
  const avgShare = list.reduce((s, a) => s + a.shareRisk, 0) / list.length;
  let overlap = 0, pairs = 0;
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    overlap += list[i].st.nums.filter(v => list[j].st.nums.includes(v)).length; pairs++;
  }
  const avgOverlap = pairs ? overlap / pairs : 0;
  let overall, ocls;
  if (avgScore >= 70 && avgShare <= 0.25) { overall = '整体建议保留'; ocls = 'v-keep'; }
  else if (avgScore >= 52) { overall = '建议微调后再用'; ocls = 'v-adjust'; }
  else { overall = '建议重新生成'; ocls = 'v-redo'; }
  return `<div class="an-card">
    <div class="an-head"><span>所选 ${list.length} 组综合</span><span class="verdict ${ocls}">${overall}</span></div>
    <div class="metrics">
      <div class="metric"><div class="mk"><span>平均贴合度</span></div><div class="mv">${avgScore} 分</div><div class="mbar"><i style="width:${avgScore}%"></i></div></div>
      <div class="metric"><div class="mk"><span>平分风险</span></div><div class="mv">${avgShare <= 0.1 ? '低' : avgShare <= 0.25 ? '中' : '高'}</div><div class="mbar"><i style="width:${(1 - avgShare) * 100}%"></i></div></div>
      <div class="metric"><div class="mk"><span>组间平均重号</span></div><div class="mv">${fmt(avgOverlap)} 个</div></div>
      <div class="metric"><div class="mk"><span>理论中奖概率</span></div><div class="mv" style="font-size:10.5px">${CUR.jackpot}</div></div>
    </div>
    <ul class="an-notes">
      <li>${avgOverlap <= 2 ? '组间重号少，覆盖面分散' : `组间重号偏多（${fmt(avgOverlap)} 个），想覆盖更多组合建议重新生成`}</li>
      <li>${avgShare <= 0.1 ? '未检出大众手选特征，平分风险低' : '存在部分大众手选特征，中奖可能与多人平分'}</li>
      <li>评分只反映结构是否常见、是否容易被他人同样选中，<b>不改变中奖概率</b></li>
    </ul>
  </div>`;
}

function analysisCard(a, i) {
  const st = a.st, G = CUR;
  const balls = st.nums.map(v => ballEl(v, G.main.cls)).join('') +
    (a.extra && a.extra.length ? `<span class="sep">|</span>` + a.extra.map(v => ballEl(v, G.extra.cls)).join('') : '');
  return `<div class="an-card">
    <div class="an-head">
      <span>第 ${i + 1} 组</span>
      <span style="display:flex;gap:4px;flex-wrap:wrap">${balls}</span>
      <span class="verdict ${a.vclass}">${a.verdict} · ${a.score} 分</span>
    </div>
    <div class="metrics">
      ${a.dims.map(d => `<div class="metric"><div class="mk"><span>${d[0]}</span><span>${d[2]}</span></div><div class="mbar"><i style="width:${(clamp(d[1], 0, 1) * 100).toFixed(0)}%"></i></div></div>`).join('')}
    </div>
    <ul class="an-notes">${a.notes.map(n => `<li class="${n.c || ''}">${n.t}</li>`).join('')}</ul>
  </div>`;
}

/* ---------- 频次 / 遗漏 / 近期 ---------- */
function barsHTML(vals, max, cls, start, avg) {
  return vals.map((v, i) => {
    const n = i + start, w = max > 0 ? (v / max * 100) : 0;
    const mark = v > avg * 1.15 ? '🔥' : v < avg * 0.85 ? '❄' : '';
    return `<div class="bar"><span class="n" style="color:var(--${cls === 'b' ? 'blue' : 'red'})">${pad(n)}</span>
      <div class="track"><div class="fill ${cls}" style="width:${w}%"></div></div>
      <span class="v">${v} <span style="opacity:.7">${mark}</span></span></div>`;
  }).join('');
}

function renderFreq() {
  const G = CUR;
  const all = Array.from({ length: G.main.max }, (_, i) => i + 1);
  const vals = all.map(v => S.STATS.mainFreq[v] || 0);
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  $('#freqRed').innerHTML = barsHTML(vals, Math.max(...vals), 'r', 1, avg);
  $('#freqHint1').textContent = `平均每号 ${avg.toFixed(1)} 次`;
  if (G.extra) {
    const ev = Array.from({ length: G.extra.max }, (_, i) => i + 1).map(v => S.STATS.extraFreq[v] || 0);
    const eavg = ev.reduce((a, b) => a + b, 0) / ev.length;
    const fw = $('#freqExtraWrap'); if (fw) fw.style.display = '';
    $('#freqBlue').innerHTML = barsHTML(ev, Math.max(...ev), 'b', 1, eavg);
    $('#freqHint2').textContent = `平均每号 ${eavg.toFixed(1)} 次`;
  } else { const fw = $('#freqExtraWrap'); if (fw) fw.style.display = 'none'; }
}

function renderOmit() {
  const G = CUR;
  const all = Array.from({ length: G.main.max }, (_, i) => i + 1);
  const vals = all.map(v => S.omit[v] ?? S.DATA.length);
  $('#omitRed').innerHTML = barsHTML(vals, Math.max(...vals), 'r', 1, vals.reduce((a, b) => a + b, 0) / vals.length);
  const ow = $('#omitExtraWrap'); if (ow) ow.style.display = G.extra ? 'none' : 'none';
}

function renderRecent() {
  $('#recentWrap').innerHTML = S.DATA.slice(-20).reverse().map(r => {
    const balls = r.main.map(v => ballEl(v, CUR.main.cls)).join('') +
      (r.extra.length ? `<span class="sep">|</span>` + r.extra.map(v => ballEl(v, CUR.extra.cls)).join('') : '');
    return `<div class="ticket">${balls}<div class="meta"><div class="sub"><span>第 ${r.code} 期</span><span>${r.date}</span></div></div></div>`;
  }).join('');
}

/* ---------- 复制 ---------- */
function ticketText(a) {
  return a.st.nums.map(pad).join(' ') + (a.extra && a.extra.length ? ' + ' + a.extra.map(pad).join(' ') : '');
}
function copyText(txt, ok) {
  if (!txt) { toast('先勾选需要复制的号码'); return; }
  const done = () => toast(ok);
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done).catch(() => fb(txt, done));
  else fb(txt, done);
}
function fb(txt, done) {
  const ta = document.createElement('textarea');
  ta.value = txt; ta.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); done(); } catch (e) { toast('复制失败'); }
  ta.remove();
}

/* ---------- 事件 ---------- */
$('#gen').onclick = doGenerate;
$('#keep').onclick = () => {
  const idxs = [...S.selected].sort((a, b) => a - b);
  if (!idxs.length) { toast('先勾选要保留的号码'); return; }
  S.kept = idxs.map(i => S.lastGen[i]);
  S.keptN = idxs[idxs.length - 1] + 1;
  setFootnote(`共 ${S.lastGen.length} 组 · 已保留 ${idxs.length} 组 · 下次生成会保留它们`);
  $$('#result .ticket').forEach(el => {
    const i = +el.dataset.i;
    el.querySelector('.badge-keep')?.remove();
    el.classList.toggle('locked', i < S.keptN);
    if (i < S.keptN) el.insertAdjacentHTML('afterbegin', '<span class="badge-keep">已保留</span>');
  });
  toast(`已锁定 ${idxs.length} 组`);
};
$('#analyzeAll').onclick = openMulti;
$('#copySel').onclick = () => {
  const idxs = [...S.selected].sort((a, b) => a - b);
  copyText(idxs.map(i => ticketText(S.lastGen[i])).join('\n'), `已复制 ${idxs.length} 组`);
};
$('#copyAll').onclick = () => {
  if (!S.lastGen.length) { toast('还没有生成号码'); return; }
  copyText(S.lastGen.map(ticketText).join('\n'), `已复制全部 ${S.lastGen.length} 组`);
};
$('#clearSel').onclick = () => {
  S.selected.clear();
  $$('#result .ticket').forEach(el => el.classList.remove('sel'));
  updateSelHint();
};
$('#count').oninput = () => { $('#vCount').textContent = $('#count').value; };
$('#fitFloor').oninput = () => { $('#vFit').textContent = $('#fitFloor').value; };
$('#maxOverlap') && ($('#maxOverlap').oninput = () => {
  const v = +$('#maxOverlap').value;
  S.maxOverlap = v;
  $('#vOv').textContent = v === 0 ? '关闭' : v;
});
$('#modalKeep').onclick = () => { $('#keep').click(); };
$('#modalCopy').onclick = () => { $('#copySel').click(); };
$$('[data-close]').forEach(b => b.onclick = closeModal);
$('#pasteBtn').onclick = openPasteModal;
$('#pmAnalyze').onclick = runPasteAnalyze;
$('#pmCopy').onclick = pmCopyResult;
$('#pmUse').onclick = pmUseOptimized;
$$('[data-pclose]').forEach(b => b.onclick = closePasteModal);
$('#pasteModal').onclick = e => { if (e.target.id === 'pasteModal') closePasteModal(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePasteModal(); });

$('#modal').onclick = e => { if (e.target.id === 'modal') closeModal(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
$$('.tab').forEach(t => {
  t.onclick = () => {
    $$('.tab').forEach(x => x.classList.remove('on'));
    t.classList.add('on');
    ['pick', 'freq', 'omit', 'recent', 'backtest'].forEach(n => {
      $('#pane-' + n).style.display = n === t.dataset.tab ? '' : 'none';
    });
  };
});


/* =========================================================
   历史回测：用当前配置 → 逐期生成 → 对照真实开奖 → 统计奖级与收支
   诚实声明：回测只能说明"生成的号码结构长什么样"，不能证明提高中奖率。
   ========================================================= */
const PRIZE_NAME = { 1: '一等奖', 2: '二等奖', 3: '三等奖', 4: '四等奖', 5: '五等奖', 6: '六等奖', 7: '七等奖', 8: '八等奖', 9: '九等奖' };
const FIXED_PRIZE = { 3: 10000, 4: 3000, 5: 300, 6: 200, 7: 100, 8: 15, 9: 5 };

function prizeLevel(h, b, G) {
  if (G.key === 'dlt') {
    if (h === 5 && b === 2) return 1; if (h === 5 && b === 1) return 2; if (h === 5) return 3;
    if (h === 4 && b === 2) return 4; if (h === 4 && b === 1) return 5; if (h === 3 && b === 2) return 6;
    if (h === 4) return 7;
    if (h === 3 && b === 1) return 8; if (h === 2 && b === 2) return 8; if (h === 0 && b === 2) return 8;
    if (h === 3) return 9; if (h === 1 && b === 2) return 9; if (h === 2 && b === 1) return 9; if (h === 0 && b === 1) return 9;
    return 0;
  }
  if (G.key === 'ssq') {
    if (h === 6 && b === 1) return 1; if (h === 6) return 2;
    if (h === 5 && b === 1) return 3; if (h === 5 || (h === 4 && b === 1)) return 4;
    if (h === 4 || (h === 3 && b === 1)) return 5;
    if (b === 1 || h === 2) return 6;
    return 0;
  }
  if (G.key === 'qlc') {
    if (h === 7 && b === 1) return 1; if (h === 7) return 2; if (h === 6 && b === 1) return 3;
    if (h === 6 || (h === 5 && b === 1)) return 4; if (h === 5 || (h === 4 && b === 1)) return 5;
    if (h === 4 || (h === 3 && b === 1)) return 6; if (b === 1) return 7;
    return 0;
  }
  return 0;
}

function runBacktest(periods) {
  const G = CUR, opts = readOpts();
  if (G.key === 'kl8' || G.key === 'pl3') {
    $('#btResult').innerHTML = `<div class="empty">${G.name} 的奖级规则较特殊，回测只支持双色球 / 大乐透 / 七乐彩</div>`;
    return;
  }
  const K = Math.min(periods || 300, S.DATA.length);
  $('#btResult').innerHTML = `<div class="empty"><span class="big">◦</span>回测中…（${K} 期 × ${opts.count} 注）</div>`;
  setTimeout(() => {
    const D = S.DATA;
    const res = {};
    let cost = 0, fixedWin = 0, notes = 0, hitMainTotal = 0, hitExtraTotal = 0;
    const rows = [];
    for (let k = 0; k < K; k++) {
      const r = D[D.length - 1 - k];
      const out = pickNumbers({ ...opts, count: opts.count }).out;
      let rowBest = 0, rowWin = 0;
      out.forEach(o => {
        const h = o.st.nums.filter(v => r.main.includes(v)).length;
        const b = (o.extra || []).filter(v => r.extra.includes(v)).length;
        const l = prizeLevel(h, b, G);
        res[l] = (res[l] || 0) + 1;
        cost += 2; notes++;
        hitMainTotal += h; hitExtraTotal += b;
        if (l) { fixedWin += FIXED_PRIZE[l] || 0; rowWin += FIXED_PRIZE[l] || 0; if (!rowBest || l < rowBest) rowBest = l; }
      });
      rows.push({ code: r.code, date: r.date, main: r.main, extra: r.extra, best: rowBest, win: rowWin });
    }
    const rate = cost ? (fixedWin / cost * 100) : 0;
    const avgH = notes ? (hitMainTotal / notes) : 0;
    const avgB = notes ? (hitExtraTotal / notes) : 0;
    const expH = G.main.pick * G.main.pick / G.main.max;
    const expB = G.extra ? (G.extra.pick * G.extra.pick / G.extra.max) : 0;
    const lv = Object.keys(res).map(Number).filter(x => x > 0).sort((a, b) => a - b);
    const hitRows = rows.filter(x => x.best > 0);
    $('#btResult').innerHTML = `
      <div class="an-card">
        <div class="an-head"><span>回测 ${K} 期 × ${opts.count} 注</span><span class="verdict ${rate >= 50 ? 'v-adjust' : 'v-redo'}">固定奖回报 ${fmt(rate)}%</span></div>
        <div class="metrics">
          <div class="metric"><div class="mk"><span>总注数</span></div><div class="mv">${notes}</div></div>
          <div class="metric"><div class="mk"><span>投入</span></div><div class="mv">${cost} 元</div></div>
          <div class="metric"><div class="mk"><span>固定奖回收</span></div><div class="mv">${fixedWin} 元</div></div>
          <div class="metric"><div class="mk"><span>平均命中</span></div><div class="mv">${fmt(avgH, 2)} + ${fmt(avgB, 2)}</div></div>
        </div>
        <ul class="an-notes">
          <li>固定奖回报率 <b>${fmt(rate)}%</b>：彩票本身是负期望设计，长期不可能靠选号盈利</li>
          <li>平均每注命中主号 ${fmt(avgH, 2)} 个（纯随机期望 ${fmt(expH, 2)}）、附加号 ${fmt(avgB, 2)} 个（期望 ${fmt(expB, 2)}）</li>
          <li>一、二等奖为浮动奖金，只单列次数、不计入金额</li>
        </ul>
      </div>
      <div class="an-card">
        <div class="an-head"><span>奖级分布</span><span>${hitRows.length} 期有过中奖</span></div>
        <div class="metrics">
          ${lv.map(l => `<div class="metric"><div class="mk"><span>${PRIZE_NAME[l]}</span><span>${FIXED_PRIZE[l] ? FIXED_PRIZE[l] + '元' : '浮动'}</span></div><div class="mv">${res[l]} 注</div><div class="mbar"><i style="width:${Math.min(100, res[l] / notes * 100 * 8)}%"></i></div></div>`).join('') || '<div class="metric"><div class="mk"><span>未中奖</span></div><div class="mv">全部未中</div></div>'}
        </div>
        <ul class="an-notes"><li>未中奖 ${res[0] || 0} 注，占 ${fmt((res[0] || 0) / notes * 100)}%</li></ul>
      </div>
      <div class="an-card">
        <div class="an-head"><span>逐期明细（最近 20 条）</span><span>${G.name}</span></div>
        <ul class="an-notes">
          ${rows.slice(0, 20).map(x => `<li>${x.code} ${x.date} 开奖 ${x.main.join(' ')}${x.extra.length ? ' + ' + x.extra.join(' ') : ''} → <b>${x.best ? PRIZE_NAME[x.best] + ' ' + x.win + '元' : '未中'}</b></li>`).join('')}
        </ul>
      </div>`;
  }, 30);
}

function bindBacktest() {
  const a = $('#btRun100'), b = $('#btRun300'), c = $('#btRunAll');
  if (a) a.onclick = () => runBacktest(100);
  if (b) b.onclick = () => runBacktest(300);
  if (c) c.onclick = () => runBacktest(S.DATA.length);
}

/* 启动 */
globalThis.__ssqBoot = boot;
bindBacktest();
boot().catch(function (e) {
  var r = document.getElementById('result');
  if (r) r.innerHTML = '<div class="empty">启动失败：' + (e && e.message ? e.message : e) + '</div>';
});
