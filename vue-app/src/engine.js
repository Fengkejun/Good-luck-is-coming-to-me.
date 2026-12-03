/* ===== 引擎：结构统计 / 评分 / 选号 / 粘贴分析 =====
 * 从原 web/engine.js 移植为 ES Module，逻辑保持一致
 */

export const S = {
  DATA: [], STATS: null, G: null, game: 'ssq',
};

/* ---------- 工具 ---------- */
export const pad = (n) => String(n).padStart(2, '0');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function uniqSorted(arr) {
  return [...new Set(arr)].sort((a, b) => a - b);
}

function weightedSample(pool, weights, k) {
  const p = pool.slice();
  const w = weights ? weights.slice() : p.map(() => 1);
  const out = [];
  /* 修正：原实现每轮重算 total、O(k·n)，且 k 接近池大小时退化为有序输出
   * （快乐8 抽 20/80 会明显偏小偏连续，导致大量候选被结构校验挡掉）。
   * 改为部分 Fisher-Yates：一次遍历，O(n)，分布均匀。 */
  if (!weights) {
    const arr = p.slice();
    const kk = Math.min(k, arr.length);
    for (let i = 0; i < kk; i++) {
      const j = i + Math.floor(Math.random() * (arr.length - i));
      [arr[i], arr[j]] = [arr[j], arr[i]];
      out.push(arr[i]);
    }
    return out;
  }
  for (let i = 0; i < k && p.length; i++) {
    const total = w.reduce((a, b) => a + b, 0);
    let r = Math.random() * total, idx = 0;
    for (let j = 0; j < p.length; j++) { r -= w[j]; if (r <= 0) { idx = j; break; } idx = j; }
    out.push(p[idx]); p.splice(idx, 1); w.splice(idx, 1);
  }
  return out;
}

function acOf(sorted) {
  const diffs = new Set();
  for (let i = 0; i < sorted.length; i++)
    for (let j = i + 1; j < sorted.length; j++) diffs.add(Math.abs(sorted[j] - sorted[i]));
  return diffs.size - (sorted.length - 1);
}

/* ---------- 数据归一化 ---------- */
export function norm(raw, key) {
  const rows = raw.slice().sort((a, b) => (a.code < b.code ? -1 : 1));
  return rows.map((r) => {
    if (key === 'ssq' || key === 'qlc')
      return { code: r.code, date: r.date, main: r.red.split(',').map(Number), extra: r.blue ? [Number(r.blue)] : [] };
    if (key === 'kl8')
      return { code: r.code, date: r.date, main: r.red.split(',').map(Number), extra: [] };
    if (key === 'dlt') {
      const n = r.nums.map(Number);
      return { code: r.code, date: r.date, main: n.slice(0, 5).sort((a, b) => a - b), extra: n.slice(5).sort((a, b) => a - b) };
    }
    if (key === 'pl3') return { code: r.code, date: r.date, main: r.nums.map(Number), extra: [] };
    return null;
  }).filter(Boolean);
}

/* ---------- 结构 ---------- */
export function structureOf(nums, G) {
  const n = nums.length, sorted = nums.slice().sort((a, b) => a - b);
  const sum = nums.reduce((a, b) => a + b, 0);
  const odd = nums.filter((v) => v % 2).length;
  const big = nums.filter((v) => v > G.main.max / 2).length;
  const span = sorted[n - 1] - sorted[0];
  const zonesN = 3;
  const zSize = Math.ceil(G.main.max / zonesN);
  const zone = Array.from({ length: zonesN }, (_, k) =>
    nums.filter((v) => v > k * zSize && v <= (k + 1) * zSize).length);
  let run = 1, maxRun = 1;
  for (let i = 1; i < n; i++) {
    if (sorted[i] === sorted[i - 1] + 1) { run++; maxRun = Math.max(maxRun, run); } else run = 1;
  }
  const tails = nums.map((v) => v % 10);
  const tailRepeat = tails.length - new Set(tails).size;
  const ac = acOf(sorted);
  const birthdayOnly = nums.every((v) => v <= 31);
  const pattern = new Set(nums).size === 1 ? '豹子' : new Set(nums).size === 2 ? '组三' : '组六';
  return { nums, sum, odd, big, span, zone, maxRun, tailRepeat, ac, birthdayOnly, pattern };
}

/* ---------- 统计 ---------- */
export function buildStats(data, G) {
  const st = { n: data.length, sum: {}, odd: {}, big: {}, span: {}, zone: {}, ac: {}, pattern: {} };
  const bump = (k, v) => { st[k][v] = (st[k][v] || 0) + 1; };
  data.forEach((d) => {
    const s = structureOf(d.main, G);
    bump('sum', s.sum); bump('odd', s.odd); bump('big', s.big);
    bump('span', s.span); bump('zone', s.zone.join('-')); bump('ac', s.ac);
    if (G.key === 'pl3') bump('pattern', s.pattern);
  });
  // 连号 / 同尾 / 后区结构分布（修复 adjustAdvice 引用 consec 桶永远为 0% 的问题）
  st.consec = {}; st.tail = {}; st.extraSum = {}; st.extraSpan = {}; st.extraOdd = {};
  data.forEach((d) => {
    const s = structureOf(d.main, G);
    bump('consec', s.maxRun); bump('tail', s.tailRepeat);
    if (d.extra && d.extra.length) {
      const e = d.extra.slice().sort((a, b) => a - b);
      bump('extraSum', e.reduce((a, b) => a + b, 0));
      bump('extraSpan', e[e.length - 1] - e[0]);
      bump('extraOdd', e.filter((v) => v % 2).length);
    }
  });
  return st;
}

/* ---------- 冷热号 / 遗漏 ---------- */
/* 只作提示，不参与硬过滤：任何「近期热」的号下一期出现概率都不变。
   近 N 期与全历史平均对比，输出 hot/cold/normal。 */
export function hotCold(data, G, N = 30) {
  const max = G.main.max;
  const all = new Array(max + 1).fill(0);
  const recent = new Array(max + 1).fill(0);
  const lastSeen = new Array(max + 1).fill(-1);
  data.forEach((d, idx) => {
    (d.main || []).forEach((v) => { all[v] = (all[v] || 0) + 1; lastSeen[v] = idx; });
  });
  data.slice(-N).forEach((d) => {
    (d.main || []).forEach((v) => { recent[v] = (recent[v] || 0) + 1; });
  });
  const totalAll = data.length * G.main.pick;
  const totalRecent = Math.min(N, data.length) * G.main.pick;
  const list = [];
  for (let v = 1; v <= max; v++) {
    const allRate = totalAll ? all[v] / totalAll : 0;
    const recentRate = totalRecent ? recent[v] / totalRecent : 0;
    const ratio = allRate > 0 ? recentRate / allRate : 0;
    const omit = lastSeen[v] < 0 ? data.length : data.length - 1 - lastSeen[v];
    const tag = ratio >= 1.6 ? 'hot' : ratio <= 0.45 ? 'cold' : 'normal';
    list.push({ v, all: all[v], recent: recent[v], ratio, omit, tag });
  }
  const hotTop = list.slice().sort((a, b) => b.recent - a.recent || b.ratio - a.ratio).slice(0, 6);
  const coldTop = list.filter((x) => x.omit > 0).sort((a, b) => b.omit - a.omit).slice(0, 6);
  return { list, hotTop, coldTop, N: Math.min(N, data.length) };
}

/* 给一组号码生成冷热提示文字（纯提示，不改号码） */
export function hotColdNote(nums, G) {
  if (!S.DATA || !S.DATA.length) return [];
  const { list } = hotCold(S.DATA, G, 30);
  const map = new Map(list.map((x) => [x.v, x]));
  const notes = [];
  const hot = nums.filter((v) => map.get(v) && map.get(v).tag === 'hot');
  const cold = nums.filter((v) => map.get(v) && map.get(v).tag === 'cold');
  if (hot.length >= 3) notes.push({ t: `含 ${hot.length} 个近 30 期的热号（${hot.join(' ')}），属大众偏好，平分风险略高`, c: 'bad' });
  if (cold.length >= 3) notes.push({ t: `含 ${cold.length} 个冷号（${cold.join(' ')}），并非更该出，只是结构上偏少见`, c: 'mid' });
  const maxOmit = nums.map((v) => map.get(v) || { omit: 0 }).reduce((m, x) => Math.max(m, x.omit), 0);
  if (maxOmit >= 25) notes.push({ t: `最长遗漏 ${maxOmit} 期，遗漏不是「该出了」，每期都是独立随机`, c: 'mid' });
  return notes;
}

/* ---------- 评分 ---------- */
function maxPct(k) { return Math.max(...Object.values(S.STATS[k])) / S.STATS.n; }
function topVal(k) {
  const e = Object.entries(S.STATS[k]).sort((a, b) => b[1] - a[1])[0];
  return Number(e[0]);
}
function nearSumPct(sum) {
  const d = S.STATS.sum, n = S.STATS.n;
  const mean = Object.entries(d).reduce((s, [k, v]) => s + Number(k) * v, 0) / n;
  let sd = 0;
  Object.entries(d).forEach(([k, v]) => { sd += (Number(k) - mean) ** 2 * v; });
  sd = Math.sqrt(sd / n);
  const z = Math.abs(sum - mean) / (sd || 1);
  return clamp(1 - z / 2.2, 0.05, 1);
}
function zoneScore(st) {
  const key = st.zone.join('-');
  if (S.STATS.zone[key]) return clamp(0.55 + (S.STATS.zone[key] / S.STATS.n) * 3, 0, 1);
  const top = Object.entries(S.STATS.zone).sort((a, b) => b[1] - a[1])[0][0].split('-').map(Number);
  const diff = st.zone.reduce((s, v, i) => s + Math.abs(v - top[i]), 0);
  return clamp(1 - diff * 0.18, 0.1, 1);
}
function acScore(st) {
  const entries = Object.entries(S.STATS.ac).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [, v]) => s + v, 0);
  let acc = 0;
  const good = new Set();
  for (const [k, v] of entries) {
    good.add(Number(k)); acc += v;
    if (acc / total >= 0.6) break;
  }
  return good.has(st.ac) ? 1 : 0.45;
}

export function analyze(st, G) {
  const n = S.STATS.n;
  const pct = (k, v) => (S.STATS[k][v] || 0) / n;
  const sumPct = nearSumPct(st.sum);
  /* 跨度和值域无关的维度：和值/跨度对快乐8（和值 500-1100）几乎没有区分度，
   * 原来参与拟合会让 fit 被和值压成 0，从而凑不出号码。按玩法裁剪。 */
  /* KL8 兜底：奇偶/大小按历史分布计算，只要落在常见区间就给高分，
   * 不再乘 zipf 因子，避免少见结构把 fit 压到阈值以下 */
  const nearCommon = (k, v) => {
    const arr = Object.entries(S.STATS[k] || {}).map(([a, b]) => [Number(a), b])
      .sort((a, b) => a[0] - b[0]);
    if (!arr.length) return 0.8;
    let acc = 0;
    for (const [val, cnt] of arr) {
      acc += cnt;
      if (val === v) return clamp(acc / n, 0.12, 1);
      if (val > v) return clamp(acc / n, 0.12, 1);
    }
    return 1;
  };
  /* 蓝球/后区结构分：蓝球不参与号码组合，但对「蓝球命中」很关键，
     之前完全没进评分，导致优化器对蓝球一无所知。 */
  const extraScore = (() => {
    if (!st.extra || !st.extra.length) return 1;
    const e = st.extra.slice().sort((a, b) => a - b);
    const esum = e.reduce((x, y) => x + y, 0);
    const espan = e[e.length - 1] - e[0];
    const eodd = e.filter((v) => v % 2).length;
    const p = (k, v) => (S.STATS[k] && S.STATS[k][v] ? S.STATS[k][v] / n : 0);
    const parts = [p('extraSum', esum), p('extraSpan', espan), p('extraOdd', eodd)].filter((v) => v > 0);
    if (!parts.length) return 0.7;
    return clamp(parts.reduce((a, b) => a + b, 0) / parts.length * 3, 0.15, 1);
  })();

  const dims = G.key === 'kl8'
    ? [
      ['奇偶结构', nearCommon('odd', st.odd), `${st.odd}:${st.nums.length - st.odd}`],
      ['大小结构', nearCommon('big', st.big), `${st.big}:${st.nums.length - st.big}`],
      ['四区分布', zoneScore(st), st.zone.join('-')],
      ['连号控制', clamp(1 - Math.max(0, st.maxRun - 3) * 0.25, 0.2, 1), `最长 ${st.maxRun} 连`],
    ]
    : [
      ['和值密度', sumPct, st.sum],
      ['奇偶结构', clamp(pct('odd', st.odd) / maxPct('odd'), 0, 1), `${st.odd}:${st.nums.length - st.odd}`],
      ['大小结构', clamp(pct('big', st.big) / maxPct('big'), 0, 1), `${st.big}:${st.nums.length - st.big}`],
      ['跨度', clamp(pct('span', st.span) * 6 + 0.3, 0, 1), st.span],
      ['三区分布', zoneScore(st), st.zone.join('-')],
      ['AC 值', acScore(st), st.ac],
    ];
  if (G.extra) dims.push(['后区结构', extraScore, st.extra && st.extra.length ? st.extra.join(' ') : '-']);
  if (G.key === 'pl3') {
    dims.length = 0;
    dims.push(
      ['和值密度', sumPct, st.sum],
      ['奇偶结构', clamp(pct('odd', st.odd) / maxPct('odd'), 0, 1), `${st.odd}:${3 - st.odd}`],
      ['号码形态', pct('pattern', st.pattern) / 0.708, st.pattern],
      ['跨度', clamp((st.span + 1) / 5, 0, 1), st.span],
    );
  }
  const fit = dims.map((d) => clamp(d[1], 0.02, 1)).reduce((a, b) => a * b, 1) ** (1 / dims.length);

  let shareRisk = 0;
  const shareNotes = [];
  // 生日号只做提示、不重罚：大乐透 35 选 5 里「5 个全在 1-31」历史占 54%，是自然分布
  if (st.birthdayOnly && G.main.max >= 33) { shareRisk += 0.12; shareNotes.push('号码全部在 1-31，属于生日号，可能与他人重号（大乐透约 54% 开奖都属此类）'); }
  if (st.tailRepeat >= 2) { shareRisk += 0.06; shareNotes.push(`同尾号 ${st.tailRepeat} 组，属于常见手选套路`); }
  if (G.key === 'pl3') {
    const s = st.nums.join('');
    if (st.pattern === '豹子') { shareRisk += 0.35; shareNotes.push('豹子号（三位相同）被大量彩民追捧，中奖必平分'); }
    if (/012|123|234|345|456|567|678|789|987|876|765|654|543|432|321|210/.test(s)) {
      shareRisk += 0.28; shareNotes.push('顺子号，是被大量人选的"幸运号"');
    }
    if (st.tailRepeat >= 1) { shareRisk += 0.1; shareNotes.push('含重复数字'); }
  } else if (st.maxRun >= 3) { shareRisk += 0.06; shareNotes.push('含 3 连号及以上，属于顺子型大众号'); }
  if (G.main.pick >= 5 && st.zone.some((z) => z === 0) && st.nums.length >= 6) {
    shareRisk += 0.08; shareNotes.push('有分区空缺，结构偏冷门');
  }
  shareRisk = clamp(shareRisk, 0, 1);

  // 去掉「稀有度 = 1-fit*0.75」这个 fit 反向量（会把标准结构全推到高分区，生成器扎堆高分）
  const raw = fit * 0.65 + (1 - shareRisk) * 0.3 + 0.05;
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
  else shareNotes.forEach((x) => notes.push({ t: x, c: 'bad' }));

  return { st, score, fit, shareRisk, verdict, vclass, notes, dims, extraScore };
}

/* ---------- 合法性 ---------- */
function valid(st, o, G) {
  if (st.sum < o.sumMin || st.sum > o.sumMax) return false;
  if (st.odd < o.oddMin || st.odd > o.oddMax) return false;
  if (G.key === 'pl3') {
    if (o.pattern && o.pattern !== 'any' && st.pattern !== o.pattern) return false;
  } else {
    if (st.big < o.bigMin || st.big > o.bigMax) return false;
    if (G.key !== 'kl8') {
      if (st.span < o.spanMin || st.span > o.spanMax) return false;
      if (o.maxConsec != null && st.maxRun > o.maxConsec) return false;
    }
    /* 四区（快乐8）用 zoneMin 控制最少非空区数，比硬性"每区非空"宽松得多 */
    if (o.zoneMin != null) {
      if (st.zone.filter((z) => z > 0).length < o.zoneMin) return false;
    } else if (o.zoneMode === 'balanced' && st.zone.some((z) => z === 0)) return false;
    if (G.key !== 'kl8') {
      // 生日号默认不硬剔除（大乐透 54% 真实开奖都是生日号），仅 avoidBirthday 时过滤；同尾门槛放宽到 3 组
      if (o.avoidBirthday && st.birthdayOnly && G.main.max >= 33) return false;
      if (o.avoidCrowd && st.tailRepeat >= 3) return false;
    }
  }
  return true;
}

/* 后区结构校验：跨度 / 和值 / 奇偶（原来后区是纯裸随机，中 1 个就有九等奖却完全没建模） */
export function extraValid(extra, o, G) {
  if (!G.extra || !extra || extra.length < 2) return true;
  const s = extra.reduce((a, b) => a + b, 0);
  const span = extra[extra.length - 1] - extra[0];
  const odd = extra.filter((v) => v % 2).length;
  if (o.backSpanMin != null && (span < o.backSpanMin || span > o.backSpanMax)) return false;
  if (o.backSumMin != null && (s < o.backSumMin || s > o.backSumMax)) return false;
  if (o.backOddMin != null && (odd < o.backOddMin || odd > o.backOddMax)) return false;
  return true;
}

/* ---------- 选号 ---------- */
export function pickNumbers(opts, seed = []) {
  const G = S.G, out = [], seen = new Set();
  const all = Array.from({ length: G.main.max }, (_, i) => i + 1);
  const extraAll = G.extra ? Array.from({ length: G.extra.max }, (_, i) => i + 1) : [];
  let tries = 0;
  const limit = 12000;
  const w = null; /* 无权重：走 Fisher-Yates 快路径，保证均匀且 O(n) */
  /* 组间去重：与已选/已保留号码的平均重号数超过上限就丢弃。
   * 上限随注数自适应：注数越多越严格留出余量，至少 1，最多 2。 */
  const pool = seed.filter((a) => a && a.st && a.st.nums);
  // 0 = 关闭；>0 = 与任意已入选号码的最多重号数上限
  const maxOv = opts.maxOverlap == null ? 0 : opts.maxOverlap;
  /* 号码池大的玩法（快乐8 80 选 20、七乐彩 30 选 7）重复 1-2 个是常态，
   * 硬限制 1 个会把候选池锁死；按池子大小自动放大 1 档 */
  const autoOv = G.main.max >= 60 ? maxOv + 2 : G.main.pick >= 7 ? maxOv + 1 : maxOv;
  const overlap = (a, nums) => {
    const set = new Set(a.st.nums);
    let same = 0;
    for (const v of nums) if (set.has(v)) same++;
    return same;
  };
  const overLimit = (nums) => {
    if (maxOv <= 0) return false;
    for (const a of pool) if (overlap(a, nums) > maxOv) return true;
    for (const b of out) if (overlap(b, nums) > maxOv) return true;
    return false;
  };
  /* 兜底：去重太严（七乐彩 7 选 7 两注最多重 1 个）时，逐步放宽上限，避免凑不满。
   * 每 25% 的尝试预算无进展，就 +1；最多放宽 2 档。 */
  let relax = 0;
  const overLimitRelaxed = (nums) => {
    if (autoOv <= 0) return false;
    const lim = autoOv + relax;
    for (const a of pool) if (overlap(a, nums) > lim) return true;
    for (const b of out) if (overlap(b, nums) > lim) return true;
    return false;
  };

  /* 蓝/后区去重：同一批内尽量不重复。
   * 规则 1：单球玩法（双色球 1 蓝）——同批内必须互不相同，直到蓝球池用完；
   * 规则 2：多球玩法（大乐透 2 个后区）——两注之间最多重 maxExtraOv（默认 1 个），
   *         且同批不出现完全相同的后区组合。 */
  const extraOvLimit = opts.maxExtraOverlap == null ? 1 : opts.maxExtraOverlap;
  const usedExtras = new Set();
  const extraBlocked = (extra) => {
    if (!G.extra || !extra.length || extraOvLimit < 0) return false;
    const ek = extra.join(',');
    if (usedExtras.has(ek)) return true;
    if (G.extra.pick === 1) return usedExtras.size < G.extra.max && usedExtras.has(ek);
    const poolEx = pool.map((a) => a.extra || []).concat(out.map((b) => b.extra || []));
    for (const ex of poolEx) {
      let same = 0;
      for (const v of extra) if (ex.includes(v)) same++;
      if (same > extraOvLimit) return true;
    }
    return false;
  };

  while (out.length < opts.count && tries < limit) {
    // 每 25% 预算无进展就放宽一档（最多 +2），保证一定能凑满
    if (tries > 0 && tries % 3000 === 0 && relax < 2) relax++;
    tries++;
    let nums;
    if (G.key === 'pl3') {
      nums = [0, 1, 2].map(() => 1 + Math.floor(Math.random() * 9));
    } else if (G.key === 'kl8') {
      /* 原实现强制每区恰好 5 个（固定 5-5-5-5），候选空间被压到约 1/190，
       * 再叠加和值/奇偶/连号/去重就凑不出 10 注。改为全局随机 20 个，
       * 分区分布交给 valid() 的 zoneMin（至少 3 区非空）把关。 */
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
      /* 先按去重规则挑，挑不出再放宽（如 10 注 × 大乐透后区 2 个，允许少量重复） */
      let picked = null;
      for (let attempt = 0; attempt < 24; attempt++) {
        const cand = uniqSorted(weightedSample(extraAll, null, G.extra.pick));
        if (cand.length < G.extra.pick) continue;
        if (!extraValid(cand, opts, G)) continue;
        if (extraBlocked(cand)) continue;
        picked = cand;
        break;
      }
      if (!picked) continue;
      extra = picked;
    }
    const key = nums.join(',') + '|' + extra.join(',');
    if (seen.has(key)) continue;
    const a = analyze(st, G);
    /* 贴合阈值：KL8 的 20 选号组合噪声大，按 40% 折算，避免凑不满组数 */
    const floor = (opts.fitFloor || 0.45) * (G.key === 'kl8' ? 0.4 : 1);
    if (a.fit < floor) continue;
    if (overLimitRelaxed(nums)) continue;
    seen.add(key);
    if (G.extra && extra.length) usedExtras.add(extra.join(','));
    out.push({ ...a, extra, key });
  }
  out.sort((a, b) => b.score - a.score);
  return { out, tries };
}

/* ---------- 粘贴解析 ---------- */
export function parsePasted(text, G) {
  const out = [];
  const lines = String(text || '').replace(/\r/g, '\n').split('\n');
  lines.forEach((raw) => {
    let line = raw.trim();
    if (!line) return;
    line = line.replace(/^(?:第\s*[0-9一二三四五六七八九十]+\s*[组注期]?)\s*[:：\-]?\s*/, '');
    line = line.replace(/^[0-9]+\s*[\.、)）]\s+/, '');
    const nums = (line.match(/\d+/g) || []).map(Number);
    if (nums.length < 2) return;
    out.push(nums);
  });
  return out;
}

export function splitGroup(nums, G) {
  const main = nums.slice(0, G.main.pick).sort((a, b) => a - b);
  const extra = nums.slice(G.main.pick, G.main.pick + (G.extra ? G.extra.pick : 0)).sort((a, b) => a - b);
  return { main, extra };
}
