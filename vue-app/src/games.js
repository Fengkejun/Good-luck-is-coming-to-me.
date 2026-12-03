/* ===== 全 8 彩种配置与开奖日历（体彩 + 福彩全覆盖） ===== */
export const GAMES = {
  ssq: {
    key: 'ssq', name: '双色球', en: 'SSQ', category: 'fucai', categoryLabel: '福彩',
    type: 'combo', file: 'ssq_history.json',
    main: { min: 1, max: 33, pick: 6, cls: 'red' },
    extra: { min: 1, max: 16, pick: 1, cls: 'blue' },
    unitPrice: 2, supportsAdditional: false,
    rules: '红球 01-33 选 6 + 蓝球 01-16 选 1，共 2 元/注。',
    jackpot: '1/17,721,088',
    defaultPreset: 'recommended',
    presets: [
      { id: 'recommended', name: '默认推荐（真实分布覆盖 73%）', desc: '和值 66-130 · 奇偶 1-5 · 大小 1-5 · 三区不空缺',
        p: { sumMin: 66, sumMax: 130, oddMin: 1, oddMax: 5, bigMin: 1, bigMax: 5, spanMin: 15, spanMax: 32, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: false } },
      { id: 'lotto_mean', name: '均值回归（贴近平均值）', desc: '和值 87-115（历史均值 101） · 奇偶 2-4 · 跨度 20-30',
        p: { sumMin: 87, sumMax: 115, oddMin: 2, oddMax: 4, bigMin: 2, bigMax: 4, spanMin: 20, spanMax: 30, maxConsec: 2, zoneMode: 'balanced', avoidCrowd: true } },
      { id: 'balanced', name: '均衡保守（最易出结构）', desc: '奇偶 3:3 或 2:4 · 大小 3:3 或 2:4 · 三区 2-2-2 优先',
        p: { sumMin: 85, sumMax: 120, oddMin: 2, oddMax: 4, bigMin: 2, bigMax: 4, spanMin: 18, spanMax: 30, maxConsec: 2, zoneMode: 'balanced', avoidCrowd: false } },
      { id: 'wide', name: '广覆盖（组合分散）', desc: '和值放宽 60-145 · 大小 0-6 不设限 · 三区不空缺',
        p: { sumMin: 60, sumMax: 145, oddMin: 1, oddMax: 5, bigMin: 0, bigMax: 6, spanMin: 15, spanMax: 32, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: false } },
      { id: 'crowd_free', name: '避拥挤（少人同买）', desc: '排除生日号/等差/同尾 · 和值 75-130 · 大小 3-5',
        p: { sumMin: 75, sumMax: 130, oddMin: 2, oddMax: 4, bigMin: 3, bigMax: 5, spanMin: 18, spanMax: 32, maxConsec: 2, zoneMode: 'balanced', avoidCrowd: true, avoidBirthday: true } },
    ],
  },
  dlt: {
    key: 'dlt', name: '大乐透', en: 'DLT', category: 'ticai', categoryLabel: '体彩',
    type: 'combo', file: 'dlt_history.json',
    main: { min: 1, max: 35, pick: 5, cls: 'red' },
    extra: { min: 1, max: 12, pick: 2, cls: 'blue' },
    unitPrice: 2, additionalPrice: 3, supportsAdditional: true,
    rules: '前区 01-35 选 5 + 后区 01-12 选 2，基本 2 元/注，追加 3 元/注。',
    jackpot: '1/21,425,712',
    defaultPreset: 'recommended',
    presets: [
      { id: 'recommended', name: '默认推荐（真实分布覆盖 84%）', desc: '和值 58-118 · 奇偶 1-4 · 大小 1-4 · 后区跨度 1-10 / 和值 5-21',
        p: { sumMin: 58, sumMax: 118, oddMin: 1, oddMax: 4, bigMin: 1, bigMax: 4, spanMin: 13, spanMax: 32, maxConsec: 3, zoneMode: 'any', avoidCrowd: false, backSpanMin: 1, backSpanMax: 10, backSumMin: 5, backSumMax: 21 } },
      { id: 'lotto_mean', name: '均值回归（贴近平均值）', desc: '和值 74-104（历史均值 88.3） · 大小 1-4 · 后区和值 7-19',
        p: { sumMin: 74, sumMax: 104, oddMin: 1, oddMax: 4, bigMin: 1, bigMax: 4, spanMin: 18, spanMax: 31, maxConsec: 3, zoneMode: 'any', avoidCrowd: false, backSpanMin: 1, backSpanMax: 9, backSumMin: 7, backSumMax: 19 } },
      { id: 'balanced', name: '均衡保守（最易出结构）', desc: '和值 66-110 · 三区不空缺 · 大小 2-3 · 后区跨度 1-9',
        p: { sumMin: 66, sumMax: 110, oddMin: 1, oddMax: 4, bigMin: 2, bigMax: 3, spanMin: 16, spanMax: 32, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: false, backSpanMin: 1, backSpanMax: 9, backSumMin: 6, backSumMax: 20 } },
      { id: 'wide', name: '广覆盖（组合分散）', desc: '和值放宽 45-135 · 跨度 10-34 · 大小 0-5 不设限',
        p: { sumMin: 45, sumMax: 135, oddMin: 0, oddMax: 5, bigMin: 0, bigMax: 5, spanMin: 10, spanMax: 34, maxConsec: 4, zoneMode: 'any', avoidCrowd: false, backSpanMin: 1, backSpanMax: 11, backSumMin: 3, backSumMax: 23 } },
      { id: 'crowd_free', name: '避拥挤（少人同买）', desc: '避开同尾 3 组以上 · 生日号只提示不过滤',
        p: { sumMin: 58, sumMax: 125, oddMin: 1, oddMax: 4, bigMin: 1, bigMax: 4, spanMin: 13, spanMax: 33, maxConsec: 3, zoneMode: 'any', avoidCrowd: true, avoidBirthday: false, backSpanMin: 1, backSpanMax: 10, backSumMin: 5, backSumMax: 21 } },
    ],
  },
  qxc: {
    key: 'qxc', name: '七星彩', en: 'QXC', category: 'ticai', categoryLabel: '体彩',
    type: 'digit', file: 'qxc_history.json',
    main: { min: 0, max: 9, pick: 6, cls: 'red' },
    extra: { min: 0, max: 14, pick: 1, cls: 'blue' },
    unitPrice: 2, supportsAdditional: false,
    rules: '前 6 位每位 0-9（可重复）+ 第 7 位 0-14，共 2 元/注。',
    jackpot: '1/15,000,000',
    defaultPreset: 'recommended',
    presets: [
      { id: 'recommended', name: '默认推荐（前 6 位高频结构）', desc: '和值 16-38 · 奇偶 1-5 · 大小 1-5 · 跨度 4-9',
        p: { sumMin: 16, sumMax: 38, oddMin: 1, oddMax: 5, bigMin: 1, bigMax: 5, spanMin: 4, spanMax: 9, maxConsec: 4, zoneMode: 'any', avoidCrowd: true } },
      { id: 'lotto_mean', name: '均值回归（贴近平均值 27）', desc: '和值 21-33 · 奇偶 2-4 · 大小 2-4',
        p: { sumMin: 21, sumMax: 33, oddMin: 2, oddMax: 4, bigMin: 2, bigMax: 4, spanMin: 5, spanMax: 9, maxConsec: 3, zoneMode: 'any', avoidCrowd: true } },
      { id: 'balanced', name: '均衡保守（3:3 / 2:4）', desc: '和值 20-34 · 跨度 5-9',
        p: { sumMin: 20, sumMax: 34, oddMin: 2, oddMax: 4, bigMin: 2, bigMax: 4, spanMin: 5, spanMax: 9, maxConsec: 3, zoneMode: 'any', avoidCrowd: false } },
      { id: 'wide', name: '广覆盖（全空间 Crypto 随机）', desc: '和值 0-54 不限 · 奇偶/大小不限',
        p: { sumMin: 0, sumMax: 54, oddMin: 0, oddMax: 6, bigMin: 0, bigMax: 6, spanMin: 0, spanMax: 9, maxConsec: 6, zoneMode: 'any', avoidCrowd: false } },
    ],
  },
  kl8: {
    key: 'kl8', name: '快乐8', en: 'KL8', category: 'fucai', categoryLabel: '福彩',
    type: 'combo', file: 'kl8_history.json',
    main: { min: 1, max: 80, pick: 10, drawPick: 20, cls: 'red' },
    extra: null,
    unitPrice: 2, supportsAdditional: false,
    defaultPlayType: '10',
    playTypes: [
      { id: '10', name: '选十（10码）', pick: 10 },
      { id: '9', name: '选九（9码）', pick: 9 },
      { id: '8', name: '选八（8码）', pick: 8 },
      { id: '7', name: '选七（7码）', pick: 7 },
      { id: '6', name: '选六（6码）', pick: 6 },
      { id: '5', name: '选五（5码）', pick: 5 },
      { id: '4', name: '选四（4码）', pick: 4 },
      { id: '3', name: '选三（3码）', pick: 3 },
      { id: '2', name: '选二（2码）', pick: 2 },
      { id: '1', name: '选一（1码）', pick: 1 },
      { id: '20', name: '开奖模拟（20码）', pick: 20 },
    ],
    rules: '从 01-80 中开奖 20 个号码；投注支持选一至选十，每注 2 元。',
    jackpot: '1/8,911,711（选十）',
    defaultPreset: 'recommended',
    presets: [
      { id: 'recommended', name: '默认推荐（均衡分布）', desc: '四区均衡覆盖 · 奇偶/大小按玩法自适应',
        p: { sumMin: 260, sumMax: 560, oddMin: 3, oddMax: 7, bigMin: 3, bigMax: 7, spanMin: 40, spanMax: 79, maxConsec: 3, zoneMin: 3, avoidCrowd: false } },
      { id: 'lotto_mean', name: '均值回归（贴近中心）', desc: '和值贴近均值 40.5×选号数 · 奇偶均衡',
        p: { sumMin: 330, sumMax: 480, oddMin: 4, oddMax: 6, bigMin: 4, bigMax: 6, spanMin: 50, spanMax: 78, maxConsec: 3, zoneMin: 3, avoidCrowd: false } },
      { id: 'balanced', name: '四区全覆盖', desc: '每 20 码一区，四区均有落号',
        p: { sumMin: 300, sumMax: 510, oddMin: 3, oddMax: 7, bigMin: 3, bigMax: 7, spanMin: 50, spanMax: 79, maxConsec: 3, zoneMin: 4, avoidCrowd: false } },
      { id: 'wide', name: '广覆盖（Crypto 自由随机）', desc: '放宽全部区间约束',
        p: { sumMin: 1, sumMax: 1600, oddMin: 0, oddMax: 20, bigMin: 0, bigMax: 20, spanMin: 0, spanMax: 79, maxConsec: 10, zoneMin: 1, avoidCrowd: false } },
    ],
  },
  qlc: {
    key: 'qlc', name: '七乐彩', en: 'QLC', category: 'fucai', categoryLabel: '福彩',
    type: 'combo', file: 'qlc_history.json',
    main: { min: 1, max: 30, pick: 7, cls: 'red' },
    extra: null,
    hasSpecialDrawBall: true, // 开奖时有 1 个特别号用于二/四/六等奖兑奖，投注只需选 7 码
    unitPrice: 2, supportsAdditional: false,
    rules: '01-30 选 7 个基本号，开奖含 7 基本号 + 1 特别号，2 元/注。',
    jackpot: '1/2,035,800',
    defaultPreset: 'recommended',
    presets: [
      { id: 'recommended', name: '默认推荐（真实分布覆盖 78%）', desc: '和值 75-145 · 奇偶 2-5 · 大小 2-5 · 跨度≥14 · 连号≤3 · 每区至少 1 个',
        p: { sumMin: 75, sumMax: 145, oddMin: 2, oddMax: 5, bigMin: 2, bigMax: 5, spanMin: 14, spanMax: 29, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: false } },
      { id: 'lotto_mean', name: '均值回归（贴近平均值）', desc: '和值 95-122 · 跨度 20-28',
        p: { sumMin: 95, sumMax: 122, oddMin: 3, oddMax: 4, bigMin: 3, bigMax: 4, spanMin: 20, spanMax: 28, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: false } },
      { id: 'balanced', name: '均衡保守（最易出结构）', desc: '奇偶 4:3 或 3:4 · 大小均衡',
        p: { sumMin: 90, sumMax: 128, oddMin: 3, oddMax: 4, bigMin: 3, bigMax: 4, spanMin: 18, spanMax: 28, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: false } },
      { id: 'wide', name: '广覆盖（组合分散）', desc: '和值放宽 65-155 · 跨度 14-29',
        p: { sumMin: 65, sumMax: 155, oddMin: 1, oddMax: 6, bigMin: 1, bigMax: 6, spanMin: 14, spanMax: 29, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: false } },
      { id: 'crowd_free', name: '避拥挤（少人同买）', desc: '排除同尾过多 · 和值 88-132',
        p: { sumMin: 88, sumMax: 132, oddMin: 2, oddMax: 5, bigMin: 3, bigMax: 5, spanMin: 18, spanMax: 29, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: true } },
    ],
  },
  fc3d: {
    key: 'fc3d', name: '福彩3D', en: 'FC3D', category: 'fucai', categoryLabel: '福彩',
    type: 'digit', file: 'fc3d_history.json',
    main: { min: 0, max: 9, pick: 3, cls: 'red' },
    extra: null,
    unitPrice: 2, supportsAdditional: false,
    defaultPlayType: 'direct',
    playTypes: [
      { id: 'direct', name: '直选（1040元）', pick: 3 },
      { id: 'group3', name: '组选三（346元）', pick: 3 },
      { id: 'group6', name: '组选六（173元）', pick: 3 },
    ],
    rules: '三位数字，每位 0-9（可重复），支持直选/组三/组六，2 元/注。',
    jackpot: '1/1,000（直选）',
    defaultPreset: 'recommended',
    presets: [
      { id: 'recommended', name: '默认推荐（高频结构）', desc: '和值 6-21 · 跨度 2-9',
        p: { sumMin: 6, sumMax: 21, oddMin: 0, oddMax: 3, bigMin: 0, bigMax: 3, spanMin: 2, spanMax: 9, maxConsec: 3, zoneMode: 'any', pattern: 'any', avoidCrowd: true } },
      { id: 'lotto_mean', name: '均值回归（和值 11-16）', desc: '和值 11-16 · 奇偶 1-2 · 组六',
        p: { sumMin: 11, sumMax: 16, oddMin: 1, oddMax: 2, bigMin: 1, bigMax: 2, spanMin: 3, spanMax: 7, maxConsec: 3, zoneMode: 'any', pattern: '组六', avoidCrowd: true } },
      { id: 'balanced', name: '均衡保守（组六优先）', desc: '组六 · 和值 9-18',
        p: { sumMin: 9, sumMax: 18, oddMin: 1, oddMax: 2, bigMin: 1, bigMax: 2, spanMin: 3, spanMax: 8, maxConsec: 3, zoneMode: 'any', pattern: '组六', avoidCrowd: true } },
      { id: 'wide', name: '广覆盖（000-999 全空间）', desc: '不限形态与和值',
        p: { sumMin: 0, sumMax: 27, oddMin: 0, oddMax: 3, bigMin: 0, bigMax: 3, spanMin: 0, spanMax: 9, maxConsec: 3, zoneMode: 'any', pattern: 'any', avoidCrowd: false } },
    ],
  },
  pl3: {
    key: 'pl3', name: '排列3', en: 'PL3', category: 'ticai', categoryLabel: '体彩',
    type: 'digit', file: 'pl3_history.json',
    main: { min: 0, max: 9, pick: 3, cls: 'red' },
    extra: null,
    unitPrice: 2, supportsAdditional: false,
    defaultPlayType: 'direct',
    playTypes: [
      { id: 'direct', name: '直选（1040元）', pick: 3 },
      { id: 'group3', name: '组选三（346元）', pick: 3 },
      { id: 'group6', name: '组选六（173元）', pick: 3 },
    ],
    rules: '三位数字，每位 0-9（可重复），支持直选/组三/组六，2 元/注。',
    jackpot: '1/1,000（直选）',
    defaultPreset: 'recommended',
    presets: [
      { id: 'recommended', name: '默认推荐（历史高频结构）', desc: '和值 6-21 · 跨度 2-9',
        p: { sumMin: 6, sumMax: 21, oddMin: 0, oddMax: 3, bigMin: 0, bigMax: 3, spanMin: 2, spanMax: 9, maxConsec: 3, zoneMode: 'any', pattern: 'any', avoidCrowd: true } },
      { id: 'lotto_mean', name: '均值回归（贴近平均值）', desc: '和值 11-16 · 组六',
        p: { sumMin: 11, sumMax: 16, oddMin: 1, oddMax: 2, bigMin: 1, bigMax: 2, spanMin: 3, spanMax: 7, maxConsec: 3, zoneMode: 'any', pattern: '组六', avoidCrowd: true } },
      { id: 'balanced', name: '均衡保守（最易出结构）', desc: '组六优先 · 和值 9-18',
        p: { sumMin: 9, sumMax: 18, oddMin: 1, oddMax: 2, bigMin: 1, bigMax: 2, spanMin: 3, spanMax: 8, maxConsec: 3, zoneMode: 'any', pattern: '组六', avoidCrowd: true } },
      { id: 'wide', name: '广覆盖（000-999 全空间）', desc: '不限形态 · 和值 0-27',
        p: { sumMin: 0, sumMax: 27, oddMin: 0, oddMax: 3, bigMin: 0, bigMax: 3, spanMin: 0, spanMax: 9, maxConsec: 3, zoneMode: 'any', pattern: 'any', avoidCrowd: false } },
      { id: 'crowd_free', name: '避拥挤（少人同买）', desc: '排除豹子/顺子 · 和值 8-19',
        p: { sumMin: 8, sumMax: 19, oddMin: 1, oddMax: 2, bigMin: 1, bigMax: 2, spanMin: 3, spanMax: 8, maxConsec: 3, zoneMode: 'any', pattern: '组六', avoidCrowd: true } },
    ],
  },
  pl5: {
    key: 'pl5', name: '排列5', en: 'PL5', category: 'ticai', categoryLabel: '体彩',
    type: 'digit', file: 'pl5_history.json',
    main: { min: 0, max: 9, pick: 5, cls: 'red' },
    extra: null,
    unitPrice: 2, supportsAdditional: false,
    rules: '五位数字，每位 0-9（可重复），按位全中奖金 100,000 元，2 元/注。',
    jackpot: '1/100,000',
    defaultPreset: 'recommended',
    presets: [
      { id: 'recommended', name: '默认推荐（高频和值 13-32）', desc: '和值 13-32 · 奇偶 1-4 · 跨度 4-9',
        p: { sumMin: 13, sumMax: 32, oddMin: 1, oddMax: 4, bigMin: 1, bigMax: 4, spanMin: 4, spanMax: 9, maxConsec: 4, zoneMode: 'any', avoidCrowd: true } },
      { id: 'lotto_mean', name: '均值回归（贴近平均值 22.5）', desc: '和值 17-28 · 奇偶 2-3 · 大小 2-3',
        p: { sumMin: 17, sumMax: 28, oddMin: 2, oddMax: 3, bigMin: 2, bigMax: 3, spanMin: 5, spanMax: 9, maxConsec: 3, zoneMode: 'any', avoidCrowd: true } },
      { id: 'balanced', name: '均衡保守', desc: '和值 15-30 · 跨度 5-9',
        p: { sumMin: 15, sumMax: 30, oddMin: 1, oddMax: 4, bigMin: 1, bigMax: 4, spanMin: 5, spanMax: 9, maxConsec: 3, zoneMode: 'any', avoidCrowd: false } },
      { id: 'wide', name: '广覆盖（00000-99999 全空间）', desc: '不限和值与奇偶',
        p: { sumMin: 0, sumMax: 45, oddMin: 0, oddMax: 5, bigMin: 0, bigMax: 5, spanMin: 0, spanMax: 9, maxConsec: 5, zoneMode: 'any', avoidCrowd: false } },
    ],
  },
};

export const ORDER = ['ssq', 'dlt', 'qxc', 'kl8', 'qlc', 'fc3d', 'pl3', 'pl5'];

export const DRAW_SCHEDULE = {
  ssq: { weekday: [2, 4, 0], time: '21:15', note: '每周二、四、日 21:15' },
  dlt: { weekday: [1, 3, 6], time: '21:25', note: '每周一、三、六 21:25' },
  qxc: { weekday: [2, 5, 0], time: '21:25', note: '每周二、五、日 21:25' },
  qlc: { weekday: [1, 3, 5], time: '21:15', note: '每周一、三、五 21:15' },
  kl8: { weekday: [0, 1, 2, 3, 4, 5, 6], time: '21:30', note: '每天一期 21:30' },
  fc3d: { weekday: [0, 1, 2, 3, 4, 5, 6], time: '21:15', note: '每天一期 21:15' },
  pl3: { weekday: [0, 1, 2, 3, 4, 5, 6], time: '21:25', note: '每天一期 21:25' },
  pl5: { weekday: [0, 1, 2, 3, 4, 5, 6], time: '21:25', note: '每天一期 21:25' },
};

const WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const DAY = 86400000;

export function ymd(s) {
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function fmtYMD(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function nextDraw(key, today = new Date()) {
  const sc = DRAW_SCHEDULE[key];
  if (!sc) return null;
  const base = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  for (let i = 0; i < 8; i++) {
    const d = new Date(base.getTime() + i * DAY);
    if (sc.weekday.includes(d.getDay())) {
      const [h, mi] = sc.time.split(':').map(Number);
      const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, mi);
      return { date: d, inDays: i, at, passed: at.getTime() <= today.getTime() };
    }
  }
  return null;
}

/**
 * 计算下一期待开奖期号（如果当天已过开奖时间则自动顺延至下一个开奖日）
 */
export function nextUpcomingDraw(key, now = new Date()) {
  const sc = DRAW_SCHEDULE[key];
  if (!sc) return null;
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let i = 0; i < 10; i++) {
    const d = new Date(base.getTime() + i * DAY);
    if (!sc.weekday.includes(d.getDay())) continue;
    const [h, mi] = sc.time.split(':').map(Number);
    const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, mi);
    if (at.getTime() > now.getTime()) {
      return { date: d, dateStr: fmtYMD(d), inDays: i, at };
    }
  }
  return null;
}

export function estimateNextIssue(key, lastDraw, now = new Date()) {
  const sc = DRAW_SCHEDULE[key];
  const nd = nextUpcomingDraw(key, now);
  if (!sc || !nd) return { code: '', drawDate: '', at: null };
  if (!lastDraw || !/^\d+$/.test(String(lastDraw.code))) {
    return { code: '', drawDate: nd.dateStr, at: nd.at };
  }
  const cur = ymd(lastDraw.date);
  const gap = Math.round((ymd(nd.dateStr) - cur) / DAY);
  let step = 0;
  for (let i = 1; i <= gap; i++) {
    const d = new Date(cur.getTime() + i * DAY);
    if (sc.weekday.includes(d.getDay())) step++;
  }
  if (step <= 0) step = 1;
  const codeStr = String(lastDraw.code);
  const lastYear = cur.getFullYear();
  if (nd.date.getFullYear() !== lastYear) {
    let inNewYear = 0;
    for (let i = 1; i <= gap; i++) {
      const d = new Date(cur.getTime() + i * DAY);
      if (d.getFullYear() === nd.date.getFullYear() && sc.weekday.includes(d.getDay())) inNewYear++;
    }
    const prefix = codeStr.length >= 7
      ? String(nd.date.getFullYear())
      : String(nd.date.getFullYear()).slice(2);
    return { code: `${prefix}${String(Math.max(1, inNewYear)).padStart(3, '0')}`, drawDate: nd.dateStr, at: nd.at };
  }
  const nextNum = Number(codeStr) + step;
  return { code: String(nextNum).padStart(codeStr.length, '0'), drawDate: nd.dateStr, at: nd.at };
}

export function drawLabel(key, today = new Date()) {
  const nd = nextDraw(key, today);
  if (!nd) return '';
  const day = nd.inDays === 0 ? '今天' : nd.inDays === 1 ? '明天' : WD[nd.date.getDay()];
  return `${day} ${DRAW_SCHEDULE[key].time} 开奖`;
}
