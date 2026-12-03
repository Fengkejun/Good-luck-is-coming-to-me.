/* ===== 通用引擎 v2：支持 ssq / dlt / qlc / kl8 / pl3 =====
 * 说明：所有筛选基于真实开奖数据的结构统计；概率恒定，不预测号码。
 */
const S = {
  game: 'ssq', G: null, DATA: [], STATS: {},
  lastGen: [], kept: [], keptN: 0, selected: new Set(),
  hotSet: new Set(), coldSet: new Set(), maxOmit: 0, avgFreq: 0,
  maxOverlap: 0, /* 组间去重：任两注红球最多重号数，0 = 关闭 */
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const pad = n => String(n).padStart(2, '0');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- 数据加载与统计 ---------- */
async function loadGame(key) {
  S.game = key; S.G = GAMES[key];
  const raw = await fetch(`data/${S.G.file}?t=` + Date.now()).then(r => r.json());
  S.DATA = norm(raw, key);
  S.STATS = buildStats(S.DATA, S.G);
  buildPools();
  return { data: S.DATA, stats: S.STATS };
}

function norm(raw, key) {
  const rows = raw.slice().sort((a, b) => (a.code < b.code ? -1 : 1));
  return rows.map(r => {
    if (key === 'ssq') return { code: r.code, date: r.date, main: r.red.split(',').map(Number), extra: r.blue ? [Number(r.blue)] : [] };
    if (key === 'qlc') return { code: r.code, date: r.date, main: r.red.split(',').map(Number), extra: r.blue ? [Number(r.blue)] : [] };
    if (key === 'kl8') return { code: r.code, date: r.date, main: r.red.split(',').map(Number), extra: [] };
    if (key === 'dlt') { const n = r.nums.map(Number); return { code: r.code, date: r.date, main: n.slice(0, 5).sort((a, b) => a - b), extra: n.slice(5).sort((a, b) => a - b) }; }
    if (key === 'pl3') return { code: r.code, date: r.date, main: r.nums.map(Number), extra: [] };
  });
}

function acOf(nums) {
  const d = new Set();
  for (let i = 0; i < nums.length; i++) for (let j = i + 1; j < nums.length; j++) d.add(nums[j] - nums[i]);
  return d.size - (nums.length - 1);
}

function structureOf(nums, G) {
  const n = nums.length, sorted = nums.slice().sort((a, b) => a - b);
  const sum = nums.reduce((a, b) => a + b, 0);
  const odd = nums.filter(v => v % 2).length;
  const big = nums.filter(v => v > G.main.max / 2).length;
  const span = sorted[n - 1] - sorted[0];
  const zonesN = G.main.max <= 10 ? 3 : 3;
  const zSize = Math.ceil(G.main.max / zonesN);
  const zone = Array.from({ length: zonesN }, (_, k) => nums.filter(v => v > k * zSize && v <= (k + 1) * zSize).length);
  let run = 1, maxRun = 1;
  for (let i = 1; i < n; i++) { if (sorted[i] === sorted[i - 1] + 1) { run++; maxRun = Math.max(maxRun, run); } else run = 1; }
  const tails = nums.map(v => v % 10);
  const tailRepeat = tails.length - new Set(tails).size;
  const ac = acOf(sorted);
  const birthdayOnly = nums.every(v => v <= 31);
  const pattern = new Set(nums).size === 1 ? '豹子' : new Set(nums).size === 2 ? '组三' : '组六';
  return { nums, sum, odd, big, span, zone, maxRun, tailRepeat, ac, birthdayOnly, pattern };
}

function buildStats(rows, G) {
  const st = { n: rows.length, sum: {}, span: {}, odd: {}, big: {}, zone: {}, ac: {}, pattern: {} };
  const inc = (o, k) => { o[k] = (o[k] || 0) + 1; };
  const mainFreq = {}, extraFreq = {};
  rows.forEach(r => {
    const s = structureOf(r.main, G);
    inc(st.sum, s.sum); inc(st.span, s.span); inc(st.odd, s.odd); inc(st.big, s.big);
    inc(st.zone, s.zone.join('-')); inc(st.ac, s.ac); if (G.key === 'pl3') inc(st.pattern, s.pattern);
    r.main.forEach(v => inc(mainFreq, v));
    r.extra.forEach(v => inc(extraFreq, v));
  });
  st.mainFreq = mainFreq; st.extraFreq = extraFreq;
  // 连号、同尾的真实分布（之前 adjustAdvice 引用 consec 桶但没有统计，永远显示 0%）
  const runCnt = {}, tailCnt = {}, extraSum = {}, extraSpan = {}, extraOdd = {};
  rows.forEach(r => {
    const s = structureOf(r.main, G);
    inc(runCnt, s.maxRun); inc(tailCnt, s.tailRepeat);
    if (r.extra && r.extra.length) {
      const e = r.extra.slice().sort((a, b) => a - b);
      inc(extraSum, e.reduce((a, b) => a + b, 0));
      inc(extraSpan, e[e.length - 1] - e[0]);
      inc(extraOdd, e.filter(v => v % 2).length);
    }
  });
  st.consec = runCnt; st.tail = tailCnt;
  st.extraSum = extraSum; st.extraSpan = extraSpan; st.extraOdd = extraOdd;
  return st;
}

function buildPools() {
  const recent = S.DATA.slice(-60), G = S.G;
  const c = {}, ec = {};
  recent.forEach(r => { r.main.forEach(v => c[v] = (c[v] || 0) + 1); r.extra.forEach(v => ec[v] = (ec[v] || 0) + 1); });
  const all = Array.from({ length: G.main.max }, (_, i) => i + 1);
  const topN = Math.max(3, Math.round(G.main.max * 0.24));
  S.hotSet = new Set(all.slice().sort((a, b) => (c[b] || 0) - (c[a] || 0)).slice(0, topN));
  S.coldSet = new Set(all.slice().sort((a, b) => (c[a] || 0) - (c[b] || 0)).slice(0, topN));
  // 全部历史
  const tf = all.map(v => S.STATS.mainFreq[v] || 0);
  S.avgFreq = tf.reduce((a, b) => a + b, 0) / tf.length;
  S.maxFreq = Math.max(...tf); S.minFreq = Math.min(...tf);
  // 遗漏
  const omit = {};
  for (let i = S.DATA.length - 1; i >= 0; i--) {
    const gap = S.DATA.length - 1 - i;
    S.DATA[i].main.forEach(v => { if (omit[v] === undefined) omit[v] = gap; });
  }
  all.forEach(v => { if (omit[v] === undefined) omit[v] = S.DATA.length; });
  S.omit = omit;
  S.maxOmit = Math.max(...Object.values(omit));
}

/* ---------- 预设参数 ---------- */
function presetParams(presetId, G) {
  const P = {
    ssq: {
      recommended: { sumMin: 66, sumMax: 130, oddMin: 1, oddMax: 5, bigMin: 1, bigMax: 5, spanMin: 15, spanMax: 32, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: false },
      lotto_mean: { sumMin: 87, sumMax: 115, oddMin: 2, oddMax: 4, bigMin: 2, bigMax: 4, spanMin: 20, spanMax: 30, maxConsec: 2, zoneMode: 'balanced', avoidCrowd: true },
      balanced: { sumMin: 88, sumMax: 118, oddMin: 2, oddMax: 4, bigMin: 2, bigMax: 4, spanMin: 20, spanMax: 30, maxConsec: 2, zoneMode: 'balanced', avoidCrowd: false },
      wide: { sumMin: 60, sumMax: 145, oddMin: 1, oddMax: 5, bigMin: 0, bigMax: 6, spanMin: 15, spanMax: 32, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: false },
      crowd_free: { sumMin: 75, sumMax: 130, oddMin: 2, oddMax: 4, bigMin: 2, bigMax: 4, spanMin: 18, spanMax: 32, maxConsec: 2, zoneMode: 'any', avoidCrowd: true },
    },
    dlt: {
      /* 大乐透参数改为「真实开奖分位」口径（1500 期实测）：
       * 旧参数把 77% 的真实开奖挡在门外——尤其生日号过滤挡掉 54%。
       * 现在推荐档 ≈ 覆盖 86% 真实开奖，和纯随机通过率基本持平（诚实：不做预测）。 */
      recommended: { sumMin: 58, sumMax: 118, oddMin: 1, oddMax: 4, bigMin: 1, bigMax: 4, spanMin: 13, spanMax: 32, maxConsec: 3, zoneMode: 'any', avoidCrowd: false, backSpanMin: 1, backSpanMax: 10, backSumMin: 5, backSumMax: 21 },
      lotto_mean: { sumMin: 74, sumMax: 104, oddMin: 1, oddMax: 4, bigMin: 1, bigMax: 4, spanMin: 18, spanMax: 31, maxConsec: 3, zoneMode: 'any', avoidCrowd: false, backSpanMin: 1, backSpanMax: 9, backSumMin: 7, backSumMax: 19 },
      balanced: { sumMin: 66, sumMax: 110, oddMin: 1, oddMax: 4, bigMin: 2, bigMax: 3, spanMin: 16, spanMax: 32, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: false, backSpanMin: 1, backSpanMax: 9, backSumMin: 6, backSumMax: 20 },
      wide: { sumMin: 45, sumMax: 135, oddMin: 0, oddMax: 5, bigMin: 0, bigMax: 5, spanMin: 10, spanMax: 34, maxConsec: 4, zoneMode: 'any', avoidCrowd: false, backSpanMin: 1, backSpanMax: 11, backSumMin: 3, backSumMax: 23 },
      crowd_free: { sumMin: 58, sumMax: 125, oddMin: 1, oddMax: 4, bigMin: 1, bigMax: 4, spanMin: 13, spanMax: 33, maxConsec: 3, zoneMode: 'any', avoidCrowd: true, avoidBirthday: false, backSpanMin: 1, backSpanMax: 10, backSumMin: 5, backSumMax: 21 },
    },
    qlc: {
      recommended: { sumMin: 75, sumMax: 145, oddMin: 2, oddMax: 5, bigMin: 2, bigMax: 5, spanMin: 14, spanMax: 29, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: false },
      lotto_mean: { sumMin: 100, sumMax: 116, oddMin: 3, oddMax: 4, bigMin: 3, bigMax: 4, spanMin: 22, spanMax: 29, maxConsec: 3, zoneMode: 'any', avoidCrowd: true },
      balanced: { sumMin: 98, sumMax: 118, oddMin: 3, oddMax: 4, bigMin: 3, bigMax: 4, spanMin: 18, spanMax: 29, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: false },
      wide: { sumMin: 75, sumMax: 140, oddMin: 2, oddMax: 5, bigMin: 2, bigMax: 5, spanMin: 18, spanMax: 29, maxConsec: 4, zoneMode: 'any', avoidCrowd: false },
      crowd_free: { sumMin: 90, sumMax: 126, oddMin: 3, oddMax: 5, bigMin: 3, bigMax: 5, spanMin: 20, spanMax: 29, maxConsec: 3, zoneMode: 'any', avoidCrowd: true },
    },
    kl8: {
      recommended: { sumMin: 620, sumMax: 1000, oddMin: 6, oddMax: 14, bigMin: 6, bigMax: 14, spanMin: 40, spanMax: 79, maxConsec: 4, zoneMin: 3, avoidCrowd: false },
      lotto_mean: { sumMin: 760, sumMax: 860, oddMin: 8, oddMax: 12, bigMin: 8, bigMax: 12, spanMin: 55, spanMax: 78, maxConsec: 4, zoneMin: 3, avoidCrowd: false },
      balanced: { sumMin: 730, sumMax: 890, oddMin: 7, oddMax: 13, bigMin: 7, bigMax: 13, spanMin: 50, spanMax: 79, maxConsec: 4, zoneMin: 4, avoidCrowd: false },
      wide: { sumMin: 550, sumMax: 1080, oddMin: 4, oddMax: 16, bigMin: 4, bigMax: 16, spanMin: 30, spanMax: 79, maxConsec: 6, zoneMin: 2, avoidCrowd: false },
      crowd_free: { sumMin: 740, sumMax: 900, oddMin: 7, oddMax: 13, bigMin: 8, bigMax: 14, spanMin: 55, spanMax: 79, maxConsec: 4, zoneMin: 3, avoidCrowd: false },
    },
    pl3: {
      recommended: { sumMin: 8, sumMax: 18, oddMin: 1, oddMax: 2, pattern: '组六', avoidCrowd: true },
      lotto_mean: { sumMin: 12, sumMax: 16, oddMin: 1, oddMax: 2, pattern: '组六', avoidCrowd: true },
      balanced: { sumMin: 10, sumMax: 17, oddMin: 1, oddMax: 2, pattern: '组六', avoidCrowd: true },
      wide: { sumMin: 6, sumMax: 22, oddMin: 0, oddMax: 3, pattern: 'any', avoidCrowd: false },
      crowd_free: { sumMin: 8, sumMax: 18, oddMin: 1, oddMax: 2, pattern: '组六', avoidCrowd: true },
    },
  };
  return { ...(P[G.key][presetId] || P[G.key].recommended) };
}

/* ---------- 打分 ---------- */
function analyze(st, G) {
  const n = S.STATS.n;
  const pct = (k, v) => (S.STATS[k][v] || 0) / n;
  const sumPct = nearSumPct(st.sum, G);
  const dims = [
    ['和值密度', sumPct, st.sum],
    ['奇偶结构', clamp(pct('odd', st.odd) / maxPct('odd'), 0, 1), `${st.odd}:${st.nums.length - st.odd}`],
    ['大小结构', clamp(pct('big', st.big) / maxPct('big'), 0, 1), `${st.big}:${st.nums.length - st.big}`],
    ['跨度', clamp(pct('span', st.span) * 6 + 0.3, 0, 1), st.span],
    ['三区分布', zoneScore(st, G), st.zone.join('-')],
    ['AC 值', acScore(st), st.ac],
  ];
  if (G.key === 'pl3') {
    dims.length = 0;
    dims.push(['和值密度', sumPct, st.sum], ['奇偶结构', clamp(pct('odd', st.odd) / maxPct('odd'), 0, 1), `${st.odd}:${3 - st.odd}`],
      ['号码形态', pct('pattern', st.pattern) / 0.708, st.pattern], ['跨度', clamp((st.span + 1) / 5, 0, 1), st.span]);
  }
  const fit = dims.map(d => clamp(d[1], 0.02, 1)).reduce((a, b) => a * b, 1) ** (1 / dims.length);

  let shareRisk = 0; const shareNotes = [];
  if (st.birthdayOnly && G.main.max >= 33) { shareRisk += 0.3; shareNotes.push('号码全部在 1-31，属于生日号，可能与他人重号'); }
  /* 生日号只做提示、不重罚：大乐透 35 选 5 里「5 个全在 1-31」历史占比 54%，
     属于自然分布而非异常特征，过度惩罚会把真实开奖的常见形态全判为"差"。 */
  if (st.tailRepeat >= 2) { shareRisk += 0.06; shareNotes.push(`同尾号 ${st.tailRepeat} 组，属于常见手选套路`); }
  if (G.key === 'pl3') {
    const s = st.nums.join('');
    if (st.pattern === '豹子') { shareRisk += 0.35; shareNotes.push('豹子号（三位相同）被大量彩民追捧，中奖必平分'); }
    if (/012|123|234|345|456|567|678|789|987|876|765|654|543|432|321|210/.test(s)) { shareRisk += 0.28; shareNotes.push('顺子号，是被大量人选的"幸运号"'); }
    if (st.tailRepeat >= 1) { shareRisk += 0.1; shareNotes.push('含重复数字'); }
  } else if (st.maxRun >= 3) { shareRisk += 0.06; shareNotes.push('含 3 连号及以上，属于顺子型大众号'); }
  if (G.main.pick >= 5 && st.zone.some(z => z === 0) && st.nums.length >= 6) { shareRisk += 0.08; shareNotes.push('有分区空缺，结构偏冷门'); }
  shareRisk = clamp(shareRisk, 0, 1);

  /* 分数 = 结构贴合 65% + 平分风险 30% + 固定 5。
     去掉原「稀有度 = 1-fit*0.75」项：它是 fit 的反向线性项，等价于把贴合权重重设为 0.475，
     还会把「结构越标准分越高」放大成生成器扎堆高分（贴合 85-90 却零命中）。 */
  const raw = fit * 0.65 + (1 - shareRisk) * 0.30 + 0.05;
  const score = Math.round(clamp(raw, 0, 1) * 100);

  let verdict, vclass;
  if (fit >= 0.7 && shareRisk <= 0.2) { verdict = '建议保留'; vclass = 'v-keep'; }
  else if (fit >= 0.5) { verdict = '可微调'; vclass = 'v-adjust'; }
  else { verdict = '建议重生成'; vclass = 'v-redo'; }

  const notes = [];
  if (sumPct >= 0.6) notes.push({ t: `和值 ${st.sum} 落在历史密集区间`, c: 'good' });
  else if (sumPct <= 0.2) notes.push({ t: `和值 ${st.sum} 偏极端，历史占比低`, c: 'bad' });
  else notes.push({ t: `和值 ${st.sum} 处于中段` });
  const oddTop = topVal('odd');
  if (st.odd === oddTop) notes.push({ t: `奇偶 ${st.odd}:${st.nums.length - st.odd}，是历史最常见结构`, c: 'good' });
  else notes.push({ t: `奇偶 ${st.odd}:${st.nums.length - st.odd}，历史占比 ${(pct('odd', st.odd) * 100).toFixed(1)}%` });
  notes.push({ t: `三区分布 ${st.zone.join('-')}，历史占比 ${(pct('zone', st.zone.join('-')) * 100).toFixed(2)}%` });
  notes.push({ t: `跨度 ${st.span} · AC 值 ${st.ac}（离散度）` });
  if (st.maxRun <= 2) notes.push({ t: '连号控制在 2 以内', c: 'good' });
  if (!shareNotes.length) notes.push({ t: '未检出大众手选特征，平分风险低', c: 'good' });
  else shareNotes.forEach(x => notes.push({ t: x, c: 'bad' }));

  return { st, score, fit, shareRisk, verdict, vclass, notes, dims };
}

/* 三区分布：与历史最常见分布比较，完全一致=1，差 1 个位次=0.8，差 2 个=0.6... */
function zoneScore(st, G) {
  const key = st.zone.join('-');
  if (S.STATS.zone[key]) return clamp(0.55 + (S.STATS.zone[key] / S.STATS.n) * 3, 0, 1);
  const top = Object.entries(S.STATS.zone).sort((a, b) => b[1] - a[1])[0][0].split('-').map(Number);
  const diff = st.zone.reduce((s, v, i) => s + Math.abs(v - top[i]), 0);
  return clamp(1 - diff * 0.18, 0.1, 1);
}
/* AC 值：落在历史主流区间（占比前 60% 的值）得高分 */
function acScore(st) {
  const entries = Object.entries(S.STATS.ac).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [, v]) => s + v, 0);
  let acc = 0; const good = new Set();
  for (const [k, v] of entries) { good.add(Number(k)); acc += v; if (acc / total >= 0.6) break; }
  return good.has(st.ac) ? 1 : 0.45;
}

function maxPct(k) { return Math.max(...Object.values(S.STATS[k])) / S.STATS.n; }
function topVal(k) { const e = Object.entries(S.STATS[k]).sort((a, b) => b[1] - a[1])[0]; return Number(e[0]); }
function nearSumPct(sum, G) {
  const d = S.STATS.sum, n = S.STATS.n;
  const mean = Object.entries(d).reduce((s, [k, v]) => s + Number(k) * v, 0) / n;
  let sd = 0; Object.entries(d).forEach(([k, v]) => sd += (Number(k) - mean) ** 2 * v); sd = Math.sqrt(sd / n);
  const z = Math.abs(sum - mean) / (sd || 1);
  return clamp(1 - z / 2.2, 0.05, 1);
}

/* ---------- 生成 ---------- */
function pickNumbers(opts, seed = []) {
  const G = S.G, out = [], seen = new Set();
  const all = Array.from({ length: G.main.max }, (_, i) => i + 1);
  const extraAll = G.extra ? Array.from({ length: G.extra.max }, (_, i) => i + 1) : [];
  let tries = 0, limit = 12000;
  const w = null; /* 无权重 → weightedSample 走 Fisher-Yates 快路径 */
  /* 组间去重 + 号码池自适应（与 Vue 版一致） */
  const pool = seed.filter(a => a && a.st && a.st.nums);
  const maxOv = opts.maxOverlap == null ? 1 : opts.maxOverlap;
  const autoOv = G.main.max >= 60 ? maxOv + 2 : G.main.pick >= 7 ? maxOv + 1 : maxOv;
  let relax = 0;
  const overlap = (a, nums) => { const st = new Set(a.st.nums); let c = 0; for (const v of nums) if (st.has(v)) c++; return c; };
  const overLimit = nums => {
    if (autoOv <= 0) return false;
    const lim = autoOv + relax;
    for (const a of pool) if (overlap(a, nums) > lim) return true;
    for (const b of out) if (overlap(b, nums) > lim) return true;
    return false;
  };
  /* 蓝球/后区去重 */
  const extraOvLimit = opts.maxExtraOverlap == null ? 1 : opts.maxExtraOverlap;
  const usedExtras = new Set();
  const extraBlocked = extra => {
    if (!G.extra || !extra.length || extraOvLimit < 0) return false;
    const ek = extra.join(',');
    if (usedExtras.has(ek)) return true;
    if (G.extra.pick === 1) return false;
    const poolEx = pool.map(a => a.extra || []).concat(out.map(b => b.extra || []));
    for (const ex of poolEx) {
      let c = 0; for (const v of extra) if (ex.includes(v)) c++;
      if (c > extraOvLimit) return true;
    }
    return false;
  };

  while (out.length < opts.count && tries < limit) {
    if (tries > 0 && tries % 3000 === 0 && relax < 2) relax++;
    tries++;
    let nums;
    if (G.key === 'pl3') {
      nums = [0, 1, 2].map(() => 1 + Math.floor(Math.random() * 9));
    } else if (G.key === 'kl8') {
      // 快乐8：全局随机 20 个，分区交给 zoneMin 校验（原固定 5-5-5-5 空间过小）
      nums = uniqSorted(weightedSample(all, w, G.main.pick));
      if (nums.length < G.main.pick) continue;
    } else {
      nums = uniqSorted(weightedSample(all, w, G.main.pick));
      if (nums.length < G.main.pick) continue;
    }
    const st = structureOf(nums, G);
    if (!valid(st, opts, G)) continue;

    let extra = [];
    if (G.extra) {
      let picked = null;
      for (let k = 0; k < 24; k++) {
        const cand = uniqSorted(weightedSample(extraAll, null, G.extra.pick));
        if (cand.length < G.extra.pick) continue;
        if (!extraValid(cand, opts, G)) continue;
        if (extraBlocked(cand)) continue;
        picked = cand; break;
      }
      if (!picked) continue;
      extra = picked;
    }
    const key = nums.join(',') + '|' + extra.join(',');
    if (seen.has(key)) continue;
    const a = analyze(st, G);
    if (a.fit < (opts.fitFloor || 0.45) * (G.key === 'kl8' ? 0.4 : 1)) continue;
    if (overLimit(nums)) continue;
    seen.add(key);
    if (G.extra && extra.length) usedExtras.add(extra.join(','));
    out.push({ ...a, extra });
  }
  out.sort((a, b) => b.score - a.score);
  return { out, tries };
}

/* 后区结构校验：跨度 / 和值 / 奇偶，全部按真实开奖分布设定 */
function extraValid(extra, o, G) {
  if (!G.extra || !extra.length) return true;
  if (extra.length < 2) return true;
  const s = extra.reduce((a, b) => a + b, 0);
  const span = extra[extra.length - 1] - extra[0];
  const odd = extra.filter(v => v % 2).length;
  if (o.backSpanMin != null && (span < o.backSpanMin || span > o.backSpanMax)) return false;
  if (o.backSumMin != null && (s < o.backSumMin || s > o.backSumMax)) return false;
  if (o.backOddMin != null && (odd < o.backOddMin || odd > o.backOddMax)) return false;
  return true;
}

function valid(st, o, G) {
  const n = st.nums.length;
  if (st.sum < o.sumMin || st.sum > o.sumMax) return false;
  if (st.odd < o.oddMin || st.odd > o.oddMax) return false;
  if (G.key === 'pl3') {
    if (o.pattern !== 'any' && st.pattern !== o.pattern) return false;
  } else {
    if (st.big < o.bigMin || st.big > o.bigMax) return false;
    if (G.key !== 'kl8') {
      if (st.span < o.spanMin || st.span > o.spanMax) return false;
      if (st.maxRun > o.maxConsec) return false;
    }
    /* 四区（快乐8）用 zoneMin 控制最少非空区数，避免固定 5-5-5-5 锁死候选空间 */
    if (o.zoneMin != null) {
      if (st.zone.filter(z => z > 0).length < o.zoneMin) return false;
    } else if (o.zoneMode === 'balanced' && st.zone.some(z => z === 0)) return false;
    // 快乐8 单期开 20 个号，同尾必然大量重复，不做同尾判定
    if (G.key !== 'kl8') {
      /* 生日号默认不再硬剔除（大乐透 54% 真实开奖都是"生日号"，剔了等于剔掉主流形态），
         只在预设显式开启 avoidBirthday 时才过滤；同尾门槛放宽到 3 组。 */
      if (o.avoidBirthday && st.birthdayOnly && G.main.max >= 33) return false;
      if (o.avoidCrowd && st.tailRepeat >= 3) return false;
    }
  }
  return true;
}
