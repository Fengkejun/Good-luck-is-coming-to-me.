#!/usr/bin/env node
/**
 * 开奖数据增量抓取：把本地历史库补齐到最新一期。
 *
 * 数据源
 *   - 双色球 / 七乐彩 / 快乐8 : 中国福彩 www.cwl.gov.cn findDrawNotice
 *   - 大乐透 / 排列3           : 体彩 webapi.sporttery.cn getHistoryPageListV1 (gameNo 85 / 35)
 *
 * 用法
 *   node scripts/fetch_new.js            # 抓最新一批并合并进 data/*_history.json
 *   node scripts/fetch_new.js --dry       # 只看抓到什么，不写文件
 *   node scripts/fetch_new.js --pages 3   # 每期最多翻 3 页（默认 1 页，够补几天）
 *
 * 输出：更新后的 data/*_history.json（按 code 去重、按 code 排序）+ 一行 JSON 摘要到 stdout
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'data');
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

/* ---------- 福彩：双色球 / 七乐彩 / 快乐8 ---------- */
async function fetchCwl(name, count) {
  const url = `https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name=${name}&issueCount=${count}`;
  const j = await getJSON(url, 'https://www.cwl.gov.cn/ygkj/wqkjgg/');
  if (!j || j.state !== 0 || !Array.isArray(j.result)) throw new Error(`${name} 返回异常`);
  return j.result.map((r) => ({
    code: String(r.code),
    date: String(r.date).slice(0, 10),
    // 福彩的 date 形如 2026-11-04(三)
    red: String(r.red || ''),
    blue: String(r.blue || ''),
  }));
}

/* ---------- 体彩：大乐透 / 排列3 ---------- */
async function fetchSporttery(gameNo, pageSize) {
  const out = [];
  for (let p = 1; p <= PAGES; p++) {
    const url = `https://webapi.sporttery.cn/gateway/lottery/getHistoryPageListV1.qry?gameNo=${gameNo}&provinceId=0&pageSize=${pageSize}&isVerify=1&pageNo=${p}`;
    const j = await getJSON(url, 'https://static.sporttery.cn/');
    const list = j && j.value && j.value.list;
    if (!Array.isArray(list) || !list.length) break;
    list.forEach((r) => {
      const nums = String(r.lotteryDrawResult || '').trim().split(/\s+/).filter(Boolean);
      if (!nums.length) return;
      out.push({
        code: String(r.lotteryDrawNum),
        date: String(r.lotteryDrawTime).slice(0, 10),
        nums: nums.length === 7 ? nums.slice(0, 5) : nums,
        extra: nums.length === 7 ? nums.slice(5) : [],
      });
    });
  }
  return out;
}

/* ---------- 归一化到本地格式 ---------- */
const FORMAT = {
  ssq: { file: 'ssq_history.json', from: (r) => ({ code: r.code, date: r.date, red: r.red, blue: r.blue }) },
  qlc: { file: 'qlc_history.json', from: (r) => ({ code: r.code, date: r.date, red: r.red, blue: r.blue }) },
  kl8: { file: 'kl8_history.json', from: (r) => ({ code: r.code, date: r.date, red: r.red }) },
  dlt: { file: 'dlt_history.json', from: (r) => ({ code: r.code, date: r.date, nums: [...r.nums, ...r.extra] }) },
  pl3: { file: 'pl3_history.json', from: (r) => ({ code: r.code, date: r.date, nums: r.nums }) },
};

function codeNum(code) {
  const n = Number(String(code).replace(/[^\d]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function merge(file, rows) {
  const cur = JSON.parse(fs.readFileSync(file, 'utf8'));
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
  const tasks = [
    ['ssq', () => fetchCwl('ssq', 30)],
    ['qlc', () => fetchCwl('qlc', 30)],
    ['kl8', () => fetchCwl('kl8', 30)],
    ['dlt', () => fetchSporttery(85, 30)],
    ['pl3', () => fetchSporttery(35, 30)],
  ];
  const summary = [];
  for (const [key, fn] of tasks) {
    const fmt = FORMAT[key];
    const file = path.join(DATA, fmt.file);
    try {
      const raw = await fn();
      const rows = raw.map(fmt.from).filter((r) => r.code && r.date).sort((a, b) => codeNum(a.code) - codeNum(b.code));
      const { merged, added, before } = merge(file, rows);
      if (!DRY && added > 0) fs.writeFileSync(file, JSON.stringify(merged, null, 0));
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
  console.log(JSON.stringify({ ok: true, dry: DRY, at: new Date().toISOString(), summary }, null, 2));
})().catch((e) => {
  console.error(JSON.stringify({ ok: false, error: e.message }));
  process.exit(1);
});
