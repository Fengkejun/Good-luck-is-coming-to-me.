/* ===== 多 Skill 协同智能选号优化引擎（smartPick.js） =====
 * 融合 lotto-agent（Crypto CSPRNG + 规则过滤）与组合数学优化：
 *   1. coverage（覆盖优选）：大候选池贪心集合覆盖 + 组间去重 + 后区/蓝球全轮转无重复 + 防平分
 *   2. wheel   （旋转矩阵）：优选核心大底 + Pairwise 2-码对贪心缩水矩阵，锁中中小奖
 *   3. hotcold （冷热配比）：结合近 30 期热/温/冷分层 Crypto 抽样 + 覆盖优化
 *   4. pure    （纯净随机）：100% 无过滤 Crypto CSPRNG 基准
 */
import { cryptoInt, cryptoSampleFromPool, cryptoSampleDigits } from './cryptoRandom.js';
import { S, analyze, structureOf, pickNumbers, hotCold } from './engine.js';

export const STRATEGIES = [
  { id: 'coverage', name: '覆盖优选', tag: '推荐', desc: '全号覆盖最大化 · 后区轮转防撞' },
  { id: 'wheel', name: '旋转矩阵', tag: '缩水', desc: '核心大底 2 码对全覆缩水' },
  { id: 'hotcold', name: '冷热配比', tag: '均衡', desc: '热温冷分层搭配 · 避拥挤号' },
  { id: 'pure', name: '纯净随机', tag: '基准', desc: '无过滤 Crypto 密码学机选' },
];

const overlapCount = (a, b) => {
  const s = new Set(b);
  let c = 0;
  for (const v of a) if (s.has(v)) c++;
  return c;
};

/* ---------- 后区/蓝球全轮转分配器（数学可证提升保底命中覆盖率） ---------- */
function assignOptimalExtras(tickets, G, kept = []) {
  if (!G.extra || !tickets.length) return tickets;
  const minE = G.extra.min != null ? G.extra.min : 1;
  const maxE = G.extra.max;
  const pickE = G.extra.pick;
  const pool = [];
  for (let v = minE; v <= maxE; v++) pool.push(v);

  if (pickE === 1) {
    // 双色球 / 七星彩：单球轮转——先用完所有未出现过的后区号，再洗牌下一轮
    const used = new Set(kept.flatMap((t) => t.extra || []));
    let bag = cryptoSampleFromPool(pool.filter((v) => !used.has(v)), pool.length);
    return tickets.map((t) => {
      if (!bag.length) bag = cryptoSampleFromPool(pool, pool.length);
      const e = [bag.pop()];
      const st = { ...t.st, extra: e };
      const a = analyze(st, G);
      return { ...a, extra: e, playType: t.playType, key: t.st.nums.join(',') + '|' + e.join(',') };
    });
  }

  // 大乐透后区（12 选 2）：平衡度数配对——优先选当前出现次数最少的两个不同号码，且不重复同一对
  const freq = new Map(pool.map((v) => [v, 0]));
  const usedPairs = new Set();
  kept.forEach((t) => {
    const ex = (t.extra || []).slice().sort((a, b) => a - b);
    if (ex.length === 2) {
      usedPairs.add(ex.join(','));
      ex.forEach((v) => freq.set(v, (freq.get(v) || 0) + 1));
    }
  });

  return tickets.map((t) => {
    // 生成所有合法对，按「两号使用次数之和最小 + 避开重复对 + 随机扰动」选最优
    const shuffled = cryptoSampleFromPool(pool, pool.length);
    let bestPair = null;
    let bestCost = Infinity;
    for (let i = 0; i < shuffled.length; i++) {
      for (let j = i + 1; j < shuffled.length; j++) {
        const pair = [shuffled[i], shuffled[j]].sort((a, b) => a - b);
        const pk = pair.join(',');
        const dupPen = usedPairs.has(pk) ? 100 : 0;
        const span = pair[1] - pair[0];
        const spanPen = span >= 1 && span <= 10 ? 0 : 3;
        const cost = (freq.get(pair[0]) || 0) + (freq.get(pair[1]) || 0) + dupPen + spanPen;
        if (cost < bestCost) {
          bestCost = cost;
          bestPair = pair;
        }
      }
    }
    const e = bestPair || cryptoSampleFromPool(pool, pickE).sort((a, b) => a - b);
    usedPairs.add(e.join(','));
    e.forEach((v) => freq.set(v, (freq.get(v) || 0) + 1));
    const st = { ...t.st, extra: e };
    const a = analyze(st, G);
    return { ...a, extra: e, playType: t.playType, key: t.st.nums.join(',') + '|' + e.join(',') };
  });
}

/* ---------- 策略 1：覆盖优选（贪心集合覆盖 + 组间低重号 + 后区轮转 + 防平分） ---------- */
function generateCoverage(opts, seed, G) {
  const want = Math.max(0, opts.count);
  if (!want) return { out: [], tries: 0 };

  const poolSize = Math.min(220, Math.max(60, want * 14));
  const { out: candRaw, tries } = pickNumbers({
    ...opts,
    count: poolSize,
    fitFloor: Math.max(0.35, (opts.fitFloor || 0.45) * 0.9),
    maxOverlap: 0,
    maxExtraOverlap: -1,
  }, []);

  if (!candRaw.length) return { out: [], tries };

  const numFreq = new Map();
  const zoneFreq = new Map();
  seed.forEach((t) => {
    (t.st?.nums || []).forEach((v) => numFreq.set(v, (numFreq.get(v) || 0) + 1));
    const zk = t.st?.zone?.join('-');
    if (zk) zoneFreq.set(zk, (zoneFreq.get(zk) || 0) + 1);
  });

  const picked = [];
  const used = new Set();
  const sums = candRaw.map((c) => c.st.sum).sort((a, b) => a - b);
  const lo = sums[Math.floor(sums.length * 0.12)] || 0;
  const hi = sums[Math.floor(sums.length * 0.88)] || 100;

  for (let step = 0; step < want; step++) {
    const targetSum = want === 1 ? (lo + hi) / 2 : lo + ((hi - lo) * step) / (want - 1);
    let bestIdx = -1;
    let bestVal = -Infinity;

    for (let i = 0; i < candRaw.length; i++) {
      if (used.has(i)) continue;
      const c = candRaw[i];
      const nums = c.st.nums;

      // 1) 新号覆盖增益（每引入 1 个未覆盖号码大幅加分）
      const fresh = nums.filter((v) => !(numFreq.get(v) > 0)).length;
      const repeatSum = nums.reduce((s, v) => s + (numFreq.get(v) || 0), 0);
      const coverScore = (fresh / nums.length) * 48 - repeatSum * 2.2;

      // 2) 与已选注最大重号惩罚
      let maxOv = 0;
      const allPrev = seed.concat(picked);
      for (const p of allPrev) {
        const ov = overlapCount(p.st.nums, nums);
        if (ov > maxOv) maxOv = ov;
      }
      const ovPenalty = G.type === 'digit' ? maxOv * 1.5 : (maxOv > 1 ? (maxOv - 1) * 16 : 0);

      // 3) 结构分 + 防平分（低 shareRisk）+ 和值带宽均匀分散
      const structScore = (c.score / 100) * 32 + (1 - c.shareRisk) * 18;
      const sumSpread = Math.max(0, 1 - Math.abs(c.st.sum - targetSum) / Math.max(12, (hi - lo) * 0.65)) * 12;
      const zk = c.st.zone.join('-');
      const zonePen = (zoneFreq.get(zk) || 0) * 3.5;

      const total = coverScore + structScore + sumSpread - ovPenalty - zonePen;
      if (total > bestVal) {
        bestVal = total;
        bestIdx = i;
      }
    }

    if (bestIdx < 0) break;
    used.add(bestIdx);
    const chosen = candRaw[bestIdx];
    picked.push(chosen);
    chosen.st.nums.forEach((v) => numFreq.set(v, (numFreq.get(v) || 0) + 1));
    const zk = chosen.st.zone.join('-');
    zoneFreq.set(zk, (zoneFreq.get(zk) || 0) + 1);
  }

  const withExtras = assignOptimalExtras(picked, G, seed);
  return { out: withExtras, tries };
}

/* ---------- 策略 2：旋转矩阵（核心大底 + Pairwise 2-码对贪心覆盖缩水） ---------- */
function generateWheel(opts, seed, G) {
  const want = Math.max(0, opts.count);
  if (!want) return { out: [], tries: 0 };
  if (G.type === 'digit') return generateCoverage(opts, seed, G);

  const pickN = G.key === 'kl8' && opts.playType ? Math.max(1, Math.min(20, Number(opts.playType) || 10)) : G.main.pick;
  const minV = G.main.min != null ? G.main.min : 1;
  const maxV = G.main.max;

  // 1) 构建核心大底（根据注数和彩种自适应大底大小，确保覆盖与聚焦平衡）
  const wheelSize = Math.min(maxV - minV + 1, Math.max(pickN + 4, Math.min(pickN * 2 + 4, Math.round(pickN + want * 1.15))));
  // 分区均衡抽取大底：确保三个/四个区间都有代表码
  const zonesN = G.key === 'kl8' ? 4 : 3;
  const zSize = Math.ceil((maxV - minV + 1) / zonesN);
  const wheelSet = new Set();
  const perZone = Math.floor(wheelSize / zonesN);
  for (let z = 0; z < zonesN; z++) {
    const zPool = [];
    for (let v = minV + z * zSize; v < Math.min(maxV + 1, minV + (z + 1) * zSize); v++) zPool.push(v);
    cryptoSampleFromPool(zPool, perZone).forEach((v) => wheelSet.add(v));
  }
  const restPool = [];
  for (let v = minV; v <= maxV; v++) if (!wheelSet.has(v)) restPool.push(v);
  cryptoSampleFromPool(restPool, wheelSize - wheelSet.size).forEach((v) => wheelSet.add(v));
  const wheel = [...wheelSet].sort((a, b) => a - b);

  // 2) 在大底内用 Crypto 生成 240 个候选组合
  const cands = [];
  const seen = new Set(seed.map((s) => s.st.nums.join(',')));
  let tries = 0;
  while (cands.length < Math.max(120, want * 18) && tries < 2500) {
    tries++;
    const nums = cryptoSampleFromPool(wheel, pickN).sort((a, b) => a - b);
    const k = nums.join(',');
    if (seen.has(k)) continue;
    seen.add(k);
    const st = structureOf(nums, G);
    const a = analyze(st, G);
    cands.push({ ...a, extra: [], playType: opts.playType || G.defaultPlayType || '', key: k + '|' });
  }

  // 3) Pairwise 2-码对覆盖贪心挑选：优先选覆盖最多“未出现过的 2 码组合”的注
  const coveredPairs = new Set();
  const numFreq = new Map();
  const pairsOf = (nums) => {
    const ps = [];
    for (let i = 0; i < nums.length; i++) {
      for (let j = i + 1; j < nums.length; j++) ps.push(`${nums[i]}-${nums[j]}`);
    }
    return ps;
  };
  seed.forEach((t) => {
    pairsOf(t.st.nums).forEach((p) => coveredPairs.add(p));
    t.st.nums.forEach((v) => numFreq.set(v, (numFreq.get(v) || 0) + 1));
  });

  const picked = [];
  const used = new Set();
  for (let step = 0; step < want; step++) {
    let bestI = -1;
    let bestScore = -Infinity;
    for (let i = 0; i < cands.length; i++) {
      if (used.has(i)) continue;
      const c = cands[i];
      const ps = pairsOf(c.st.nums);
      const newPairs = ps.filter((p) => !coveredPairs.has(p)).length;
      const freqPen = c.st.nums.reduce((s, v) => s + (numFreq.get(v) || 0), 0);
      const total = newPairs * 10 + (c.score / 100) * 18 - freqPen * 1.8;
      if (total > bestScore) { bestScore = total; bestI = i; }
    }
    if (bestI < 0) break;
    used.add(bestI);
    const chosen = cands[bestI];
    picked.push(chosen);
    pairsOf(chosen.st.nums).forEach((p) => coveredPairs.add(p));
    chosen.st.nums.forEach((v) => numFreq.set(v, (numFreq.get(v) || 0) + 1));
  }

  const withExtras = assignOptimalExtras(picked, G, seed);
  return { out: withExtras, tries, wheelPool: wheel };
}

/* ---------- 策略 3：冷热温黄金配比（结合近 30 期频率 + 覆盖优化） ---------- */
function generateHotCold(opts, seed, G) {
  const want = Math.max(0, opts.count);
  if (!want) return { out: [], tries: 0 };
  if (G.type === 'digit' || !S.DATA || !S.DATA.length) return generateCoverage(opts, seed, G);

  const pickN = G.key === 'kl8' && opts.playType ? Math.max(1, Math.min(20, Number(opts.playType) || 10)) : G.main.pick;
  const { list } = hotCold(S.DATA, G, 30);
  const sorted = list.slice().sort((a, b) => b.recent - a.recent || a.omit - b.omit);
  const third = Math.max(1, Math.floor(sorted.length / 3));
  const hotPool = sorted.slice(0, third).map((x) => x.v);
  const warmPool = sorted.slice(third, third * 2).map((x) => x.v);
  const coldPool = sorted.slice(third * 2).map((x) => x.v);

  const nHot = Math.max(1, Math.round(pickN * 0.34));
  const nCold = Math.max(1, Math.round(pickN * 0.28));
  const nWarm = Math.max(0, pickN - nHot - nCold);

  const cands = [];
  const seen = new Set(seed.map((s) => s.st.nums.join(',')));
  let tries = 0;
  while (cands.length < Math.max(90, want * 14) && tries < 3000) {
    tries++;
    const nums = [
      ...cryptoSampleFromPool(hotPool, Math.min(nHot, hotPool.length)),
      ...cryptoSampleFromPool(warmPool, Math.min(nWarm, warmPool.length)),
      ...cryptoSampleFromPool(coldPool, Math.min(nCold, coldPool.length)),
    ].sort((a, b) => a - b);
    if (nums.length !== pickN || new Set(nums).size !== pickN) continue;
    const k = nums.join(',');
    if (seen.has(k)) continue;
    seen.add(k);
    const st = structureOf(nums, G);
    const a = analyze(st, G);
    if (a.shareRisk > 0.25 && tries < 2000) continue;
    cands.push({ ...a, extra: [], playType: opts.playType || G.defaultPlayType || '', key: k + '|' });
  }

  // 贪心选覆盖最大 + 高结构分的 N 注
  const numFreq = new Map();
  seed.forEach((t) => t.st.nums.forEach((v) => numFreq.set(v, (numFreq.get(v) || 0) + 1)));
  const picked = [];
  const used = new Set();
  for (let step = 0; step < want; step++) {
    let bestI = -1;
    let bestScore = -Infinity;
    for (let i = 0; i < cands.length; i++) {
      if (used.has(i)) continue;
      const c = cands[i];
      const fresh = c.st.nums.filter((v) => !(numFreq.get(v) > 0)).length;
      const total = (fresh / pickN) * 45 + (c.score / 100) * 35 + (1 - c.shareRisk) * 20;
      if (total > bestScore) { bestScore = total; bestI = i; }
    }
    if (bestI < 0) break;
    used.add(bestI);
    const chosen = cands[bestI];
    picked.push(chosen);
    chosen.st.nums.forEach((v) => numFreq.set(v, (numFreq.get(v) || 0) + 1));
  }

  const withExtras = assignOptimalExtras(picked, G, seed);
  return { out: withExtras, tries };
}

/* ---------- 策略 4：纯净 Crypto 随机（零过滤基准） ---------- */
function generatePureCrypto(opts, seed, G) {
  const want = Math.max(0, opts.count);
  const pickN = G.key === 'kl8' && opts.playType ? Math.max(1, Math.min(20, Number(opts.playType) || 10)) : G.main.pick;
  const minV = G.main.min != null ? G.main.min : 1;
  const all = Array.from({ length: G.main.max - minV + 1 }, (_, i) => minV + i);
  const extraMin = G.extra && G.extra.min != null ? G.extra.min : 1;
  const extraAll = G.extra ? Array.from({ length: G.extra.max - extraMin + 1 }, (_, i) => extraMin + i) : [];

  const out = [];
  const seen = new Set(seed.map((s) => s.key));
  let tries = 0;
  while (out.length < want && tries < want * 40 + 100) {
    tries++;
    const nums = G.type === 'digit'
      ? cryptoSampleDigits(pickN, minV, G.main.max)
      : cryptoSampleFromPool(all, pickN).sort((a, b) => a - b);
    const extra = G.extra
      ? (G.extra.pick === 1 ? [cryptoInt(extraMin, G.extra.max)] : cryptoSampleFromPool(extraAll, G.extra.pick).sort((a, b) => a - b))
      : [];
    const key = nums.join(',') + '|' + extra.join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    const st = structureOf(nums, G);
    st.extra = extra;
    const a = analyze(st, G);
    out.push({ ...a, extra, playType: opts.playType || G.defaultPlayType || '', key });
  }
  return { out, tries };
}

/* ---------- 统一智能生成入口 ---------- */
export function smartPickNumbers(opts, seed = [], strategy = 'coverage') {
  const G = S.G;
  if (!G) return { out: [], tries: 0 };
  if (strategy === 'pure') return generatePureCrypto(opts, seed, G);
  if (strategy === 'wheel') return generateWheel(opts, seed, G);
  if (strategy === 'hotcold') return generateHotCold(opts, seed, G);
  return generateCoverage(opts, seed, G);
}

/* ---------- 整批方案量化评估（直观展示覆盖率与保底命中率提升） ---------- */
export function evaluateBatchMetrics(tickets, G) {
  if (!tickets || !tickets.length || !G) return null;
  const n = tickets.length;
  const minV = G.main.min != null ? G.main.min : 1;
  const totalMainPool = G.main.max - minV + 1;
  const distinctMain = new Set(tickets.flatMap((t) => t.st.nums)).size;
  const mainCoverPct = +((distinctMain / totalMainPool) * 100).toFixed(1);

  // 组间平均重号
  let ovSum = 0;
  let ovCnt = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      ovSum += overlapCount(tickets[i].st.nums, tickets[j].st.nums);
      ovCnt++;
    }
  }
  const avgOverlap = ovCnt ? +(ovSum / ovCnt).toFixed(2) : 0;

  // 防平分指数（100 - 平均 shareRisk * 100）
  const antiCrowd = Math.round(
    tickets.reduce((s, t) => s + (1 - (t.shareRisk || 0)) * 100, 0) / n,
  );

  // 精确数学保底命中覆盖率（vs 独立随机机选）
  let hitRateLabel = '覆盖效率';
  let hitRatePct = mainCoverPct;
  let randomBasePct = null;
  let deltaPct = null;

  if (G.key === 'ssq') {
    const distinctBlue = new Set(tickets.map((t) => (t.extra || [])[0]).filter((v) => v != null)).size;
    hitRateLabel = '当期保底中奖率';
    hitRatePct = +((distinctBlue / 16) * 100).toFixed(1);
    randomBasePct = +((1 - (15 / 16) ** n) * 100).toFixed(1);
    deltaPct = +(hitRatePct - randomBasePct).toFixed(1);
  } else if (G.key === 'qxc') {
    const distinctLast = new Set(tickets.map((t) => (t.extra || [])[0]).filter((v) => v != null)).size;
    hitRateLabel = '当期保底中奖率';
    hitRatePct = +((distinctLast / 15) * 100).toFixed(1);
    randomBasePct = +((1 - (14 / 15) ** n) * 100).toFixed(1);
    deltaPct = +(hitRatePct - randomBasePct).toFixed(1);
  } else if (G.key === 'dlt') {
    // 精确遍历 C(12,2)=66 种后区开奖组合，计算本批至少命中 2 个后区（必中九等奖及以上）的精确概率
    const pairs = tickets.map((t) => new Set(t.extra || []));
    let hitTwo = 0;
    for (let a = 1; a <= 12; a++) {
      for (let b = a + 1; b <= 12; b++) {
        if (pairs.some((s) => s.has(a) && s.has(b))) hitTwo++;
      }
    }
    hitRateLabel = '后区双中保底率';
    hitRatePct = +((hitTwo / 66) * 100).toFixed(1);
    randomBasePct = +((1 - (65 / 66) ** n) * 100).toFixed(1);
    deltaPct = +(hitRatePct - randomBasePct).toFixed(1);
  } else if (G.type === 'combo') {
    const pickN = tickets[0].st.nums.length;
    const expectedRandomDistinct = +(totalMainPool * (1 - ((totalMainPool - pickN) / totalMainPool) ** n)).toFixed(1);
    hitRateLabel = '主号覆盖率';
    hitRatePct = mainCoverPct;
    randomBasePct = +((expectedRandomDistinct / totalMainPool) * 100).toFixed(1);
    deltaPct = +(hitRatePct - randomBasePct).toFixed(1);
  }

  return {
    distinctMain,
    totalMainPool,
    mainCoverPct,
    avgOverlap,
    antiCrowd,
    hitRateLabel,
    hitRatePct,
    randomBasePct,
    deltaPct,
  };
}
