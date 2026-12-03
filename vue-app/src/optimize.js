/* ===== 粘贴号码分析：诊断 → 建议 → 保号优先优化 ===== */
import { S, analyze, structureOf } from './engine.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* 逐项诊断 */
export function diagnose(nums, G, extra) {
  const st = nums ? structureOf(nums, G) : null;
  if (st) st.extra = extra || [];
  const a = analyze(st, G);
  const n = S.STATS.n;
  const pct = (k, v) => (S.STATS[k] && S.STATS[k][v] ? S.STATS[k][v] / n : 0);

  const items = [];
  const sumP = pct('sum', st.sum);
  items.push({
    k: '和值', v: st.sum,
    level: sumP >= 0.5 ? 'good' : sumP >= 0.2 ? 'mid' : 'bad',
    msg: sumP >= 0.5 ? `历史占比 ${(sumP * 100).toFixed(1)}%，属于常见区间`
      : sumP >= 0.2 ? `历史占比 ${(sumP * 100).toFixed(1)}%，略偏` : `历史占比仅 ${(sumP * 100).toFixed(1)}%，非常偏`,
  });

  const oddP = pct('odd', st.odd);
  items.push({
    k: '奇偶', v: `${st.odd}:${nums.length - st.odd}`,
    level: oddP >= 0.25 ? 'good' : 'mid',
    msg: `历史占比 ${(oddP * 100).toFixed(1)}%`,
  });

  if (G.key !== 'pl3' && G.key !== 'fc3d') {
    const bigP = pct('big', st.big);
    items.push({
      k: '大小', v: `${st.big}:${nums.length - st.big}`,
      level: bigP >= 0.25 ? 'good' : 'mid',
      msg: `历史占比 ${(bigP * 100).toFixed(1)}%`,
    });
    const spanP = pct('span', st.span);
    items.push({
      k: '跨度', v: st.span,
      level: spanP >= 0.3 ? 'good' : spanP >= 0.1 ? 'mid' : 'bad',
      msg: `历史占比 ${(spanP * 100).toFixed(1)}%`,
    });
  }

  const zoneKey = st.zone.join('-');
  const zoneP = pct('zone', zoneKey);
  items.push({
    k: '分区', v: zoneKey,
    level: zoneP >= 0.08 ? 'good' : zoneP > 0 ? 'mid' : 'bad',
    msg: zoneP > 0 ? `历史占比 ${(zoneP * 100).toFixed(2)}%` : '该结构历史上从未出现',
  });

  items.push({
    k: 'AC 值', v: st.ac,
    level: st.ac >= 3 ? 'good' : st.ac >= 1 ? 'mid' : 'bad',
    msg: st.ac >= 3 ? '离散度良好' : st.ac >= 1 ? '离散度一般' : '号码过于集中或等差',
  });

  /* 平分风险 */
  if (st.birthdayOnly && G.main.max >= 33) {
    items.push({ k: '平分风险', v: '生日号', level: 'bad', msg: '全部 ≤31，与他人撞号概率高' });
  }
  if (G.key !== 'kl8' && st.tailRepeat >= 2) {
    items.push({ k: '平分风险', v: `同尾 ${st.tailRepeat}`, level: 'bad', msg: '同尾号过多，是常见手选套路' });
  }
  if (st.maxRun >= 3) {
    items.push({ k: '连号', v: `${st.maxRun} 连`, level: 'bad', msg: '含 3 连号以上，属于大众顺子型' });
  }

  return { st, analysis: a, score: a.score, items };
}

/* 调整建议（基于诊断，输出可执行文字） */
export function adjustAdvice(d, G) {
  const adv = [];
  const st = d.st;
  const n = S.STATS.n;
  const pct = (k, v) => (S.STATS[k] && S.STATS[k][v] ? S.STATS[k][v] / n : 0);

  /* 和值 */
  const sumP = pct('sum', st.sum);
  if (sumP < 0.25) {
    const mean = Object.entries(S.STATS.sum).reduce((s, [k, v]) => s + Number(k) * v, 0) / n;
    adv.push({
      t: `和值 ${st.sum} 偏离历史密集区，建议往 ${Math.round(mean)} 附近靠（调 1-2 个号即可）`,
      c: 'bad',
    });
  }

  /* 跨度 */
  if (G.key !== 'pl3' && G.key !== 'fc3d' && G.key !== 'kl8') {
    const spanP = pct('span', st.span);
    if (spanP < 0.15) {
      const mid = Object.entries(S.STATS.span).sort((a, b) => b[1] - a[1])[0][0];
      adv.push({ t: `跨度 ${st.span} 偏冷，历史集中在 ${mid} 左右`, c: 'bad' });
    }
  }

  /* 分区空缺 */
  if (st.zone.some((z) => z === 0) && st.nums.length >= 6) {
    adv.push({ t: `三区分布 ${st.zone.join('-')} 有空区，补 1 个空区号码更均衡`, c: 'bad' });
  }

  /* 同尾 */
  if (G.key !== 'kl8' && st.tailRepeat >= 2) {
    adv.push({ t: `有 ${st.tailRepeat} 组同尾号，替换掉 1-2 个可降低"大众号"特征`, c: 'bad' });
  }

  /* 生日号 */
  if (st.birthdayOnly && G.main.max >= 33) {
    adv.push({ t: '全部在 1-31 内属于生日号，建议把 1-2 个换成 32 以上', c: 'bad' });
  }

  /* 连号 */
  if (st.maxRun >= 3) {
    adv.push({ t: `含 ${st.maxRun} 连号，建议拆开其中 1 个`, c: 'bad' });
  }

  /* 奇偶极端 */
  const oddP = pct('odd', st.odd);
  if (oddP < 0.1) {
    adv.push({ t: `奇偶 ${st.odd}:${st.nums.length - st.odd} 属于极端结构`, c: 'bad' });
  }

  if (!adv.length) adv.push({ t: '结构健康，无需调整', c: 'good' });
  return adv;
}

/* ---------- 组间去重用的重叠计数 ---------- */
function overlapOf(a, nums) {
  if (!a || !a.length) return 0;
  const s = new Set(a);
  let c = 0;
  for (const v of nums) if (s.has(v)) c++;
  return c;
}

/* 有效分数 = 单组结构分 − 与同批其他组的重号惩罚
 * 之前优化器只看单组分数，导致 10 组全部收敛到少数几个「最高分号码」上，
 * 组间重号 maxOv 从 1 升到 3，整批号码同质化。 */
function effScore(score, nums, siblings, ovLimit) {
  if (!siblings || !siblings.length) return score;
  let over = 0;
  for (const s of siblings) {
    const o = overlapOf(s.nums, nums);
    if (o > ovLimit) over += o - ovLimit;
  }
  return score - over * 6;
}

/* 保号优先优化：贪心换 1-2 个号
 * opts.siblings : [{nums}] 同批其他组（用于组间去重）
 * opts.ovLimit  : 允许的最大重号数（默认 1）
 * opts.extra    : 蓝球/后区
 */
export function optimizeGroup(nums, G, opts = {}) {
  const ovLimit = opts.ovLimit == null ? 1 : opts.ovLimit;
  const siblings = opts.siblings || [];
  const before = diagnose(nums, G, opts.extra);
  const scoreBefore = before.score;
  const effBefore = effScore(scoreBefore, nums, siblings, ovLimit);
  const maxChange = scoreBefore >= 50 ? 2 : 3;

  let best = { nums: nums.slice(), score: scoreBefore, eff: effBefore, diag: before };
  const changed = [];

  const minV = G.main.min != null ? G.main.min : 1;
  const all = Array.from({ length: G.main.max - minV + 1 }, (_, i) => minV + i);
  const used = new Set(nums);
  const pool = G.type === 'digit' ? all : all.filter((v) => !used.has(v));

  /* 剪枝用：组内号码需要保留的「区间骨架」—— 每个区间至少留 1 个位置，
     换号时优先找能让和值靠近历史均值、且不是同批已高频出现的号码 */
  const freq = new Map();
  siblings.forEach((s) => s.nums.forEach((v) => freq.set(v, (freq.get(v) || 0) + 1)));
  /* 同批里出现 >=2 次的号直接不引入，避免越优化越像 */
  const hotBan = new Set([...freq.entries()].filter(([, c]) => c >= 2).map(([v]) => v));
  const candPool = pool.filter((v) => !hotBan.has(v));
  const usePool = candPool.length >= G.main.pick ? candPool : pool;

  const evalNext = (next) => {
    const d = diagnose(next, G, opts.extra);
    return { nums: next, score: d.score, eff: effScore(d.score, next, siblings, ovLimit), diag: d };
  };

  let improved = true;
  let rounds = 0;
  while (improved && changed.length < maxChange && rounds < 8) {
    improved = false;
    rounds++;
    const cur = best.nums.slice();
    let localBest = null;
    const better = (x) => x.eff > (localBest ? localBest.eff : best.eff) + 0.5;

    /* 第 1 轮：换 1 个号 */
    for (let i = 0; i < cur.length; i++) {
      for (const cand of usePool) {
        if (G.type !== 'digit' && cur.includes(cand)) continue;
        if (G.type === 'digit' && cur[i] === cand) continue;
        const next = cur.slice();
        next[i] = cand;
        if (G.type !== 'digit') next.sort((a, b) => a - b);
        const candRes = evalNext(next);
        if (better(candRes)) localBest = { ...candRes, out: cur[i], in: cand };
      }
    }

    /* 第 2 轮：换 2 个号（仅在 1 换无效时尝试，且做候选剪枝控制复杂度） */
    if (!localBest && changed.length === 0 && maxChange >= 2) {
      /* 剪枝：优先尝试和值最接近历史均值的候选，最多取 12 个 */
      const mean = Object.entries(S.STATS.sum).reduce((s, [k, v]) => s + Number(k) * v, 0) / S.STATS.n;
      const near = usePool.slice().sort((a, b) => Math.abs(a - mean / G.main.pick) - Math.abs(b - mean / G.main.pick)).slice(0, 12);
      const hardCap = 40000;
      let tries2 = 0;
      outer: for (let i = 0; i < cur.length; i++) {
        for (let j = i + 1; j < cur.length; j++) {
          for (const c1 of near) {
            if (cur.includes(c1)) continue;
            for (const c2 of near) {
              if (c2 === c1 || cur.includes(c2)) continue;
              if (++tries2 > hardCap) break outer;
              const next = cur.slice();
              next[i] = c1; next[j] = c2;
              next.sort((a, b) => a - b);
              const candRes = evalNext(next);
              if (better(candRes)) localBest = { ...candRes, out: [cur[i], cur[j]], in: [c1, c2] };
            }
          }
        }
      }
    }

    if (localBest) {
      best = { nums: localBest.nums, score: localBest.score, eff: localBest.eff, diag: localBest.diag };
      changed.push({ out: localBest.out, in: localBest.in });
      improved = true;
    }
  }

  /* 蓝球/后区优化：保持用户原号优先；若蓝球与同批其他组重复，才换一个
     （蓝球只有 16 个，重复是必然而非缺陷，只做「避免完全撞车」的轻量处理） */
  let extraAfter = opts.extra ? opts.extra.slice() : [];
  let extraChanged = false;
  if (G.extra && extraAfter.length) {
    const dup = siblings.some((s) => (s.extra || []).join(',') === extraAfter.join(','));
    if (dup && G.extra.pick === 1) {
      const max = G.extra.max;
      const cur = extraAfter[0];
      const usedE = new Set(siblings.map((s) => (s.extra || [])[0]));
      let pickBest = null;
      let pickVal = 0;
      for (let v = 1; v <= max; v++) {
        if (usedE.has(v)) continue;
        const sc = analyze(structureOf(nums, G), G);
        const alt = structureOfAll(nums, G, [v]);
        if (alt.score > pickVal) { pickVal = alt.score; pickBest = v; }
        void sc;
      }
      if (pickBest != null && pickBest !== cur) {
        extraAfter = [pickBest];
        extraChanged = true;
      }
    }
  }

  const after = diagnose(best.nums, G, extraAfter);

  return {
    before: { nums: nums.slice(), score: scoreBefore, st: before.st, dims: before.analysis.dims, extra: opts.extra || [] },
    after: {
      nums: best.nums, score: best.score, st: after.st, dims: after.analysis.dims,
      notes: after.analysis.notes, extra: extraAfter,
    },
    changed,
    extraChanged,
    advice: adjustAdvice(before, G),
    changedCount: changed.reduce((s, c) => s + (Array.isArray(c.out) ? c.out.length : 1), 0),
    dupWithSiblings: siblings.reduce((m, s) => Math.max(m, overlapOf(s.nums, best.nums)), 0),
  };
}

/* 带蓝球的结构打分小工具 */
function structureOfAll(nums, G, extra) {
  const st = structureOf(nums, G);
  st.extra = extra || [];
  return analyze(st, G);
}
