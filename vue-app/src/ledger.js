/* ===== 票据台账持久化、期号绑定、自动兑奖与盈亏报表（对标 lotto-agent） ===== */
import { evaluateTicket } from './prizes.js';

const STORAGE_TICKETS = 'gl_lotto_tickets_v2';
const STORAGE_SCHEDULES = 'gl_lotto_schedules_v2';

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function writeJSON(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch (e) {
    // ignore quota error
  }
}

export function loadTickets() {
  return readJSON(STORAGE_TICKETS, []);
}

export function saveTickets(list) {
  writeJSON(STORAGE_TICKETS, list);
}

export function createTicketRecords(items, meta) {
  const batchId = 'B' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const nowIso = new Date().toISOString();
  const unitPrice = meta.additional && meta.game === 'dlt' ? 3 : 2;
  const multiple = Math.max(1, Number(meta.multiple) || 1);
  return items.map((it, idx) => ({
    id: `${batchId}_${idx}`,
    batchId,
    game: meta.game,
    gameName: meta.gameName || meta.game,
    playType: it.playType || meta.playType || '',
    issue: String(meta.issue || ''),
    drawDate: String(meta.drawDate || ''),
    nums: (it.nums || it.st?.nums || []).map(Number),
    extra: (it.extra || []).map(Number),
    multiple,
    additional: Boolean(meta.additional && meta.game === 'dlt'),
    unitPrice,
    cost: unitPrice * multiple,
    status: meta.status === 'preview' ? 'preview' : 'purchased', // purchased | preview | cancelled | won | lost
    prize: null,
    note: meta.note || '',
    createdAt: nowIso,
  }));
}

/**
 * 按期号精准自动兑奖（不跨期误兑）
 */
export function autoCheckTickets(tickets, gameKey, draws, detailsMap = {}) {
  const drawByCode = new Map((draws || []).map((d) => [String(d.code), d]));
  const drawByDate = new Map((draws || []).map((d) => [String(d.date).slice(0, 10), d]));
  let checked = 0;
  let wonCount = 0;
  let totalPrize = 0;

  const updated = tickets.map((t) => {
    if (t.game !== gameKey) return t;
    if (t.status !== 'purchased') return t;
    let draw = t.issue ? drawByCode.get(String(t.issue)) : null;
    if (!draw && !t.issue && t.drawDate) {
      draw = drawByDate.get(String(t.drawDate).slice(0, 10)) || null;
    }
    if (!draw) return t;
    const detail = detailsMap[String(draw.code)] || null;
    const res = evaluateTicket(gameKey, t, draw, detail);
    checked++;
    if (res.won) {
      wonCount++;
      totalPrize += res.totalAmount;
    }
    return {
      ...t,
      issue: String(draw.code),
      drawDate: String(draw.date),
      status: res.won ? 'won' : 'lost',
      prize: {
        level: res.level,
        levelName: res.levelName,
        amount: res.totalAmount,
        isFloating: res.isFloating,
        hitMain: res.hitMain,
        hitExtra: res.hitExtra,
        checkedAt: new Date().toISOString(),
      },
    };
  });

  return { tickets: updated, checked, wonCount, totalPrize: +totalPrize.toFixed(2) };
}

/**
 * 统计报表（日报 / 周报 / 月报 / 全部）
 */
export function buildReport(tickets, range = 'all', now = new Date()) {
  const msDay = 86400000;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const cutoff = range === 'daily'
    ? startOfToday
    : range === 'weekly'
      ? startOfToday - 6 * msDay
      : range === 'monthly'
        ? new Date(now.getFullYear(), now.getMonth(), 1).getTime()
        : 0;

  const active = (tickets || []).filter((t) => {
    if (t.status === 'preview' || t.status === 'cancelled') return false;
    const ts = new Date(t.createdAt || 0).getTime();
    return ts >= cutoff;
  });

  let totalCost = 0;
  let totalPrize = 0;
  let wonCount = 0;
  let pendingCount = 0;
  let lostCount = 0;
  const byGame = {};

  active.forEach((t) => {
    const c = Number(t.cost) || 0;
    const p = t.prize && t.prize.amount ? Number(t.prize.amount) : 0;
    totalCost += c;
    totalPrize += p;
    if (t.status === 'won') wonCount++;
    else if (t.status === 'lost') lostCount++;
    else pendingCount++;

    if (!byGame[t.game]) {
      byGame[t.game] = { game: t.game, name: t.gameName || t.game, count: 0, cost: 0, prize: 0, won: 0, pending: 0 };
    }
    const g = byGame[t.game];
    g.count++;
    g.cost += c;
    g.prize += p;
    if (t.status === 'won') g.won++;
    if (t.status === 'purchased') g.pending++;
  });

  const net = +(totalPrize - totalCost).toFixed(2);
  const roi = totalCost > 0 ? +((totalPrize / totalCost) * 100).toFixed(1) : 0;

  return {
    range,
    count: active.length,
    totalCost: +totalCost.toFixed(2),
    totalPrize: +totalPrize.toFixed(2),
    net,
    roi,
    wonCount,
    lostCount,
    pendingCount,
    byGame: Object.values(byGame).sort((a, b) => b.cost - a.cost),
  };
}

export function reportToText(rep) {
  const titleMap = { daily: '日报', weekly: '周报', monthly: '月报', all: '总账报表' };
  const lines = [
    `【彩票台账 · ${titleMap[rep.range] || '统计'}】`,
    `有效票据：${rep.count} 注（中奖 ${rep.wonCount} / 未中 ${rep.lostCount} / 待开奖 ${rep.pendingCount}）`,
    `累计投入：¥${rep.totalCost}  |  累计回收：¥${rep.totalPrize}`,
    `净盈亏：${rep.net >= 0 ? '+' : ''}¥${rep.net}  |  回报率：${rep.roi}%`,
  ];
  if (rep.byGame.length) {
    lines.push('--- 分彩种明细 ---');
    rep.byGame.forEach((g) => {
      lines.push(`${g.name}：${g.count} 注 · 投入 ¥${g.cost} · 回收 ¥${g.prize.toFixed(2)} · 中奖 ${g.won} 注`);
    });
  }
  return lines.join('\n');
}

/* ---------- 自动化提醒 / 定时任务计划 ---------- */
export function loadSchedules() {
  return readJSON(STORAGE_SCHEDULES, [
    { id: 'auto_check_default', name: '每日 21:45 开奖后自动兑奖检查', action: 'check_prize', game: 'all', time: '21:45', enabled: true, count: 0 },
  ]);
}

export function saveSchedules(list) {
  writeJSON(STORAGE_SCHEDULES, list);
}
