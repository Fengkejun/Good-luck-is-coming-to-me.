/* ===== 多游戏配置：规则 / 结构统计 / 结构维度 / 评分侧重点 =====
 * 所有概率与结构参数均来自本地真实开奖数据统计（快照见 data/*_history.json）
 */

const GAMES = {
  ssq: {
    key: 'ssq', name: '双色球', en: 'SSQ', file: 'ssq_history.json',
    main: { label: '红球', pick: 6, max: 33, cls: 'r' },
    extra: { label: '蓝球', pick: 1, max: 16, cls: 'b' },
    jackpot: '1 / 17,721,088',
    rules: '红球 33 选 6 + 蓝球 16 选 1，共 2 元/注。一等奖概率 1/17,721,088。',
    presets: [
      { id: 'recommended', name: '默认推荐（历史高频结构）', desc: '和值 78-126 · 奇偶 2-4 · 大小 2-4 · 每区至少 1 个' },
      { id: 'lotto_mean', name: '均值回归（贴近平均值）', desc: '和值 90-116 · 奇偶 2-4 · 跨度 20-30' },
      { id: 'balanced', name: '均衡保守（最易出结构）', desc: '奇偶 3:3 或 2:4 · 大小 3:3 或 2:4 · 三区 2-2-2 优先' },
      { id: 'wide', name: '广覆盖（组合分散）', desc: '和值放宽 60-145 · 跨度 15-32 · 优先组间低重号' },
      { id: 'crowd_free', name: '避拥挤（少人同买）', desc: '排除生日号/等差/同尾 · 和值 75-130' },
    ],
    defaultPreset: 'recommended',
    filterKeys: ['sum', 'odd', 'big', 'span', 'zone', 'consec'],
  },

  dlt: {
    key: 'dlt', name: '大乐透', en: 'DLT', file: 'dlt_history.json',
    main: { label: '前区', pick: 5, max: 35, cls: 'r' },
    extra: { label: '后区', pick: 2, max: 12, cls: 'b' },
    jackpot: '1 / 21,425,712',
    rules: '前区 35 选 5 + 后区 12 选 2，追加投注可提升单注奖金。一等奖概率 1/21,425,712。',
    presets: [
      { id: 'recommended', name: '默认推荐（真实分布覆盖 86%）', desc: '前区和值 58-118 · 奇偶 1-4 · 大小 1-4 · 后区跨度 1-10 / 和值 5-21' },
      { id: 'lotto_mean', name: '均值回归（贴近平均值）', desc: '前区和值 74-104（历史均值 88.3） · 后区和值 7-19' },
      { id: 'balanced', name: '均衡保守（最易出结构）', desc: '和值 66-110 · 三区不空缺 · 后区跨度 1-9' },
      { id: 'wide', name: '广覆盖（组合分散）', desc: '和值放宽 45-135 · 跨度 10-34 · 后区不限跨度' },
      { id: 'crowd_free', name: '避拥挤（少人同买）', desc: '避开同尾 3 组以上 · 生日号只提示不过滤' },
    ],
    defaultPreset: 'recommended',
    filterKeys: ['sum', 'odd', 'big', 'span', 'consec'],
  },

  qlc: {
    key: 'qlc', name: '七乐彩', en: 'QLC', file: 'qlc_history.json',
    main: { label: '基本号', pick: 7, max: 30, cls: 'r' },
    extra: { label: '特别号', pick: 1, max: 30, cls: 'b' },
    jackpot: '1 / 2,035,800',
    rules: '30 选 7 个基本号 + 1 个特别号，每周一三五开奖。一等奖概率 1/2,035,800。',
    presets: [
      { id: 'recommended', name: '默认推荐（历史高频结构）', desc: '和值 92-124 · 奇偶 3-5 · 大小 3-5 · 三区 0 空缺' },
      { id: 'lotto_mean', name: '均值回归（贴近平均值）', desc: '和值 100-116（历史均值 108.2）' },
      { id: 'balanced', name: '均衡保守（最易出结构）', desc: '奇偶 4:3 或 3:4 · 大小 4:3 或 3:4' },
      { id: 'wide', name: '广覆盖（组合分散）', desc: '和值放宽 75-140 · 跨度 18-29' },
      { id: 'crowd_free', name: '避拥挤（少人同买）', desc: '排除全小号/等差/同尾集中' },
    ],
    defaultPreset: 'recommended',
    filterKeys: ['sum', 'odd', 'big', 'span', 'zone', 'consec'],
  },

  kl8: {
    key: 'kl8', name: '快乐8', en: 'KL8', file: 'kl8_history.json',
    main: { label: '开奖号', pick: 20, max: 80, cls: 'r' },
    extra: null,
    jackpot: '选十中十 1 / 8,911,711',
    rules: '80 个号码开 20 个。玩法「选一」到「选十」，命中个数决定奖金。选十中十概率 1/8,911,711。',
    presets: [
      { id: 'recommended', name: '默认推荐（历史高频结构）', desc: '和值 740-880 · 奇数 8-12 · 大小 8-12 · 四区均衡' },
      { id: 'lotto_mean', name: '均值回归（贴近平均值）', desc: '和值 780-840（历史均值 809.3）' },
      { id: 'balanced', name: '均衡保守（最易出结构）', desc: '奇数 10 · 大小各 10 · 四区各 5' },
      { id: 'wide', name: '广覆盖（组合分散）', desc: '和值放宽 600-1000 · 连号不限' },
      { id: 'crowd_free', name: '避拥挤（少人同买）', desc: '避开 1-20 全选/生日号密集区' },
    ],
    defaultPreset: 'recommended',
    filterKeys: ['sum', 'odd', 'big', 'zone'],
  },

  pl3: {
    key: 'pl3', name: '排列3', en: 'PL3', file: 'pl3_history.json',
    main: { label: '开奖号', pick: 3, max: 9, cls: 'r', digits: true },
    extra: null,
    jackpot: '直选 1 / 1,000',
    rules: '000-999 三位数，直选中奖 1040 元、组三 346 元、组六 173 元。直选概率 1/1000。',
    presets: [
      { id: 'recommended', name: '默认推荐（历史高频结构）', desc: '和值 8-18 · 组六为主（70.8%）' },
      { id: 'lotto_mean', name: '均值回归（贴近平均值）', desc: '和值 12-16（历史最密集）' },
      { id: 'balanced', name: '均衡保守（最易出结构）', desc: '奇数 1-2 个 · 组六优先' },
      { id: 'wide', name: '广覆盖（组合分散）', desc: '含组三（28.3%）与和值 6-22' },
      { id: 'crowd_free', name: '避拥挤（少人同买）', desc: '排除顺子/豹子/同尾等大众选择' },
    ],
    defaultPreset: 'recommended',
    filterKeys: ['sum', 'odd', 'pattern'],
  },
};

/* ---------- 通用采样 ---------- */
function weightedSample(pool, weights, k) {
  /* 无权重时用部分 Fisher-Yates：O(n) 且分布均匀（原实现在 k 接近池大小时偏小偏连续，
     快乐8 抽 20/80 时会产生大量结构性不合格候选） */
  if (!weights) {
    const arr = pool.slice();
    const kk = Math.min(k, arr.length);
    for (let i = 0; i < kk; i++) {
      const j = i + Math.floor(Math.random() * (arr.length - i));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr.slice(0, kk);
  }
  const items = pool.map((v, i) => ({ v, w: Math.max(weights ? weights[i] : 1, 1e-6) }));
  const res = [];
  while (res.length < k && items.length) {
    const tot = items.reduce((s, x) => s + x.w, 0);
    let r = Math.random() * tot, idx = 0;
    for (let i = 0; i < items.length; i++) { r -= items[i].w; if (r <= 0) { idx = i; break; } idx = i; }
    res.push(items[idx].v); items.splice(idx, 1);
  }
  return res;
}
const uniqSorted = a => [...new Set(a)].sort((x, y) => x - y);
