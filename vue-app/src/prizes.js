/* ===== 全 8 彩种官方规则兑奖与验票引擎 =====
 * 严格遵循中国福彩 / 中国体彩现行规则：
 *   - 双色球 (ssq)：一~六等奖
 *   - 大乐透 (dlt)：一~九等奖（含追加奖金计算）
 *   - 七星彩 (qxc)：按位匹配一~六等奖
 *   - 七乐彩 (qlc)：7基本号+1特别号 一~七等奖
 *   - 福彩3D (fc3d) / 排列3 (pl3)：直选 / 组三 / 组六
 *   - 排列5 (pl5)：直选 100,000 元
 *   - 快乐8 (kl8)：选一至选十完整官方奖级表（含选7~10中0保底2元）
 */

export const PRIZE_LABEL = {
  1: '一等奖', 2: '二等奖', 3: '三等奖', 4: '四等奖', 5: '五等奖',
  6: '六等奖', 7: '七等奖', 8: '八等奖', 9: '九等奖',
};

const FIXED_SSQ = { 3: 3000, 4: 200, 5: 10, 6: 5 };
const FIXED_DLT = { 3: 10000, 4: 3000, 5: 300, 6: 200, 7: 100, 8: 15, 9: 5 };
const FIXED_QXC = { 3: 3000, 4: 500, 5: 30, 6: 5 };
const FIXED_QLC = { 4: 200, 5: 50, 6: 10, 7: 5 };

/* 快乐8 选1~选10 官方单注奖金表（元），null 表示浮动奖（选十中十上限 500 万） */
const KL8_PAYOUT = {
  10: { 10: null, 9: 8000, 8: 800, 7: 80, 6: 5, 5: 3, 0: 2 },
  9: { 9: 300000, 8: 2000, 7: 200, 6: 20, 5: 5, 4: 3, 0: 2 },
  8: { 8: 50000, 7: 800, 6: 88, 5: 10, 4: 3, 0: 2 },
  7: { 7: 10000, 6: 288, 5: 28, 4: 4, 0: 2 },
  6: { 6: 3000, 5: 30, 4: 10, 3: 3 },
  5: { 5: 1000, 4: 21, 3: 3 },
  4: { 4: 100, 3: 5, 2: 3 },
  3: { 3: 53, 2: 3 },
  2: { 2: 19 },
  1: { 1: 4.6 },
};

function parseAmount(raw) {
  if (raw == null) return 0;
  const n = Number(String(raw).replace(/[^\d.]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function lookupDetailAmount(drawDetail, levelName) {
  if (!drawDetail || !Array.isArray(drawDetail.prizes)) return 0;
  const hit = drawDetail.prizes.find((p) => p && String(p.level).trim() === levelName);
  return hit ? parseAmount(hit.amount) : 0;
}

function digitCounts(arr) {
  const m = new Map();
  arr.forEach((v) => m.set(v, (m.get(v) || 0) + 1));
  return m;
}

function sameMultiset(a, b) {
  if (a.length !== b.length) return false;
  const ma = digitCounts(a);
  const mb = digitCounts(b);
  if (ma.size !== mb.size) return false;
  for (const [k, v] of ma) if (mb.get(k) !== v) return false;
  return true;
}

/**
 * 核对单注号码与某一期开奖结果
 * @param {string} gameKey ssq | dlt | qxc | kl8 | qlc | fc3d | pl3 | pl5
 * @param {{ nums: number[], extra?: number[], playType?: string, multiple?: number, additional?: boolean }} ticket
 * @param {{ main: number[], extra?: number[], code?: string, date?: string }} draw
 * @param {{ prizes?: Array<{level:string, count:string, amount:string}> } | null} drawDetail 可选官方奖金明细
 */
export function evaluateTicket(gameKey, ticket, draw, drawDetail = null) {
  const nums = (ticket.nums || []).map(Number);
  const extra = (ticket.extra || []).map(Number);
  const multiple = Math.max(1, Number(ticket.multiple) || 1);
  const additional = Boolean(ticket.additional && gameKey === 'dlt');
  const drawMain = (draw.main || []).map(Number);
  const drawExtra = (draw.extra || []).map(Number);

  const hitMainIndices = [];
  const hitExtraIndices = [];
  let level = 0;
  let levelName = '未中奖';
  let unitAmount = 0;
  let isFloating = false;

  if (gameKey === 'ssq') {
    const drawSet = new Set(drawMain);
    nums.forEach((v, idx) => { if (drawSet.has(v)) hitMainIndices.push(idx); });
    const drawBlue = drawExtra[0];
    extra.forEach((v, idx) => { if (v === drawBlue) hitExtraIndices.push(idx); });
    const h = hitMainIndices.length;
    const b = hitExtraIndices.length;
    if (h === 6 && b === 1) level = 1;
    else if (h === 6) level = 2;
    else if (h === 5 && b === 1) level = 3;
    else if (h === 5 || (h === 4 && b === 1)) level = 4;
    else if (h === 4 || (h === 3 && b === 1)) level = 5;
    else if (b === 1) level = 6; // 官方规则：中蓝球即六等奖（2+1 / 1+1 / 0+1）

    if (level > 0) {
      levelName = PRIZE_LABEL[level];
      if (level <= 2) {
        isFloating = true;
        unitAmount = lookupDetailAmount(drawDetail, levelName);
      } else {
        unitAmount = FIXED_SSQ[level] || 0;
      }
    }
  } else if (gameKey === 'dlt') {
    const drawSet = new Set(drawMain);
    const extraSet = new Set(drawExtra);
    nums.forEach((v, idx) => { if (drawSet.has(v)) hitMainIndices.push(idx); });
    extra.forEach((v, idx) => { if (extraSet.has(v)) hitExtraIndices.push(idx); });
    const h = hitMainIndices.length;
    const b = hitExtraIndices.length;
    if (h === 5 && b === 2) level = 1;
    else if (h === 5 && b === 1) level = 2;
    else if (h === 5 && b === 0) level = 3;
    else if (h === 4 && b === 2) level = 4;
    else if (h === 4 && b === 1) level = 5;
    else if (h === 3 && b === 2) level = 6;
    else if (h === 4 && b === 0) level = 7;
    else if ((h === 3 && b === 1) || (h === 2 && b === 2)) level = 8;
    else if ((h === 3 && b === 0) || (h === 1 && b === 2) || (h === 2 && b === 1) || (h === 0 && b === 2)) level = 9;

    if (level > 0) {
      levelName = PRIZE_LABEL[level] + (additional && level <= 2 ? '(含追加)' : '');
      if (level <= 2) {
        isFloating = true;
        const baseAmt = lookupDetailAmount(drawDetail, PRIZE_LABEL[level]);
        const addAmt = additional
          ? (lookupDetailAmount(drawDetail, `${PRIZE_LABEL[level]}(追加)`) || Math.round(baseAmt * 0.8))
          : 0;
        unitAmount = baseAmt + addAmt;
      } else {
        unitAmount = FIXED_DLT[level] || 0;
      }
    }
  } else if (gameKey === 'qxc') {
    for (let i = 0; i < Math.min(6, nums.length, drawMain.length); i++) {
      if (nums[i] === drawMain[i]) hitMainIndices.push(i);
    }
    if (extra.length && drawExtra.length && extra[0] === drawExtra[0]) {
      hitExtraIndices.push(0);
    }
    const f = hitMainIndices.length;
    const b = hitExtraIndices.length;
    if (f === 6 && b === 1) level = 1;
    else if (f === 6 && b === 0) level = 2;
    else if (f === 5 && b === 1) level = 3;
    else if ((f === 5 && b === 0) || (f === 4 && b === 1)) level = 4;
    else if ((f === 4 && b === 0) || (f === 3 && b === 1)) level = 5;
    else if ((f === 3 && b === 0) || (f === 2 && b === 1) || (f === 1 && b === 1) || (f === 0 && b === 1)) level = 6;

    if (level > 0) {
      levelName = PRIZE_LABEL[level];
      if (level <= 2) {
        isFloating = true;
        unitAmount = lookupDetailAmount(drawDetail, levelName);
      } else {
        unitAmount = FIXED_QXC[level] || 0;
      }
    }
  } else if (gameKey === 'qlc') {
    const drawSet = new Set(drawMain);
    const special = drawExtra[0];
    let hitSpecial = false;
    nums.forEach((v, idx) => {
      if (drawSet.has(v)) hitMainIndices.push(idx);
      else if (special != null && v === special) { hitMainIndices.push(idx); hitSpecial = true; }
    });
    const h = nums.filter((v) => drawSet.has(v)).length;
    if (h === 7) level = 1;
    else if (h === 6 && hitSpecial) level = 2;
    else if (h === 6) level = 3;
    else if (h === 5 && hitSpecial) level = 4;
    else if (h === 5) level = 5;
    else if (h === 4 && hitSpecial) level = 6;
    else if (h === 4) level = 7;

    if (level > 0) {
      levelName = PRIZE_LABEL[level];
      if (level <= 3) {
        isFloating = true;
        unitAmount = lookupDetailAmount(drawDetail, levelName);
      } else {
        unitAmount = FIXED_QLC[level] || 0;
      }
    }
  } else if (gameKey === 'fc3d' || gameKey === 'pl3') {
    const playType = ticket.playType || 'direct';
    const exact = nums.length === 3 && drawMain.length === 3 && nums.every((v, i) => v === drawMain[i]);
    if (playType === 'direct') {
      nums.forEach((v, i) => { if (v === drawMain[i]) hitMainIndices.push(i); });
      if (exact) {
        level = 1;
        levelName = '直选奖';
        unitAmount = 1040;
      }
    } else if (playType === 'group3') {
      const uniqD = new Set(drawMain).size;
      const uniqT = new Set(nums).size;
      if (uniqD === 2 && uniqT === 2 && sameMultiset(nums, drawMain)) {
        nums.forEach((_, i) => hitMainIndices.push(i));
        level = 2;
        levelName = '组选三';
        unitAmount = 346;
      } else {
        const dSet = new Set(drawMain);
        nums.forEach((v, i) => { if (dSet.has(v)) hitMainIndices.push(i); });
      }
    } else if (playType === 'group6') {
      const uniqD = new Set(drawMain).size;
      const uniqT = new Set(nums).size;
      if (uniqD === 3 && uniqT === 3 && sameMultiset(nums, drawMain)) {
        nums.forEach((_, i) => hitMainIndices.push(i));
        level = 3;
        levelName = '组选六';
        unitAmount = 173;
      } else {
        const dSet = new Set(drawMain);
        nums.forEach((v, i) => { if (dSet.has(v)) hitMainIndices.push(i); });
      }
    }
  } else if (gameKey === 'pl5') {
    for (let i = 0; i < Math.min(5, nums.length, drawMain.length); i++) {
      if (nums[i] === drawMain[i]) hitMainIndices.push(i);
    }
    if (hitMainIndices.length === 5) {
      level = 1;
      levelName = '一等奖';
      unitAmount = 100000;
    }
  } else if (gameKey === 'kl8') {
    const drawSet = new Set(drawMain);
    nums.forEach((v, idx) => { if (drawSet.has(v)) hitMainIndices.push(idx); });
    const k = Math.min(10, Math.max(1, Number(ticket.playType) || nums.length));
    const hits = hitMainIndices.length;
    if (nums.length <= 10) {
      const table = KL8_PAYOUT[k];
      if (table && Object.prototype.hasOwnProperty.call(table, hits)) {
        const amt = table[hits];
        level = hits === k ? 1 : (hits === 0 ? 9 : Math.max(2, k - hits + 1));
        levelName = `选${k}中${hits}`;
        if (amt === null) {
          isFloating = true;
          unitAmount = lookupDetailAmount(drawDetail, `x${k}z${hits}`) || 5000000;
        } else {
          unitAmount = amt;
        }
      }
    }
  }

  const totalAmount = +(unitAmount * multiple).toFixed(2);
  const unitCost = additional ? 3 : 2;
  const cost = unitCost * multiple;

  return {
    won: level > 0,
    level,
    levelName,
    hitMain: hitMainIndices.length,
    hitExtra: hitExtraIndices.length,
    hitMainIndices,
    hitExtraIndices,
    unitAmount,
    totalAmount,
    isFloating,
    multiple,
    additional,
    cost,
    issue: draw.code || '',
    drawDate: draw.date || '',
  };
}
