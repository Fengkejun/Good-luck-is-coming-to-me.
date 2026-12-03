/* ===== 官方开奖、奖池明细与竞彩赛程赔率在线接口层（对标 YoungAi + lotto-agent） ===== */

const CWL_NAMES = { ssq: 'ssq', qlc: 'qlc', kl8: 'kl8', fc3d: '3d' };
const SPT_NOS = { dlt: 85, qxc: '04', pl3: 35, pl5: 350133 };
const UA_PROXY = 'https://api.allorigins.win/raw?url=';

const CWL_PRIZE_LABELS = {
  1: '一等奖', 2: '二等奖', 3: '三等奖', 4: '四等奖', 5: '五等奖', 6: '六等奖', 7: '七等奖',
};

const KL8_PRIZE_RE = /^x(\d+)z(\d+)$/;

function normCwlLevel(type) {
  const s = String(type || '');
  if (CWL_PRIZE_LABELS[s]) return CWL_PRIZE_LABELS[s];
  const m = s.match(KL8_PRIZE_RE);
  if (m) return `选${m[1]}中${m[2]}`;
  return s;
}

function normCwlPrizes(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((p) => p && (p.typenum || p.typemoney))
    .map((p) => ({
      code: String(p.type || ''),
      level: normCwlLevel(p.type),
      count: String(p.typenum || '0'),
      amount: String(p.typemoney || '0'),
    }));
}

function normSptPrizes(list) {
  if (!Array.isArray(list)) return [];
  return list.map((p) => ({
    code: String(p.group || ''),
    level: String(p.prizeLevel || ''),
    count: String(p.stakeCount || '0'),
    amount: String(p.stakeAmount || '0'),
  }));
}

async function tryFetchJSON(url, referer, timeoutMs = 12000) {
  try {
    const res = await fetch(url, {
      headers: referer ? { Referer: referer } : {},
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    return null;
  }
}

export function formatMoneyCN(raw) {
  if (raw == null || raw === '' || raw === '---') return '-';
  const num = Number(String(raw).replace(/[^\d.]/g, ''));
  if (!Number.isFinite(num) || num <= 0) return '-';
  if (num >= 1e8) return `${(num / 1e8).toFixed(2)} 亿元`;
  if (num >= 1e4) return `${(num / 1e4).toFixed(2)} 万元`;
  return `${num.toLocaleString()} 元`;
}

export function formatPrizeAmount(raw) {
  if (raw == null || raw === '' || raw === '---' || raw === '-1') return '-';
  const num = Number(String(raw).replace(/[^\d.]/g, ''));
  if (!Number.isFinite(num) || num <= 0) return '-';
  return `${num.toLocaleString()} 元`;
}

/**
 * 拉取指定彩种的最新开奖列表 + 奖池/销量/奖级明细
 * 返回 { rows: 历史兼容格式[], detailsMap: { [code]: { code, date, sales, pool, content, prizes[] } } }
 */
export async function fetchLatestWithDetails(key) {
  if (CWL_NAMES[key]) {
    const name = CWL_NAMES[key];
    const api = `https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name=${name}&issueCount=30`;
    let j = await tryFetchJSON(`api/latest/cwl/${name}`);
    if (!j || j.state !== 0 || !Array.isArray(j.result)) {
      j = await tryFetchJSON(`/api/latest/cwl/${name}`);
    }
    if (!j || j.state !== 0 || !Array.isArray(j.result)) {
      j = await tryFetchJSON(`/ssq/api/latest/cwl/${name}`);
    }
    if (!j || j.state !== 0 || !Array.isArray(j.result)) {
      j = await tryFetchJSON(api, 'https://www.cwl.gov.cn/ygkj/wqkjgg/');
    }
    if (!j || j.state !== 0 || !Array.isArray(j.result)) {
      j = await tryFetchJSON(UA_PROXY + encodeURIComponent(api));
    }
    if (!j || j.state !== 0 || !Array.isArray(j.result)) return null;

    const rows = [];
    const detailsMap = {};
    j.result.forEach((r) => {
      const code = String(r.code);
      const date = String(r.date || '').slice(0, 10);
      if (key === 'kl8') {
        rows.push({ code, date, red: String(r.red || '') });
      } else if (key === 'fc3d') {
        rows.push({ code, date, nums: String(r.red || '').split(',').map((s) => s.trim()).filter(Boolean) });
      } else {
        rows.push({ code, date, red: String(r.red || ''), blue: String(r.blue || '') });
      }
      detailsMap[code] = {
        code,
        date,
        sales: r.sales ? String(r.sales) : '',
        pool: r.poolmoney ? String(r.poolmoney) : '',
        content: r.content ? String(r.content) : '',
        prizes: normCwlPrizes(r.prizegrades),
      };
    });
    return { rows, detailsMap };
  }

  if (SPT_NOS[key]) {
    const no = SPT_NOS[key];
    const api = `https://webapi.sporttery.cn/gateway/lottery/getHistoryPageListV1.qry?gameNo=${no}&provinceId=0&pageSize=30&isVerify=1&pageNo=1`;
    let j = await tryFetchJSON(`api/latest/spt/${key}`);
    if (!j || !j.value || !Array.isArray(j.value.list)) {
      j = await tryFetchJSON(`/api/latest/spt/${key}`);
    }
    if (!j || !j.value || !Array.isArray(j.value.list)) {
      j = await tryFetchJSON(`/ssq/api/latest/spt/${key}`);
    }
    if (!j || !j.value || !Array.isArray(j.value.list)) {
      j = await tryFetchJSON(api, 'https://static.sporttery.cn/');
    }
    if (!j || !j.value || !Array.isArray(j.value.list)) {
      j = await tryFetchJSON(UA_PROXY + encodeURIComponent(api));
    }
    if (!j || !j.value || !Array.isArray(j.value.list)) return null;

    const rows = [];
    const detailsMap = {};
    j.value.list.forEach((r) => {
      const code = String(r.lotteryDrawNum);
      const date = String(r.lotteryDrawTime || '').slice(0, 10);
      const nums = String(r.lotteryDrawResult || '').trim().split(/\s+/).filter(Boolean);
      if (!nums.length) return;
      rows.push({ code, date, nums });
      detailsMap[code] = {
        code,
        date,
        sales: r.totalSaleAmount ? String(r.totalSaleAmount) : '',
        pool: r.poolBalanceAfterdraw ? String(r.poolBalanceAfterdraw) : '',
        content: '',
        prizes: normSptPrizes(r.prizeLevelList),
      };
    });
    return { rows, detailsMap };
  }
  return null;
}

/**
 * 读取本地快照最新奖池明细（离线兜底）
 */
let metaCache = null;
export async function loadLocalMeta(key) {
  if (!metaCache) {
    metaCache = await tryFetchJSON('data/latest_meta.json', null, 5000);
  }
  const g = metaCache && metaCache.games ? metaCache.games[key] : null;
  if (!g) return {};
  const map = {};
  if (Array.isArray(g.recentDetails)) {
    g.recentDetails.forEach((d) => { map[String(d.code)] = d; });
  }
  if (g.code && !map[String(g.code)]) {
    map[String(g.code)] = g;
  }
  return map;
}

/**
 * 拉取竞彩足球 / 竞彩篮球在售赛程与赔率（体彩官方接口）
 */
export async function fetchSportsOdds(sport = 'football') {
  const isFb = sport === 'football';
  const route = isFb ? 'jc/football' : 'jc/basketball';
  const api = isFb
    ? 'https://webapi.sporttery.cn/gateway/jc/football/getMatchCalculatorV1.qry?channelCode=i_jc&clientCode=3001'
    : 'https://webapi.sporttery.cn/gateway/jc/basketball/getMatchCalculatorV1.qry?channelCode=i_jc&clientCode=3001';

  let j = await tryFetchJSON(`api/latest/${route}`);
  if (!j || !j.value) j = await tryFetchJSON(`/api/latest/${route}`);
  if (!j || !j.value) j = await tryFetchJSON(`/ssq/api/latest/${route}`);
  if (!j || !j.value) j = await tryFetchJSON(api, 'https://www.sporttery.cn/');
  if (!j || !j.value) j = await tryFetchJSON(UA_PROXY + encodeURIComponent(api));

  if (!j || !j.value || !Array.isArray(j.value.matchInfoList)) {
    return { ok: false, matches: [], updatedAt: '' };
  }

  const matches = [];
  j.value.matchInfoList.forEach((group) => {
    const bizDate = group.businessDate || '';
    (group.subMatchList || []).forEach((m) => {
      matches.push({
        id: String(m.matchId || m.matchNumStr),
        bizDate,
        num: m.matchNumStr || '',
        league: m.leagueAbbName || m.leagueAllName || '',
        leagueColor: m.leagueBackColor ? `#${String(m.leagueBackColor).replace('#', '')}` : '#5b7cff',
        matchDate: m.matchDate || bizDate,
        matchTime: (m.matchTime || '').slice(0, 5),
        home: m.homeTeamAbbName || m.homeTeamAllName || '',
        away: m.awayTeamAbbName || m.awayTeamAllName || '',
        homeRank: m.homeRank || '',
        awayRank: m.awayRank || '',
        // 足球：胜平负 & 让球胜平负
        had: m.had ? { h: m.had.h, d: m.had.d, a: m.had.a, single: m.had.single === 1 } : null,
        hhad: m.hhad ? { line: m.hhad.goalLine, h: m.hhad.h, d: m.hhad.d, a: m.hhad.a, single: m.hhad.single === 1 } : null,
        // 篮球：胜负 & 让分胜负 & 大小分
        mnl: m.mnl ? { a: m.mnl.a, h: m.mnl.h, single: m.mnl.single === 1 } : null,
        hdc: m.hdc ? { line: m.hdc.goalLine, a: m.hdc.a, h: m.hdc.h, single: m.hdc.single === 1 } : null,
        hilo: m.hilo ? { line: m.hilo.goalLine, h: m.hilo.h, l: m.hilo.l, single: m.hilo.single === 1 } : null,
      });
    });
  });

  return { ok: true, matches, updatedAt: new Date().toLocaleTimeString('zh-CN', { hour12: false }) };
}

export async function fetchLatestLottery(key) {
  const res = await fetchLatestWithDetails(key);
  if (!res) return null;
  return { rows: res.rows, details: res.detailsMap, detailsMap: res.detailsMap };
}

export function formatAmountExact(raw) {
  return formatPrizeAmount(raw);
}


