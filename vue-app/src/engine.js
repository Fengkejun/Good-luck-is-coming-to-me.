/* ===== 核心选号与结构分析引擎（Crypto CSPRNG + 全 8 彩种支持） ===== */
import { cryptoInt, cryptoFloat, cryptoSampleFromPool, cryptoSampleDigits } from './cryptoRandom.js';

export const S = {
  DATA: [], STATS: null, G: null, game: 'ssq',
};

export const pad = (n) => String(n).padStart(2, '0');
export const fmtBall = (n, G) => (G && G.type === 'digit' && G.main.max <= 9 ? String(n) : pad(n));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function uniqSorted(arr) {
  return [...new Set(arr)].sort((a, b) => a - b);
}

function weightedSample(pool, weights, k) {
  if (!weights) return cryptoSampleFromPool(pool, k);
  const p = pool.slice();
  const w = weights.slice();
  const out = [];
  for (let i = 0; i < k && p.length; i++) {
    const total = w.reduce((a, b) => a + b, 0);
    let r = cryptoFloat() * total;
    let idx = 0;
    for (let j = 0; j < p.length; j++) {
      r -= w[j];
      if (r <= 0) { idx = j; break; }
      idx = j;
    }
    out.push(p[idx]);
    p.splice(idx, 1);
    w.splice(idx, 1);
  }
  return out;
}

function acOf(sorted) {
  const diffs = new Set();
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) diffs.add(Math.abs(sorted[j] - sorted[i]));
  }
  return Math.max(0, diffs.size - (sorted.length - 1));
}

/* ---------- 数据归一化（8 彩种统一结构） ---------- */
export function norm(raw, key) {
  const codeNum = (c) => Number(String(c || '').replace(/[^\d]/g, '')) || 0;
  const rows = (raw || []).slice().sort((a, b) => codeNum(a.code) - codeNum(b.code));
  return rows.map((r) => {
    if (key === 'ssq' || key === 'qlc') {
      return {
        code: String(r.code),
        date: String(r.date).slice(0, 10),
        main: String(r.red || '').split(',').map(Number).filter((x) => !Number.isNaN(x)),
        extra: r.blue ? [Number(r.blue)] : [],
      };
    }
    if (key === 'kl8') {
      return {
        code: String(r.code),
        date: String(r.date).slice(0, 10),
        main: String(r.red || '').split(',').map(Number).filter((x) => !Number.isNaN(x)),
        extra: [],
      };
    }
    if (key === 'dlt') {
      const n = (r.nums || []).map(Number);
      return {
        code: String(r.code),
        date: String(r.date).slice(0, 10),
        main: n.slice(0, 5).sort((a, b) => a - b),
        extra: n.slice(5, 7).sort((a, b) => a - b),
      };
    }
    if (key === 'qxc') {
      const n = (r.nums || []).map(Number);
      return {
        code: String(r.code),
        date: String(r.date).slice(0, 10),
        main: n.slice(0, 6),
        extra: n.slice(6, 7),
      };
    }
    if (key === 'fc3d' || key === 'pl3' || key === 'pl5') {
      const n = Array.isArray(r.nums)
        ? r.nums.map(Number)
        : String(r.red || '').split(',').map(Number);
      return {
        code: String(r.code),
        date: String(r.date).slice(0, 10),
        main: n.filter((x) => !Number.isNaN(x)),
        extra: [],
      };
    }
    return null;
  }).filter((r) => r && r.main.length);
}

/* ---------- 结构统计 ---------- */
export function structureOf(nums, G) {
  const n = nums.length;
  const sorted = nums.slice().sort((a, b) => a - b);
  const sum = nums.reduce((a, b) => a + b, 0);
  const odd = nums.filter((v) => v % 2 !== 0).length;
  const bigLine = G.type === 'digit' ? Math.floor(G.main.max / 2) : G.main.max / 2;
  const big = nums.filter((v) => v > bigLine).length;
  const span = n ? sorted[n - 1] - sorted[0] : 0;

  const zonesN = G.key === 'kl8' ? 4 : 3;
  const minVal = G.main.min != null ? G.main.min : 1;
  const rangeSpan = G.main.max - minVal + 1;
  const zSize = Math.ceil(rangeSpan / zonesN);
  const zone = Array.from({ length: zonesN }, (_, k) =>
    nums.filter((v) => v >= minVal + k * zSize && v < minVal + (k + 1) * zSize).length);

  let run = 1;
  let maxRun = n ? 1 : 0;
  for (let i = 1; i < n; i++) {
    if (sorted[i] === sorted[i - 1] + 1) {
      run++;
      maxRun = Math.max(maxRun, run);
    } else if (sorted[i] !== sorted[i - 1]) {
      run = 1;
    }
  }

  const tails = nums.map((v) => v % 10);
  const tailRepeat = tails.length - new Set(tails).size;
  const ac = n >= 2 ? acOf(sorted) : 0;
  const birthdayOnly = nums.every((v) => v >= 1 && v <= 31);
  const uniqCnt = new Set(nums).size;
  const pattern = n === 3
    ? (uniqCnt === 1 ? '豹子' : uniqCnt === 2 ? '组三' : '组六')
    : `${uniqCnt}异`;

  return { nums, sum, odd, big, span, zone, maxRun, tailRepeat, ac, birthdayOnly, pattern };
}

/* ---------- 历史统计 ---------- */
export function buildStats(data, G) {
  const st = {
    n: data.length,
    sum: {}, odd: {}, big: {}, span: {}, zone: {}, ac: {}, pattern: {},
    consec: {}, tail: {}, extraSum: {}, extraSpan: {}, extraOdd: {},
  };
  const bump = (k, v) => { st[k][v] = (st[k][v] || 0) + 1; };
  data.forEach((d) => {
    const s = structureOf(d.main, G);
    bump('sum', s.sum); bump('odd', s.odd); bump('big', s.big);
    bump('span', s.span); bump('zone', s.zone.join('-')); bump('ac', s.ac);
    bump('consec', s.maxRun); bump('tail', s.tailRepeat);
    if (G.key === 'pl3' || G.key === 'fc3d') bump('pattern', s.pattern);
    if (d.extra && d.extra.length) {
      const e = d.extra.slice().sort((a, b) => a - b);
      bump('extraSum', e.reduce((a, b) => a + b, 0));
      bump('extraSpan', e[e.length - 1] - e[0]);
      bump('extraOdd', e.filter((v) => v % 2 !== 0).length);
    }
  });
  return st;
}

/* ---------- 冷热号 / 遗漏 ---------- */
export function hotCold(data, G, N = 30) {
  const minV = G.main.min != null ? G.main.min : 1;
  const maxV = G.main.max;
  const all = new Map();
  const recent = new Map();
  const lastSeen = new Map();
  for (let v = minV; v <= maxV; v++) {
    all.set(v, 0); recent.set(v, 0); lastSeen.set(v, -1);
  }
  data.forEach((d, idx) => {
    (d.main || []).forEach((v) => {
      if (all.has(v)) { all.set(v, all.get(v) + 1); lastSeen.set(v, idx); }
    });
  });
  data.slice(-N).forEach((d) => {
    (d.main || []).forEach((v) => {
      if (recent.has(v)) recent.set(v, recent.get(v) + 1);
    });
  });
  const drawPick = G.main.drawPick || G.main.pick;
  const totalAll = data.length * drawPick;
  const totalRecent = Math.min(N, data.length) * drawPick;
  const list = [];
  for (let v = minV; v <= maxV; v++) {
    const a = all.get(v) || 0;
    const rc = recent.get(v) || 0;
    const allRate = totalAll ? a / totalAll : 0;
    const recentRate = totalRecent ? rc / totalRecent : 0;
    const ratio = allRate > 0 ? recentRate / allRate : 0;
    const omit = lastSeen.get(v) < 0 ? data.length : data.length - 1 - lastSeen.get(v);
    const tag = ratio >= 1.6 ? 'hot' : ratio <= 0.45 ? 'cold' : 'normal';
    list.push({ v, all: a, recent: rc, ratio, omit, tag });
  }
  const hotTop = list.slice().sort((a, b) => b.recent - a.recent || b.ratio - a.ratio).slice(0, 6);
  const coldTop = list.filter((x) => x.omit > 0).sort((a, b) => b.omit - a.omit).slice(0, 6);
  return { list, hotTop, coldTop, N: Math.min(N, data.length) };
}

export function hotColdNote(nums, G) {
  if (!S.DATA || !S.DATA.length) return [];
  const { list } = hotCold(S.DATA, G, 30);
  const map = new Map(list.map((x) => [x.v, x]));
  const notes = [];
  const hot = nums.filter((v) => map.get(v) && map.get(v).tag === 'hot');
  const cold = nums.filter((v) => map.get(v) && map.get(v).tag === 'cold');
  if (hot.length >= 3) notes.push({ t: `含 ${hot.length} 个近 30 期热号（${hot.join(' ')}），属大众偏好，平分风险略高`, c: 'bad' });
  if (cold.length >= 3) notes.push({ t: `含 ${cold.length} 个冷号（${cold.join(' ')}），并非更该出，仅结构偏少见`, c: 'mid' });
  const maxOmit = nums.map((v) => map.get(v) || { omit: 0 }).reduce((m, x) => Math.max(m, x.omit), 0);
  if (maxOmit >= 25) notes.push({ t: `最长遗漏 ${maxOmit} 期，遗漏不是「该出了」，每期都是独立随机`, c: 'mid' });
  return notes;
}

/* ---------- 评分 ---------- */
function maxPct(k) {
  const vals = Object.values(S.STATS[k] || {});
  return vals.length ? Math.max(...vals) / Math.max(1, S.STATS.n) : 1;
}
function topVal(k) {
  const e = Object.entries(S.STATS[k] || {}).sort((a, b) => b[1] - a[1])[0];
  return e ? Number(e[0]) : 0;
}
function nearSumPct(sum, scale = 1) {
  const d = S.STATS.sum;
  const n = Math.max(1, S.STATS.n);
  const mean = (Object.entries(d).reduce((s, [k, v]) => s + Number(k) * v, 0) / n) * scale;
  let sd = 0;
  Object.entries(d).forEach(([k, v]) => { sd += (Number(k) * scale - mean) ** 2 * v; });
  sd = Math.sqrt(sd / n);
  const z = Math.abs(sum - mean) / (sd || 1);
  return clamp(1 - z / 2.2, 0.05, 1);
}
function zoneScore(st) {
  const key = st.zone.join('-');
  if (S.STATS.zone[key]) return clamp(0.55 + (S.STATS.zone[key] / Math.max(1, S.STATS.n)) * 3, 0, 1);
  const entries = Object.entries(S.STATS.zone).sort((a, b) => b[1] - a[1]);
  if (!entries.length) return 0.7;
  const top = entries[0][0].split('-').map(Number);
  if (top.length !== st.zone.length) return 0.75;
  const sumCur = st.zone.reduce((a, b) => a + b, 0) || 1;
  const sumTop = top.reduce((a, b) => a + b, 0) || 1;
  const diff = st.zone.reduce((s, v, i) => s + Math.abs(v / sumCur - top[i] / sumTop), 0);
  return clamp(1 - diff * 0.9, 0.15, 1);
}
function acScore(st) {
  const entries = Object.entries(S.STATS.ac).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [, v]) => s + v, 0);
  let acc = 0;
  const good = new Set();
  for (const [k, v] of entries) {
    good.add(Number(k));
    acc += v;
    if (acc / Math.max(1, total) >= 0.6) break;
  }
  return good.has(st.ac) ? 1 : 0.45;
}

export function analyze(st, G) {
  const n = Math.max(1, S.STATS ? S.STATS.n : 1);
  const pct = (k, v) => (S.STATS && S.STATS[k] && S.STATS[k][v] ? S.STATS[k][v] / n : 0);
  const kl8Scale = G.key === 'kl8' ? st.nums.length / 20 : 1;
  const sumPct = nearSumPct(st.sum, kl8Scale);

  const extraScore = (() => {
    if (!st.extra || !st.extra.length) return 1;
    const e = st.extra.slice().sort((a, b) => a - b);
    const esum = e.reduce((x, y) => x + y, 0);
    const espan = e[e.length - 1] - e[0];
    const eodd = e.filter((v) => v % 2 !== 0).length;
    const p = (k, v) => (S.STATS && S.STATS[k] && S.STATS[k][v] ? S.STATS[k][v] / n : 0);
    const parts = [p('extraSum', esum), p('extraSpan', espan), p('extraOdd', eodd)].filter((v) => v > 0);
    if (!parts.length) return 0.72;
    return clamp((parts.reduce((a, b) => a + b, 0) / parts.length) * 3, 0.2, 1);
  })();

  let dims = [];
  if (G.key === 'kl8') {
    const ratioOdd = st.nums.length ? st.odd / st.nums.length : 0.5;
    const ratioBig = st.nums.length ? st.big / st.nums.length : 0.5;
    const nonEmpty = st.zone.filter((z) => z > 0).length;
    dims = [
      ['和值中心', sumPct, st.sum],
      ['奇偶均衡', clamp(1 - Math.abs(ratioOdd - 0.5) * 2.2, 0.2, 1), `${st.odd}:${st.nums.length - st.odd}`],
      ['大小均衡', clamp(1 - Math.abs(ratioBig - 0.5) * 2.2, 0.2, 1), `${st.big}:${st.nums.length - st.big}`],
      ['四区覆盖', clamp(nonEmpty / Math.min(4, Math.max(1, st.nums.length)), 0.25, 1), st.zone.join('-')],
      ['连号控制', clamp(1 - Math.max(0, st.maxRun - 3) * 0.25, 0.2, 1), `最长 ${st.maxRun} 连`],
    ];
  } else if (G.key === 'pl3' || G.key === 'fc3d') {
    dims = [
      ['和值密度', sumPct, st.sum],
      ['奇偶结构', clamp(pct('odd', st.odd) / maxPct('odd'), 0.1, 1), `${st.odd}:${3 - st.odd}`],
      ['号码形态', clamp(pct('pattern', st.pattern) / 0.72, 0.15, 1), st.pattern],
      ['跨度', clamp((st.span + 1) / 6, 0.15, 1), st.span],
    ];
  } else if (G.key === 'pl5' || G.key === 'qxc') {
    dims = [
      ['和值密度', sumPct, st.sum],
      ['奇偶结构', clamp(pct('odd', st.odd) / maxPct('odd'), 0.1, 1), `${st.odd}:${st.nums.length - st.odd}`],
      ['大小结构', clamp(pct('big', st.big) / maxPct('big'), 0.1, 1), `${st.big}:${st.nums.length - st.big}`],
      ['跨度', clamp(pct('span', st.span) * 5 + 0.35, 0.15, 1), st.span],
      ['不同数字', clamp(new Set(st.nums).size / st.nums.length, 0.2, 1), `${new Set(st.nums).size} 个`],
    ];
    if (G.extra) dims.push(['末位特码', extraScore, st.extra && st.extra.length ? String(st.extra[0]) : '-']);
  } else {
    dims = [
      ['和值密度', sumPct, st.sum],
      ['奇偶结构', clamp(pct('odd', st.odd) / maxPct('odd'), 0, 1), `${st.odd}:${st.nums.length - st.odd}`],
      ['大小结构', clamp(pct('big', st.big) / maxPct('big'), 0, 1), `${st.big}:${st.nums.length - st.big}`],
      ['跨度', clamp(pct('span', st.span) * 6 + 0.3, 0, 1), st.span],
      ['三区分布', zoneScore(st), st.zone.join('-')],
      ['AC 值', acScore(st), st.ac],
    ];
    if (G.extra) dims.push(['后区结构', extraScore, st.extra && st.extra.length ? st.extra.map(pad).join(' ') : '-']);
  }

  const fit = dims.map((d) => clamp(d[1], 0.02, 1)).reduce((a, b) => a * b, 1) ** (1 / dims.length);

  let shareRisk = 0;
  const shareNotes = [];
  if (G.type === 'combo') {
    if (st.birthdayOnly && G.main.max >= 33) {
      shareRisk += 0.12;
      shareNotes.push('号码全部在 1-31，属于生日号区间，平分风险略高');
    }
    if (G.key !== 'kl8' && st.tailRepeat >= 2) {
      shareRisk += 0.06;
      shareNotes.push(`同尾号 ${st.tailRepeat} 组，属于常见手选套路`);
    }
    if (st.maxRun >= 3) {
      shareRisk += 0.06;
      shareNotes.push('含 3 连号及以上，属于顺子型大众号');
    }
    if (G.main.pick >= 5 && G.key !== 'kl8' && st.zone.some((z) => z === 0) && st.nums.length >= 6) {
      shareRisk += 0.08;
      shareNotes.push('有分区空缺，结构偏冷门');
    }
  } else {
    const s = st.nums.join('');
    if (new Set(st.nums).size === 1) {
      shareRisk += 0.35;
      shareNotes.push('全同号（豹子）被大量彩民追捧，中奖易平分');
    }
    if (/012|123|234|345|456|567|678|789|987|876|765|654|543|432|321|210/.test(s)) {
      shareRisk += 0.22;
      shareNotes.push('含连续顺子段，属于常见手选幸运号');
    }
  }
  shareRisk = clamp(shareRisk, 0, 1);

  const raw = fit * 0.65 + (1 - shareRisk) * 0.3 + 0.05;
  const score = Math.round(clamp(raw, 0, 1) * 100);

  let verdict;
  let vclass;
  if (fit >= 0.7 && shareRisk <= 0.2) { verdict = '建议保留'; vclass = 'v-keep'; }
  else if (fit >= 0.5) { verdict = '可微调'; vclass = 'v-adjust'; }
  else { verdict = '建议重生成'; vclass = 'v-redo'; }

  const notes = [];
  if (sumPct >= 0.6) notes.push({ t: `和值 ${st.sum} 落在历史密集区间`, c: 'good' });
  else if (sumPct <= 0.2) notes.push({ t: `和值 ${st.sum} 偏极端，历史占比低`, c: 'bad' });
  else notes.push({ t: `和值 ${st.sum} 处于中段` });

  if (G.key !== 'kl8') {
    const oddTop = topVal('odd');
    if (st.odd === oddTop) notes.push({ t: `奇偶 ${st.odd}:${st.nums.length - st.odd}，是历史最常见结构`, c: 'good' });
    else notes.push({ t: `奇偶 ${st.odd}:${st.nums.length - st.odd}，历史占比 ${(pct('odd', st.odd) * 100).toFixed(1)}%` });
  }
  notes.push({ t: `分区分布 ${st.zone.join('-')} · 跨度 ${st.span}` });
  if (G.type === 'combo' && st.maxRun <= 2) notes.push({ t: '连号控制在 2 以内', c: 'good' });
  if (!shareNotes.length) notes.push({ t: '未检出明显大众手选套路，平分风险低', c: 'good' });
  else shareNotes.forEach((x) => notes.push({ t: x, c: 'bad' }));

  return { st, score, fit, shareRisk, verdict, vclass, notes, dims, extraScore };
}

/* ---------- 合法性 ---------- */
function valid(st, o, G) {
  if (G.key === 'kl8') {
    const pickN = st.nums.length;
    if (pickN === 20) {
      if (o.sumMin != null && (st.sum < o.sumMin || st.sum > o.sumMax)) return false;
      if (o.zoneMin != null && st.zone.filter((z) => z > 0).length < o.zoneMin) return false;
      return true;
    }
    const minZone = Math.min(o.zoneMin || 1, Math.min(4, pickN));
    if (st.zone.filter((z) => z > 0).length < minZone) return false;
    if (pickN >= 5 && o.maxConsec != null && st.maxRun > o.maxConsec) return false;
    if (pickN === 10 && o.sumMin != null && o.sumMax != null && o.sumMax <= 800) {
      if (st.sum < o.sumMin || st.sum > o.sumMax) return false;
    }
    return true;
  }

  if (o.sumMin != null && (st.sum < o.sumMin || st.sum > o.sumMax)) return false;
  if (o.oddMin != null && (st.odd < o.oddMin || st.odd > o.oddMax)) return false;

  if (G.key === 'pl3' || G.key === 'fc3d') {
    if (o.playType === 'group3' && st.pattern !== '组三') return false;
    if (o.playType === 'group6' && st.pattern !== '组六') return false;
    if (!o.playType || o.playType === 'direct') {
      if (o.pattern && o.pattern !== 'any' && st.pattern !== o.pattern) return false;
    }
    if (o.spanMin != null && (st.span < o.spanMin || st.span > o.spanMax)) return false;
    return true;
  }

  if (G.type === 'digit') {
    if (o.bigMin != null && (st.big < o.bigMin || st.big > o.bigMax)) return false;
    if (o.spanMin != null && (st.span < o.spanMin || st.span > o.spanMax)) return false;
    if (o.avoidCrowd && new Set(st.nums).size <= 2) return false;
    return true;
  }

  if (o.bigMin != null && (st.big < o.bigMin || st.big > o.bigMax)) return false;
  if (o.spanMin != null && (st.span < o.spanMin || st.span > o.spanMax)) return false;
  if (o.maxConsec != null && st.maxRun > o.maxConsec) return false;
  if (o.zoneMin != null) {
    if (st.zone.filter((z) => z > 0).length < o.zoneMin) return false;
  } else if (o.zoneMode === 'balanced' && st.zone.some((z) => z === 0)) return false;
  if (o.avoidBirthday && st.birthdayOnly && G.main.max >= 33) return false;
  if (o.avoidCrowd && st.tailRepeat >= 3) return false;
  return true;
}

export function extraValid(extra, o, G) {
  if (!G.extra || !extra || extra.length < 2) return true;
  const s = extra.reduce((a, b) => a + b, 0);
  const span = extra[extra.length - 1] - extra[0];
  const odd = extra.filter((v) => v % 2 !== 0).length;
  if (o.backSpanMin != null && (span < o.backSpanMin || span > o.backSpanMax)) return false;
  if (o.backSumMin != null && (s < o.backSumMin || s > o.backSumMax)) return false;
  if (o.backOddMin != null && (odd < o.backOddMin || odd > o.backOddMax)) return false;
  return true;
}

/* ---------- Crypto 级选号生成器 ---------- */
export function pickNumbers(opts, seed = []) {
  const G = S.G;
  const out = [];
  const seen = new Set();
  const minV = G.main.min != null ? G.main.min : 1;
  const all = Array.from({ length: G.main.max - minV + 1 }, (_, i) => minV + i);
  const extraMin = G.extra && G.extra.min != null ? G.extra.min : 1;
  const extraAll = G.extra ? Array.from({ length: G.extra.max - extraMin + 1 }, (_, i) => extraMin + i) : [];

  const pickCount = G.key === 'kl8' && opts.playType
    ? Math.max(1, Math.min(20, Number(opts.playType) || 10))
    : G.main.pick;

  let tries = 0;
  const limit = 15000;
  const pool = seed.filter((a) => a && a.st && a.st.nums);
  const maxOv = opts.maxOverlap == null ? 0 : opts.maxOverlap;
  const autoOv = G.type === 'digit' ? 0 : (G.main.max >= 60 ? maxOv + 2 : pickCount >= 7 ? maxOv + 1 : maxOv);

  const overlap = (a, nums) => {
    const set = new Set(a.st.nums);
    let same = 0;
    for (const v of nums) if (set.has(v)) same++;
    return same;
  };
  let relax = 0;
  const overLimitRelaxed = (nums) => {
    if (autoOv <= 0) return false;
    const lim = autoOv + relax;
    for (const a of pool) if (overlap(a, nums) > lim) return true;
    for (const b of out) if (overlap(b, nums) > lim) return true;
    return false;
  };

  const extraOvLimit = opts.maxExtraOverlap == null ? 1 : opts.maxExtraOverlap;
  const usedExtras = new Set();
  const extraBlocked = (extra) => {
    if (!G.extra || !extra.length || extraOvLimit < 0) return false;
    const ek = extra.join(',');
    const extraRange = G.extra.max - extraMin + 1;
    if (G.extra.pick === 1) return usedExtras.size < extraRange && usedExtras.has(ek);
    if (usedExtras.has(ek)) return true;
    const poolEx = pool.map((a) => a.extra || []).concat(out.map((b) => b.extra || []));
    for (const ex of poolEx) {
      let same = 0;
      for (const v of extra) if (ex.includes(v)) same++;
      if (same > extraOvLimit) return true;
    }
    return false;
  };

  while (out.length < opts.count && tries < limit) {
    if (tries > 0 && tries % 3000 === 0 && relax < 2) relax++;
    tries++;

    let nums;
    if (G.type === 'digit') {
      if ((G.key === 'pl3' || G.key === 'fc3d') && opts.playType === 'group3') {
        const d1 = cryptoInt(0, 9);
        let d2 = cryptoInt(0, 9);
        while (d2 === d1) d2 = cryptoInt(0, 9);
        nums = [d1, d1, d2].sort((a, b) => a - b);
      } else if ((G.key === 'pl3' || G.key === 'fc3d') && opts.playType === 'group6') {
        nums = uniqSorted(weightedSample(all, null, 3));
      } else {
        // 严格 0-9（修复原 pl3 丢失数字 0 的 Bug）
        nums = cryptoSampleDigits(pickCount, minV, G.main.max);
      }
    } else {
      nums = uniqSorted(weightedSample(all, null, pickCount));
      if (nums.length < pickCount) continue;
    }

    const st = structureOf(nums, G);
    if (!valid(st, opts, G)) continue;

    let extra = [];
    if (G.extra) {
      let picked = null;
      for (let attempt = 0; attempt < 28; attempt++) {
        const cand = G.extra.pick === 1
          ? [cryptoInt(extraMin, G.extra.max)]
          : uniqSorted(weightedSample(extraAll, null, G.extra.pick));
        if (cand.length < G.extra.pick) continue;
        if (!extraValid(cand, opts, G)) continue;
        if (attempt < 20 && extraBlocked(cand)) continue;
        picked = cand;
        break;
      }
      if (!picked) continue;
      extra = picked;
    }

    const key = nums.join(',') + '|' + extra.join(',');
    if (seen.has(key)) continue;
    st.extra = extra;
    const a = analyze(st, G);
    const floor = (opts.fitFloor || 0.45) * (G.key === 'kl8' ? 0.45 : G.type === 'digit' ? 0.65 : 1);
    if (a.fit < floor && tries < limit * 0.75) continue;
    if (overLimitRelaxed(nums)) continue;

    seen.add(key);
    if (G.extra && extra.length) usedExtras.add(extra.join(','));
    out.push({ ...a, extra, key, playType: opts.playType || G.defaultPlayType || '' });
  }
  out.sort((a, b) => b.score - a.score);
  return { out, tries };
}

/* ---------- 粘贴解析（兼容 lotto-agent / YoungAi 多种格式） ---------- */
export function parsePasted(text, G) {
  const out = [];
  const lines = String(text || '').replace(/\r/g, '\n').split('\n');
  lines.forEach((raw) => {
    let line = raw.trim();
    if (!line) return;
    line = line.replace(/^(?:第\s*[0-9一二三四五六七八九十]+\s*[组注期]?)\s*[:：\-]?\s*/, '');
    line = line.replace(/^[0-9]+\s*[\.、)）]\s+/, '');
    line = line.replace(/(?:前区|红球|主号|后区|蓝球|特别号|特码)[:：\s]*/g, ' ');
    // 支持纯 3 位/5 位连续数字（如 "493" / "92518"）
    if (G && G.type === 'digit' && /^\d{3,7}$/.test(line.replace(/\s+/g, '')) && !/[\s,，+/|]/.test(line)) {
      out.push(line.split('').map(Number));
      return;
    }
    const nums = (line.match(/\d+/g) || []).map(Number);
    if (nums.length < 1) return;
    out.push(nums);
  });
  return out;
}

export function splitGroup(nums, G, playType = null) {
  const pickN = G.key === 'kl8' && playType
    ? Math.max(1, Math.min(20, Number(playType) || 10))
    : (G.key === 'kl8' ? Math.min(20, nums.length) : G.main.pick);
  const rawMain = nums.slice(0, pickN);
  const main = G.type === 'digit' ? rawMain : rawMain.slice().sort((a, b) => a - b);
  const extraLen = G.extra ? G.extra.pick : 0;
  const rawExtra = nums.slice(pickN, pickN + extraLen);
  const extra = G.type === 'digit' ? rawExtra : rawExtra.slice().sort((a, b) => a - b);
  return { main, extra };
}
