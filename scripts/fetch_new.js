#!/usr/bin/env node
/**
 * 开奖数据增量抓取（全 8 彩种 + 奖池/销量/奖级明细同步）
 *
 * 数据源：
 *   - 福彩（双色球 ssq / 七乐彩 qlc / 快乐8 kl8 / 福彩3D fc3d）: www.cwl.gov.cn findDrawNotice
 *   - 体彩（大乐透 dlt / 七星彩 qxc / 排列3 pl3 / 排列5 pl5）  : webapi.sporttery.cn getHistoryPageListV1
 *
 * 用法：
 *   node scripts/fetch_new.js            # 抓最新一批并合并进 data/ 与 vue-app/public/data/
 *   node scripts/fetch_new.js --dry       # 只看抓到什么，不写文件
 *   node scripts/fetch_new.js --pages 5   # 翻页深度（用于新彩种初始化历史库）
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIRS = [
  path.join(ROOT, 'data'),
  path.join(ROOT, 'vue-app', 'public', 'data'),
];
const args = process.argv.slice(2);
const DRY = args.includes('--dry');
const pagesIdx = args.indexOf('--pages');
const PAGES = pagesIdx >= 0 ? Math.max(1, parseInt(args[pagesIdx + 1], 10) || 1) : 1;

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

async function getJSON(url, referer) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, ...(referer ? { Referer: referer } : {}) },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  return res.json();
}

const CWL_PRIZE_LABELS = {
  1: '一等奖', 2: '二等奖', 3: '三等奖', 4: '四等奖', 5: '五等奖', 6: '六等奖', 7: '七等奖',
};

function normCwlPrizes(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((p) => p && (p.typenum || p.typemoney))
    .map((p) => ({
      level: CWL_PRIZE_LABELS[p.type] || String(p.type || ''),
      count: String(p.typenum || '0'),
      amount: String(p.typemoney || '0'),
    }));
}

function normSptPrizes(list) {
  if (!Array.isArray(list)) return [];
  return list.map((p) => ({
    level: String(p.prizeLevel || ''),
    count: String(p.stakeCount || '0'),
    amount: String(p.stakeAmount || '0'),
  }));
}

/* ---------- 福彩：双色球 / 七乐彩 / 快乐8 / 福彩3D ---------- */
async function fetchCwl(name, count) {
  const url = `https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name=${name}&issueCount=${count}`;
  const j = await getJSON(url, 'https://www.cwl.gov.cn/ygkj/wqkjgg/');
  if (!j || j.state !== 0 || !Array.isArray(j.result)) throw new Error(`${name} 返回异常`);
  return j.result.map((r) => ({
    code: String(r.code),
    date: String(r.date || '').slice(0, 10),
    red: String(r.red || ''),
    blue: String(r.blue || ''),
    sales: r.sales ? String(r.sales) : '',
    pool: r.poolmoney ? String(r.poolmoney) : '',
    content: r.content ? String(r.content) : '',
    prizes: normCwlPrizes(r.prizegrades),
  }));
}

/* ---------- 体彩：大乐透 / 七星彩 / 排列3 / 排列5 ---------- */
async function fetchSporttery(gameNo, pageSize, pages = PAGES) {
  const out = [];
  for (let p = 1; p <= pages; p++) {
    const url = `https://webapi.sporttery.cn/gateway/lottery/getHistoryPageListV1.qry?gameNo=${gameNo}&provinceId=0&pageSize=${pageSize}&isVerify=1&pageNo=${p}`;
    const j = await getJSON(url, 'https://static.sporttery.cn/');
    const list = j && j.value && j.value.list;
    if (!Array.isArray(list) || !list.length) break;
    list.forEach((r) => {
      const nums = String(r.lotteryDrawResult || '').trim().split(/\s+/).filter(Boolean);
      if (!nums.length) return;
      out.push({
        code: String(r.lotteryDrawNum),
        date: String(r.lotteryDrawTime || '').slice(0, 10),
        nums,
        sales: r.totalSaleAmount ? String(r.totalSaleAmount) : '',
        pool: r.poolBalanceAfterdraw ? String(r.poolBalanceAfterdraw) : '',
        content: '',
        prizes: normSptPrizes(r.prizeLevelList),
      });
    });
  }
  return out;
}

const FORMAT = {
  ssq: { file: 'ssq_history.json', from: (r) => ({ code: r.code, date: r.date, red: r.red, blue: r.blue }) },
  qlc: { file: 'qlc_history.json', from: (r) => ({ code: r.code, date: r.date, red: r.red, blue: r.blue }) },
  kl8: { file: 'kl8_history.json', from: (r) => ({ code: r.code, date: r.date, red: r.red }) },
  fc3d: { file: 'fc3d_history.json', from: (r) => ({ code: r.code, date: r.date, nums: r.red.split(',').map((s) => s.trim()).filter(Boolean) }) },
  dlt: { file: 'dlt_history.json', from: (r) => ({ code: r.code, date: r.date, nums: r.nums }) },
  qxc: { file: 'qxc_history.json', from: (r) => ({ code: r.code, date: r.date, nums: r.nums }) },
  pl3: { file: 'pl3_history.json', from: (r) => ({ code: r.code, date: r.date, nums: r.nums }) },
  pl5: { file: 'pl5_history.json', from: (r) => ({ code: r.code, date: r.date, nums: r.nums }) },
};

function codeNum(code) {
  const n = Number(String(code).replace(/[^\d]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function merge(file, rows) {
  const cur = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  const byCode = new Map(cur.map((r) => [String(r.code), r]));
  let added = 0;
  rows.forEach((r) => {
    const k = String(r.code);
    if (!byCode.has(k)) { byCode.set(k, r); added++; }
  });
  const merged = [...byCode.values()].sort((a, b) => codeNum(a.code) - codeNum(b.code));
  return { merged, added, before: cur.length, file };
}

(async () => {
  const isNewFile = (f) => !fs.existsSync(path.join(DATA_DIRS[0], f));
  const tasks = [
    ['ssq', () => fetchCwl('ssq', 30)],
    ['qlc', () => fetchCwl('qlc', 30)],
    ['kl8', () => fetchCwl('kl8', 30)],
    ['fc3d', () => fetchCwl('3d', isNewFile('fc3d_history.json') ? 300 : 30)],
    ['dlt', () => fetchSporttery(85, 30)],
    ['qxc', () => fetchSporttery('04', 100, isNewFile('qxc_history.json') ? Math.max(PAGES, 3) : PAGES)],
    ['pl3', () => fetchSporttery(35, 30)],
    ['pl5', () => fetchSporttery(350133, 100, isNewFile('pl5_history.json') ? Math.max(PAGES, 3) : PAGES)],
  ];
  const summary = [];
  const latestMeta = {};
  for (const [key, fn] of tasks) {
    const fmt = FORMAT[key];
    const primaryFile = path.join(DATA_DIRS[0], fmt.file);
    try {
      const raw = await fn();
      const sortedRaw = raw.filter((r) => r.code && r.date).sort((a, b) => codeNum(a.code) - codeNum(b.code));
      const rows = sortedRaw.map(fmt.from);
      const { merged, added, before } = merge(primaryFile, rows);
      if (sortedRaw.length) {
        const lastRaw = sortedRaw.at(-1);
        latestMeta[key] = {
          code: lastRaw.code,
          date: lastRaw.date,
          sales: lastRaw.sales,
          pool: lastRaw.pool,
          content: lastRaw.content,
          prizes: lastRaw.prizes,
          recentDetails: sortedRaw.slice(-10).reverse().map((x) => ({
            code: x.code, date: x.date, sales: x.sales, pool: x.pool, content: x.content, prizes: x.prizes,
          })),
        };
      }
      if (!DRY) {
        for (const dir of DATA_DIRS) {
          if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
          const target = path.join(dir, fmt.file);
          if (added > 0 || !fs.existsSync(target)) {
            fs.writeFileSync(target, JSON.stringify(merged, null, 0));
          }
        }
      }
      summary.push({
        game: key,
        fetched: rows.length,
        added,
        before,
        after: merged.length,
        latest: merged.length ? { code: merged.at(-1).code, date: merged.at(-1).date } : null,
      });
    } catch (e) {
      summary.push({ game: key, error: e.message });
    }
  }
  if (!DRY && Object.keys(latestMeta).length) {
    for (const dir of DATA_DIRS) {
      fs.writeFileSync(path.join(dir, 'latest_meta.json'), JSON.stringify({ updatedAt: new Date().toISOString(), games: latestMeta }, null, 2));
    }
  }
  console.log(JSON.stringify({ ok: true, dry: DRY, at: new Date().toISOString(), summary }, null, 2));
})().catch((e) => {
  console.error(JSON.stringify({ ok: false, error: e.message }));
  process.exit(1);
});
