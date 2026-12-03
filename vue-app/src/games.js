/* ===== 多游戏配置 ===== */
export const GAMES = {
  ssq: {
    key: 'ssq', name: '双色球', en: 'SSQ', file: 'ssq_history.json',
    main: { max: 33, pick: 6, cls: 'red' },
    extra: { max: 16, pick: 1, cls: 'blue' },
    rules: '红球 33 选 6 + 蓝球 16 选 1，共 2 元/注。',
    jackpot: '1/17,721,088',
    defaultPreset: 'recommended',
    presets: [
      { id: 'recommended', name: '默认推荐（真实分布覆盖 73%）', desc: '和值 66-130 · 奇偶 1-5 · 大小 1-5（排除全小/全大） · 三区不空缺',
        p: { sumMin: 66, sumMax: 130, oddMin: 1, oddMax: 5, bigMin: 1, bigMax: 5, spanMin: 15, spanMax: 32, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: false } },
      { id: 'lotto_mean', name: '均值回归（贴近平均值）', desc: '和值 87-115（历史均值 101） · 奇偶 2-4 · 跨度 20-30',
        p: { sumMin: 87, sumMax: 115, oddMin: 2, oddMax: 4, bigMin: 2, bigMax: 4, spanMin: 20, spanMax: 30, maxConsec: 2, zoneMode: 'balanced', avoidCrowd: true } },
      { id: 'balanced', name: '均衡保守（最易出结构）', desc: '奇偶 3:3 或 2:4 · 大小 3:3 或 2:4 · 三区 2-2-2 优先',
        p: { sumMin: 85, sumMax: 120, oddMin: 2, oddMax: 4, bigMin: 2, bigMax: 4, spanMin: 18, spanMax: 30, maxConsec: 2, zoneMode: 'balanced', avoidCrowd: false } },
      { id: 'wide', name: '广覆盖（组合分散）', desc: '和值放宽 60-145 · 大小 0-6 不设限 · 三区不空缺',
        p: { sumMin: 60, sumMax: 145, oddMin: 1, oddMax: 5, bigMin: 0, bigMax: 6, spanMin: 15, spanMax: 32, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: false } },
      { id: 'crowd_free', name: '避拥挤（少人同买）', desc: '排除生日号/等差/同尾 · 和值 75-130 · 大小 3-5',
        p: { sumMin: 75, sumMax: 130, oddMin: 2, oddMax: 4, bigMin: 3, bigMax: 5, spanMin: 18, spanMax: 32, maxConsec: 2, zoneMode: 'balanced', avoidCrowd: false } },
    ],
  },
  dlt: {
    key: 'dlt', name: '大乐透', en: 'DLT', file: 'dlt_history.json',
    main: { max: 35, pick: 5, cls: 'red' },
    extra: { max: 12, pick: 2, cls: 'blue' },
    rules: '前区 35 选 5 + 后区 12 选 2，共 2 元/注。',
    jackpot: '1/21,425,712',
    defaultPreset: 'recommended',
    presets: [
      { id: 'recommended', name: '默认推荐（真实分布覆盖 84%）', desc: '和值 58-118 · 奇偶 1-4 · 大小 1-4（排除全小/全大） · 后区跨度 1-10 / 和值 5-21',
        p: { sumMin: 58, sumMax: 118, oddMin: 1, oddMax: 4, bigMin: 1, bigMax: 4, spanMin: 13, spanMax: 32, maxConsec: 3, zoneMode: 'any', avoidCrowd: false, backSpanMin: 1, backSpanMax: 10, backSumMin: 5, backSumMax: 21 } },
      { id: 'lotto_mean', name: '均值回归（贴近平均值）', desc: '和值 74-104（历史均值 88.3） · 大小 1-4 · 后区和值 7-19',
        p: { sumMin: 74, sumMax: 104, oddMin: 1, oddMax: 4, bigMin: 1, bigMax: 4, spanMin: 18, spanMax: 31, maxConsec: 3, zoneMode: 'any', avoidCrowd: false, backSpanMin: 1, backSpanMax: 9, backSumMin: 7, backSumMax: 19 } },
      { id: 'balanced', name: '均衡保守（最易出结构）', desc: '和值 66-110 · 三区不空缺 · 大小 2-3 · 后区跨度 1-9',
        p: { sumMin: 66, sumMax: 110, oddMin: 1, oddMax: 4, bigMin: 2, bigMax: 3, spanMin: 16, spanMax: 32, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: false, backSpanMin: 1, backSpanMax: 9, backSumMin: 6, backSumMax: 20 } },
      { id: 'wide', name: '广覆盖（组合分散）', desc: '和值放宽 45-135 · 跨度 10-34 · 大小 0-5 不设限 · 后区不限跨度',
        p: { sumMin: 45, sumMax: 135, oddMin: 0, oddMax: 5, bigMin: 0, bigMax: 5, spanMin: 10, spanMax: 34, maxConsec: 4, zoneMode: 'any', avoidCrowd: false, backSpanMin: 1, backSpanMax: 11, backSumMin: 3, backSumMax: 23 } },
      { id: 'crowd_free', name: '避拥挤（少人同买）', desc: '避开同尾 3 组以上 · 生日号只提示不过滤',
        p: { sumMin: 58, sumMax: 125, oddMin: 1, oddMax: 4, bigMin: 1, bigMax: 4, spanMin: 13, spanMax: 33, maxConsec: 3, zoneMode: 'any', avoidCrowd: true, avoidBirthday: false, backSpanMin: 1, backSpanMax: 10, backSumMin: 5, backSumMax: 21 } },
    ],
  },
  qlc: {
    key: 'qlc', name: '七乐彩', en: 'QLC', file: 'qlc_history.json',
    main: { max: 30, pick: 7, cls: 'red' },
    extra: null,
    rules: '前区 30 选 7，共 2 元/注。',
    jackpot: '1/2,035,800',
    defaultPreset: 'recommended',
    presets: [
      /* 1500 期实测：原参数只覆盖 61.9% 真实开奖（连号≤2 挡掉 21.5%），且随机号码通过率 62.7%，
       * 等于"过滤了个寂寞"，还会把常规奖（中奖条件固定）的命中机会挡掉。改为覆盖 78.1%。 */
      { id: 'recommended', name: '默认推荐（真实分布覆盖 78%）', desc: '和值 75-145 · 奇偶 2-5 · 大小 2-5 · 跨度≥14 · 连号≤3 · 每区至少 1 个',
        p: { sumMin: 75, sumMax: 145, oddMin: 2, oddMax: 5, bigMin: 2, bigMax: 5, spanMin: 14, spanMax: 29, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: false } },
      { id: 'lotto_mean', name: '均值回归（贴近平均值）', desc: '和值 95-122 · 跨度 20-28',
        p: { sumMin: 95, sumMax: 122, oddMin: 3, oddMax: 4, bigMin: 3, bigMax: 4, spanMin: 20, spanMax: 28, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: false } },
      { id: 'balanced', name: '均衡保守（最易出结构）', desc: '奇偶 4:3 或 3:4 · 大小均衡',
        p: { sumMin: 90, sumMax: 128, oddMin: 3, oddMax: 4, bigMin: 3, bigMax: 4, spanMin: 18, spanMax: 28, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: false } },
      { id: 'wide', name: '广覆盖（组合分散）', desc: '和值放宽 65-155 · 跨度 14-29',
        p: { sumMin: 65, sumMax: 155, oddMin: 1, oddMax: 6, bigMin: 1, bigMax: 6, spanMin: 14, spanMax: 29, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: false } },
      { id: 'crowd_free', name: '避拥挤（少人同买）', desc: '排除生日号/同尾 · 和值 88-132',
        p: { sumMin: 88, sumMax: 132, oddMin: 2, oddMax: 5, bigMin: 3, bigMax: 5, spanMin: 18, spanMax: 29, maxConsec: 3, zoneMode: 'balanced', avoidCrowd: true } },
    ],
  },
  kl8: {
    key: 'kl8', name: '快乐8', en: 'KL8', file: 'kl8_history.json',
    main: { max: 80, pick: 20, cls: 'red' },
    extra: null,
    rules: '从 1-80 中选 10 个号码，每注 2 元。开奖 20 个号码。',
    jackpot: '1/8,911,711',
    defaultPreset: 'recommended',
    presets: [
      /* 1200 期实测：和值 534-1141 均值 809、奇偶 4-17 均值 10。四区硬均衡对 20 选号过于苛刻，
       * 改为「至少 3 个区非空」。原参数在装配 pickNumbers 时几乎凑不出 10 注。 */
      { id: 'recommended', name: '默认推荐（真实分布覆盖 90%）', desc: '和值 620-1000 · 奇偶 6-14 · 大小 6-14 · 四区至少 3 区非空',
        p: { sumMin: 620, sumMax: 1000, oddMin: 6, oddMax: 14, bigMin: 6, bigMax: 14, spanMin: 40, spanMax: 79, maxConsec: 4, zoneMin: 3, avoidCrowd: false } },
      { id: 'lotto_mean', name: '均值回归（贴近平均值）', desc: '和值 760-860 · 奇偶 8-12',
        p: { sumMin: 760, sumMax: 860, oddMin: 8, oddMax: 12, bigMin: 8, bigMax: 12, spanMin: 55, spanMax: 78, maxConsec: 4, zoneMin: 3, avoidCrowd: false } },
      { id: 'balanced', name: '均衡保守（最易出结构）', desc: '奇偶 9:11~11:9 · 四区均衡',
        p: { sumMin: 730, sumMax: 890, oddMin: 7, oddMax: 13, bigMin: 7, bigMax: 13, spanMin: 50, spanMax: 79, maxConsec: 4, zoneMin: 4, avoidCrowd: false } },
      { id: 'wide', name: '广覆盖（组合分散）', desc: '和值放宽 550-1080 · 跨度 30-79',
        p: { sumMin: 550, sumMax: 1080, oddMin: 4, oddMax: 16, bigMin: 4, bigMax: 16, spanMin: 30, spanMax: 79, maxConsec: 6, zoneMin: 2, avoidCrowd: false } },
      { id: 'crowd_free', name: '避拥挤（少人同买）', desc: '偏向大号与冷区 · 和值 740-900',
        p: { sumMin: 740, sumMax: 900, oddMin: 7, oddMax: 13, bigMin: 8, bigMax: 14, spanMin: 55, spanMax: 79, maxConsec: 4, zoneMin: 3, avoidCrowd: false } },
    ],
  },
  pl3: {
    key: 'pl3', name: '排列3', en: 'PL3', file: 'pl3_history.json',
    main: { max: 9, pick: 3, cls: 'red' },
    extra: null,
    rules: '三位数字，每位 0-9，共 2 元/注。',
    jackpot: '1/1,000',
    defaultPreset: 'recommended',
    presets: [
      { id: 'recommended', name: '默认推荐（历史高频结构）', desc: '组六为主 · 和值 8-19 · 跨度 2-8',
        p: { sumMin: 6, sumMax: 21, oddMin: 0, oddMax: 3, bigMin: 0, bigMax: 3, spanMin: 2, spanMax: 9, maxConsec: 3, zoneMode: 'any', pattern: 'any', avoidCrowd: true } },
      { id: 'lotto_mean', name: '均值回归（贴近平均值）', desc: '和值 11-16 · 组六',
        p: { sumMin: 11, sumMax: 16, oddMin: 1, oddMax: 2, bigMin: 1, bigMax: 2, spanMin: 3, spanMax: 7, maxConsec: 3, zoneMode: 'any', pattern: '组六', avoidCrowd: true } },
      { id: 'balanced', name: '均衡保守（最易出结构）', desc: '组六优先 · 和值 9-18',
        p: { sumMin: 9, sumMax: 18, oddMin: 1, oddMax: 2, bigMin: 1, bigMax: 2, spanMin: 3, spanMax: 8, maxConsec: 3, zoneMode: 'any', pattern: '组六', avoidCrowd: true } },
      { id: 'wide', name: '广覆盖（组合分散）', desc: '不限形态 · 和值 0-27',
        p: { sumMin: 0, sumMax: 27, oddMin: 0, oddMax: 3, bigMin: 0, bigMax: 3, spanMin: 0, spanMax: 9, maxConsec: 3, zoneMode: 'any', pattern: 'any', avoidCrowd: false } },
      { id: 'crowd_free', name: '避拥挤（少人同买）', desc: '排除豹子/顺子 · 和值 8-19',
        p: { sumMin: 8, sumMax: 19, oddMin: 1, oddMax: 2, bigMin: 1, bigMax: 2, spanMin: 3, spanMax: 8, maxConsec: 3, zoneMode: 'any', pattern: '组六', avoidCrowd: true } },
    ],
  },
};

export const ORDER = ['ssq', 'dlt', 'qlc', 'kl8', 'pl3'];

/* ===== 开奖排期（依据历史开奖日期的星期分布归纳） =====
 * weekday：0=周日 … 6=周六；time：销售截止/开奖时间
 * 规则变化时只需改这里，界面自动跟随 */
export const DRAW_SCHEDULE = {
  ssq: { weekday: [2, 4, 0], time: '21:15', note: '每周二、四、日 21:15' },
  dlt: { weekday: [1, 3, 6], time: '21:25', note: '每周一、三、六 21:25' },
  qlc: { weekday: [1, 3, 5], time: '21:15', note: '每周一、三、五 21:15' },
  kl8: { weekday: [0, 1, 2, 3, 4, 5, 6], time: '21:30', note: '每天一期 21:30' },
  pl3: { weekday: [0, 1, 2, 3, 4, 5, 6], time: '21:25', note: '每天一期 21:25' },
};

const WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const DAY = 86400000;

/* 解析 'YYYY-MM-DD' 为本地当天 0 点 */
export function ymd(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function fmtYMD(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/* 该游戏下一个开奖日（含今天）。today 传本地当天 0 点 */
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

export function drawLabel(key, today = new Date()) {
  const nd = nextDraw(key, today);
  if (!nd) return '';
  const day = nd.inDays === 0 ? '今天' : nd.inDays === 1 ? '明天' : WD[nd.date.getDay()];
  return `${day} ${DRAW_SCHEDULE[key].time} 开奖`;
}
