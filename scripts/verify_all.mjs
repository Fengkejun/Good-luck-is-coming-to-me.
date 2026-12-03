#!/usr/bin/env node
/**
 * 核心模块端到端自动化验证脚本：
 * 1. Crypto CSPRNG 边界与无偏采样（含数字彩 0-9 覆盖验证）
 * 2. 全 8 彩种官方规则精准兑奖单元测试（SSQ/DLT+追加/QXC/QLC/FC3D/PL3/PL5/KL8选1-10含中0）
 * 3. 全 8 彩种本地历史库加载 + 选号生成 + 粘贴解析 + 批量精选测试
 * 4. 台账自动兑奖（不跨期）与报表汇总测试
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  cryptoInt,
  cryptoSampleDigits,
  isCryptoAvailable,
  GAMES,
  ORDER,
  estimateNextIssue,
  evaluateTicket,
  S,
  norm,
  buildStats,
  pickNumbers,
  parsePasted,
  splitGroup,
  selectBest,
  createTicketRecords,
  autoCheckTickets,
  buildReport,
  smartPickNumbers,
  evaluateBatchMetrics,
} from '../vue-app/src/testkit.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'vue-app', 'public', 'data');

console.log('1. 验证 Crypto CSPRNG 引擎...');
assert.equal(isCryptoAvailable(), true, 'Node/Browser 环境必须可用 Web Crypto');
const digitHits = new Set();
for (let i = 0; i < 400; i++) {
  const v = cryptoInt(0, 9);
  assert.ok(v >= 0 && v <= 9);
  digitHits.add(v);
}
assert.equal(digitHits.size, 10, '0-9 采样必须完整包含 0 到 9');
assert.equal(cryptoSampleDigits(6, 0, 9).length, 6);

console.log('2. 验证全 8 彩种官方规则精准兑奖（修复原 SSQ/DLT 规则 Bug）...');
// 双色球：2红+0蓝 不中奖；0红+1蓝 中六等奖 5元；6+1 中一等奖
const ssqDraw = { code: '2026138', date: '2026-12-01', main: [2, 14, 19, 21, 24, 27], extra: [10] };
const ssqDet = { prizes: [{ level: '一等奖', amount: '10000000' }, { level: '二等奖', amount: '324314' }] };
assert.equal(evaluateTicket('ssq', { nums: [2, 14, 1, 3, 4, 5], extra: [1] }, ssqDraw).won, false, '双色球 2+0 应不中奖');
assert.equal(evaluateTicket('ssq', { nums: [1, 3, 4, 5, 6, 7], extra: [10] }, ssqDraw).level, 6, '双色球 0+1 应中六等奖');
assert.equal(evaluateTicket('ssq', { nums: [1, 3, 4, 5, 6, 7], extra: [10], multiple: 3 }, ssqDraw).totalAmount, 15);
assert.equal(evaluateTicket('ssq', { nums: [2, 14, 19, 21, 24, 27], extra: [10] }, ssqDraw, ssqDet).totalAmount, 10000000);

// 大乐透：0+1 不中奖；0+2 九等奖 5元；2+2 八等奖 15元；5+2 追加读真实追加奖金
const dltDraw = { code: '26138', date: '2026-12-02', main: [5, 6, 8, 17, 19], extra: [6, 8] };
const dltDet = { prizes: [{ level: '一等奖', amount: '2,808,988' }, { level: '一等奖(追加)', amount: '2,247,191' }] };
assert.equal(evaluateTicket('dlt', { nums: [1, 2, 3, 4, 7], extra: [1, 6] }, dltDraw).won, false, '大乐透 0+1 应不中奖');
assert.equal(evaluateTicket('dlt', { nums: [1, 2, 3, 4, 7], extra: [6, 8] }, dltDraw).level, 9, '大乐透 0+2 应中九等奖');
assert.equal(evaluateTicket('dlt', { nums: [5, 6, 1, 2, 3], extra: [6, 8] }, dltDraw).level, 8, '大乐透 2+2 应中八等奖');
const dltTop = evaluateTicket('dlt', { nums: [5, 6, 8, 17, 19], extra: [6, 8], additional: true }, dltDraw, dltDet);
assert.equal(dltTop.totalAmount, 2808988 + 2247191, '大乐透追加头奖应准确累加官方追加奖金');
assert.equal(dltTop.cost, 3, '大乐透追加单注应为 3 元');

// 七星彩：按位匹配
const qxcDraw = { code: '26138', date: '2026-12-01', main: [4, 1, 2, 4, 6, 2], extra: [6] };
assert.equal(evaluateTicket('qxc', { nums: [0, 0, 0, 0, 0, 0], extra: [6] }, qxcDraw).level, 6, '七星彩 0+1 应中六等奖 5元');
assert.equal(evaluateTicket('qxc', { nums: [4, 1, 2, 4, 6, 9], extra: [6] }, qxcDraw).totalAmount, 3000, '七星彩 5+1 应中三等奖 3000元');

// 福彩3D / 排列3：直选、组三、组六
const d3Draw = { code: '2026322', date: '2026-12-02', main: [7, 8, 4], extra: [] };
assert.equal(evaluateTicket('fc3d', { nums: [7, 8, 4], playType: 'direct' }, d3Draw).totalAmount, 1040);
assert.equal(evaluateTicket('fc3d', { nums: [4, 7, 8], playType: 'group6' }, d3Draw).totalAmount, 173);
assert.equal(evaluateTicket('pl3', { nums: [2, 5, 2], playType: 'group3' }, { main: [5, 2, 2], extra: [] }).totalAmount, 346);

// 排列5
assert.equal(evaluateTicket('pl5', { nums: [9, 2, 5, 1, 8] }, { main: [9, 2, 5, 1, 8], extra: [] }).totalAmount, 100000);

// 快乐8：选十中零保底 2 元，选十中九 8000 元
const kl8Draw = { main: [2, 8, 9, 16, 18, 19, 21, 25, 26, 27, 33, 42, 46, 48, 51, 58, 74, 77, 79, 80], extra: [] };
assert.equal(evaluateTicket('kl8', { nums: [1, 3, 4, 5, 6, 7, 10, 11, 12, 13], playType: '10' }, kl8Draw).totalAmount, 2, '快乐8选十中0应中2元');
assert.equal(evaluateTicket('kl8', { nums: [2, 8, 9, 16, 18, 19, 21, 25, 26, 1], playType: '10' }, kl8Draw).totalAmount, 8000, '快乐8选十中9应中8000元');

// 七乐彩：6基本+1特别号=二等奖
const qlcDraw = { main: [4, 6, 10, 11, 12, 17, 23], extra: [14] };
assert.equal(evaluateTicket('qlc', { nums: [4, 6, 10, 11, 12, 17, 14] }, qlcDraw).level, 2);

console.log('3. 验证全 8 彩种历史库加载、Crypto 选号、批量精选与粘贴解析...');
for (const key of ORDER) {
  const g = GAMES[key];
  const raw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, g.file), 'utf8'));
  const data = norm(raw, key);
  assert.ok(data.length >= 200, `${key} 历史数据应 >= 200 期，实际 ${data.length}`);
  S.G = g;
  S.game = key;
  S.DATA = data;
  S.STATS = buildStats(data, g);
  const preset = g.presets.find((p) => p.id === g.defaultPreset).p;
  const { out } = pickNumbers({ ...preset, playType: g.defaultPlayType || '', count: 5, fitFloor: 0.45, maxOverlap: 0 });
  assert.equal(out.length, 5, `${key} 默认配置应成功生成 5 注`);
  const next = estimateNextIssue(key, data.at(-1), new Date('2026-12-03T13:30:00+08:00'));
  assert.ok(next.code.length >= 5, `${key} 应成功推算下一期期号，实际 ${next.code}`);
  const sel = selectBest(out.map((t) => ({ nums: t.st.nums, extra: t.extra })), g, { count: 3, maxOverlap: 2 });
  assert.equal(sel.picked.length, 3, `${key} 批量精选应返回 3 注`);
}

// 粘贴解析多格式兼容
const parsedDlt = parsePasted('前区 01 06 10 17 26 后区 02 05\n第2注：05,06,08,17,19 + 06,08', GAMES.dlt);
assert.equal(parsedDlt.length, 2);
assert.deepEqual(splitGroup(parsedDlt[0], GAMES.dlt), { main: [1, 6, 10, 17, 26], extra: [2, 5] });
assert.deepEqual(parsePasted('493', GAMES.pl3)[0], [4, 9, 3]);

console.log('4. 验证台账自动兑奖（不跨期）与盈亏报表...');
const recs = createTicketRecords(
  [{ nums: [5, 6, 8, 17, 19], extra: [6, 8] }, { nums: [1, 2, 3, 4, 7], extra: [1, 2] }],
  { game: 'dlt', gameName: '大乐透', issue: '26138', drawDate: '2026-12-02', multiple: 1, additional: true, status: 'purchased' },
);
const futureRec = createTicketRecords(
  [{ nums: [5, 6, 8, 17, 19], extra: [6, 8] }],
  { game: 'dlt', gameName: '大乐透', issue: '26139', drawDate: '2026-12-05', multiple: 1, additional: false, status: 'purchased' },
);
const allRecs = recs.concat(futureRec);
const checked = autoCheckTickets(allRecs, 'dlt', [dltDraw], { '26138': dltDet });
assert.equal(checked.checked, 2, '只应兑 26138 期的 2 注，不跨期兑 26139 期');
assert.equal(checked.wonCount, 1);
assert.equal(checked.tickets[2].status, 'purchased', '未开奖期号票据应保持待开奖');
const rep = buildReport(checked.tickets, 'all');
assert.equal(rep.count, 3);
assert.equal(rep.totalCost, 8);
assert.equal(rep.wonCount, 1);

console.log('5. 验证多策略 smartPick 优化效果（覆盖优选 / 旋转矩阵 / 冷热配比 / 纯随机）...');
const ssqRaw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'ssq_history.json'), 'utf8'));
S.G = GAMES.ssq;
S.game = 'ssq';
S.DATA = norm(ssqRaw, 'ssq');
S.STATS = buildStats(S.DATA, GAMES.ssq);
const ssqPreset = GAMES.ssq.presets[0].p;
for (const strat of ['coverage', 'wheel', 'hotcold', 'pure']) {
  const { out } = smartPickNumbers({ ...ssqPreset, count: 10, fitFloor: 0.45 }, [], strat);
  assert.equal(out.length, 10, `策略 ${strat} 应生成 10 注双色球`);
  const m = evaluateBatchMetrics(out, GAMES.ssq);
  if (strat !== 'pure') {
    assert.equal(m.hitRatePct, 62.5, `策略 ${strat} 10注双色球后区全轮转保底中奖率应精确为 62.5%`);
    assert.ok(m.deltaPct > 14, `策略 ${strat} 较纯随机保底率提升应 > 14%，实际 +${m.deltaPct}%`);
  }
  console.log(`   - ${strat}: 红球覆盖 ${m.distinctMain}/33 (${m.mainCoverPct}%), 保底中奖率 ${m.hitRatePct}% (较机选 ${m.deltaPct >= 0 ? '+' : ''}${m.deltaPct}%), 重号 ${m.avgOverlap}`);
}

console.log('✅ 所有核心单元测试与 8 彩种端到端验证全部通过！');
