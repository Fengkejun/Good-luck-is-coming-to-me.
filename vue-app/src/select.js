/* ===== 批量精选：从一批候选里挑出结构分散、覆盖广的 N 组 =====
 *
 * 为什么要单独做一层筛选：
 *   评分函数衡量的是「这组离历史最高频结构有多近」，只按分数排序，
 *   挑出来的永远是同一类模板（和值扎堆、奇偶固定、三区同形）。
 *   所以这里用三层标准：
 *     1) 硬门槛：真实分布里 10 期有 8 期满足的条件（不过就淘汰）
 *     2) 组间分散：任两注重号 ≤ maxOverlap、和值带宽拉开、三区形态不重复太多
 *     3) 排序分：结构贴合 × 0.5 + 组间分散 × 0.35 + 覆盖 × 0.15
 */
import { S, analyze, structureOf } from './engine.js';

const sumOf = (a) => a.reduce((x, y) => x + y, 0);
const spanOf = (a) => {
  const s = a.slice().sort((x, y) => x - y);
  return s[s.length - 1] - s[0];
};
const zoneOf = (a, G) => {
  const zonesN = 3;
  const zSize = Math.ceil(G.main.max / zonesN);
  return Array.from({ length: zonesN }, (_, k) => a.filter((v) => v > k * zSize && v <= (k + 1) * zSize).length);
};
const overlapOf = (a, b) => {
  const s = new Set(b);
  let c = 0;
  for (const v of a) if (s.has(v)) c++;
  return c;
};
const sd = (arr) => {
  if (arr.length < 2) return 0;
  const m = arr.reduce((x, y) => x + y, 0) / arr.length;
  return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length);
};

/* 真实开奖的分位（用于判断是否落在常见区间） */
function realQuantiles() {
  if (!S.DATA || !S.DATA.length) return null;
  const G = S.G;
  const sums = S.DATA.map((d) => sumOf(d.main)).sort((a, b) => a - b);
  const spans = S.DATA.map((d) => spanOf(d.main)).sort((a, b) => a - b);
  const q = (arr, p) => arr[Math.min(arr.length - 1, Math.floor(arr.length * p))];
  return {
    sum: { p05: q(sums, 0.05), p10: q(sums, 0.1), p25: q(sums, 0.25), p50: q(sums, 0.5), p75: q(sums, 0.75), p90: q(sums, 0.9), p95: q(sums, 0.95), sd: sd(sums) },
    span: { p10: q(spans, 0.1), p50: q(spans, 0.5), p90: q(spans, 0.9) },
  };
}

/* 单组打分：0-100，越高越“常见结构” */
function scoreOf(nums, extra, G) {
  const st = structureOf(nums, G);
  st.extra = extra || [];
  const a = analyze(st, G);
  return { st, a, score: a.score, sum: st.sum, span: st.span, zone: st.zone.join('-'), odd: st.odd };
}

/* 硬门槛：不满足就淘汰 */
function passHardRule(x, G, Q) {
  if (G.key === 'pl3' || G.key === 'fc3d') {
    return x.span >= 3 && x.odd >= 1 && x.odd <= 2;
  }
  if (G.type === 'digit') {
    return x.span >= 4;
  }
  if (G.key === 'kl8') {
    return x.c.st.zone.filter((z) => z > 0).length >= Math.min(3, x.nums.length);
  }
  if (Q) {
    if (x.sum < Q.sum.p05 || x.sum > Q.sum.p95) return false;
    if (x.span < Q.span.p10 - 2) return false;
  }
  if (x.c.st.zone.some((z) => z === 0)) return false;
  if (x.c.st.maxRun >= 3) return false;
  if (G.key !== 'kl8' && x.c.st.tailRepeat >= 3) return false;
  if (x.c.st.birthdayOnly && G.main.max >= 33) return false; // 全是生日号
  return true;
}

/**
 * 从候选中精选
 * @param {Array<{nums:number[], extra:number[], score?:number}>} candidates
 * @param {object} G 玩法配置
 * @param {object} opt { count, maxOverlap, targetSpanRatio }
 */
export function selectBest(candidates, G, opt = {}) {
  const want = opt.count || 10;
  const maxOverlap = opt.maxOverlap == null ? 1 : opt.maxOverlap;
  const Q = realQuantiles();

  /* ---------- 1. 预处理：算分 + 去重 ---------- */
  const seen = new Set();
  const pool = [];
  for (const t of candidates) {
    const rawNums = (t.nums || t.st?.nums || []).slice();
    const nums = G.type === 'digit' ? rawNums : rawNums.sort((a, b) => a - b);
    const expectLen = G.key === 'kl8' ? (opt.pickCount || rawNums.length) : G.main.pick;
    if (nums.length !== expectLen || !nums.length) continue;
    const extra = (t.extra || []).slice();
    const key = nums.join(',') + '|' + extra.join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    const c = scoreOf(nums, extra, G);
    pool.push({ nums, extra, c, score: c.score, sum: c.sum, span: c.span, zone: c.zone, odd: c.odd });
  }

  /* ---------- 2. 硬门槛过滤（宽松一点：不合格的排到后面，而不是直接丢弃） ---------- */
  const strict = pool.filter((x) => passHardRule(x, G, Q));
  const loose = pool.filter((x) => !strict.includes(x));
  const ordered = strict.concat(loose); // 严格合格的优先

  /* ---------- 3. 目标带宽：把和值平均铺开 ---------- */
  const sums = pool.map((x) => x.sum).sort((a, b) => a - b);
  const lo = Q ? Q.sum.p10 : sums[Math.floor(sums.length * 0.15)];
  const hi = Q ? Q.sum.p90 : sums[Math.floor(sums.length * 0.85)];
  const targets = Array.from({ length: want }, (_, i) =>
    want === 1 ? (lo + hi) / 2 : lo + ((hi - lo) * i) / (want - 1));

  /* ---------- 4. 贪心挑选：每轮选「让整批最分散」的那组 ---------- */
  const picked = [];
  const usedExtra = new Set();
  const numCount = {};
  const zoneCount = {};
  const usedIdx = new Set();

  const totalSlots = want * G.main.pick;

  for (let step = 0; step < want; step++) {
    const target = targets[step];
    let bestI = -1;
    let bestScore = -Infinity;

    for (let i = 0; i < ordered.length; i++) {
      if (usedIdx.has(i)) continue;
      const x = ordered[i];

      /* 组间重号硬约束（数字彩 0-9 池仅 10 个数字，不套用乐透球重号硬限制） */
      let ovBad = false;
      if (G.type !== 'digit') {
        for (const p of picked) {
          if (overlapOf(p.nums, x.nums) > maxOverlap) { ovBad = true; break; }
        }
      }
      if (ovBad) continue;

      /* 蓝球/后区：优先保证同批不重复 —— 只有「全批蓝球还有空位」时才硬性跳过 */
      let extraPenalty = 0;
      if (G.extra && x.extra.length) {
        const ek = x.extra.join(',');
        if (usedExtra.has(ek)) {
          extraPenalty += 30;
          const freeLeft = G.extra.max - usedExtra.size;
          const remainSlots = want - picked.length;
          /* 剩余可用蓝球够后面每一组各分一个 → 这组重复的直接跳过 */
          if (freeLeft >= remainSlots) continue;
        }
      }

      /* 三区形态重复过多要扣分 */
      const zoneRepeat = zoneCount[x.zone] || 0;

      /* 和值离目标带宽的距离 */
      const sumGap = Math.abs(x.sum - target);
      const sumScale = Q ? Math.max(1, Q.sum.sd) : 20;

      /* 覆盖度：这个号如果引入，能带来多少新号码 */
      const fresh = x.nums.filter((v) => !numCount[v]).length;

      /* 结构贴合只用 50% 权重，避免全部收敛到高频模板 */
      const structurePart = (x.score / 100) * 50;
      const spreadPart = 35 * Math.max(0, 1 - sumGap / (sumScale * 1.6));
      const coverPart = totalSlots ? (fresh / G.main.pick) * 15 : 0;

      const total = structurePart + spreadPart + coverPart
        - zoneRepeat * 4 - extraPenalty;

      if (total > bestScore) { bestScore = total; bestI = i; }
    }

    /* 找不到严格满足的 → 逐步放宽重号限制（最多 +2） */
    if (bestI < 0) {
      for (let extra = 1; extra <= 2 && bestI < 0; extra++) {
        for (let i = 0; i < ordered.length; i++) {
          if (usedIdx.has(i)) continue;
          const x = ordered[i];
          /* 放宽时仍不允许过于极端的结构 */
          if (Q && (x.sum < Q.sum.p05 || x.sum > Q.sum.p95)) continue;
          const ovs = picked.map((p) => overlapOf(p.nums, x.nums));
          if (G.type !== 'digit' && ovs.some((o) => o > maxOverlap + extra)) continue;
          const total = (x.score / 100) * 50 - Math.max(0, Math.abs(x.sum - target)) * 0.5
            - zoneCount[x.zone] * 3;
          if (total > bestScore) { bestScore = total; bestI = i; }
        }
      }
    }

    /* 最终兜底：只要候选池还有未选组，挑最高分补齐 */
    if (bestI < 0) {
      for (let i = 0; i < ordered.length; i++) {
        if (usedIdx.has(i)) continue;
        if (bestI < 0 || ordered[i].score > ordered[bestI].score) bestI = i;
      }
    }

    if (bestI < 0) break;
    usedIdx.add(bestI);
    const x = ordered[bestI];
    picked.push(x);
    if (G.extra && x.extra.length) usedExtra.add(x.extra.join(','));
    x.nums.forEach((v) => { numCount[v] = (numCount[v] || 0) + 1; });
    zoneCount[x.zone] = (zoneCount[x.zone] || 0) + 1;
  }

  /* ---------- 5. 统计报告 ---------- */
  const pickedSums = picked.map((x) => x.sum);
  const pickedSpans = picked.map((x) => x.span);
  let ovSum = 0, ovCnt = 0, ovMax = 0;
  for (let i = 0; i < picked.length; i++) {
    for (let j = i + 1; j < picked.length; j++) {
      const o = overlapOf(picked[i].nums, picked[j].nums);
      ovSum += o; ovCnt++; ovMax = Math.max(ovMax, o);
    }
  }
  const distinctNums = new Set(picked.flatMap((x) => x.nums)).size;
  const zoneKinds = new Set(picked.map((x) => x.zone)).size;
  const extraDistinct = new Set(picked.map((x) => x.extra.join(','))).size;

  return {
    picked: picked.map((x) => ({ ...x, nums: x.nums.slice(), extra: x.extra.slice() })),
    report: {
      total: pool.length,
      passed: strict.length,
      count: picked.length,
      avgScore: picked.length ? +(picked.reduce((s, x) => s + x.score, 0) / picked.length).toFixed(1) : 0,
      sumSd: +sd(pickedSums).toFixed(1),
      realSumSd: Q ? +Q.sum.sd.toFixed(1) : 0,
      sumRange: pickedSums.length ? [Math.min(...pickedSums), Math.max(...pickedSums)] : [0, 0],
      spanSd: +sd(pickedSpans).toFixed(1),
      avgOverlap: ovCnt ? +(ovSum / ovCnt).toFixed(2) : 0,
      maxOverlap: ovMax,
      coverage: distinctNums,
      coverageMax: G.main.max,
      zoneKinds,
      extraDistinct,
      extraTotal: picked.length,
      targets: targets.map((t) => Math.round(t)),
    },
  };
}
