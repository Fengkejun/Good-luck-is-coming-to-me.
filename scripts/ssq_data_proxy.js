const http = require('http');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const CWL = (name, n = 30) => `https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name=${name}&issueCount=${n}`;
const SPT = (no, n = 30) => `https://webapi.sporttery.cn/gateway/lottery/getHistoryPageListV1.qry?gameNo=${no}&provinceId=0&pageSize=${n}&isVerify=1&pageNo=1`;

const MAP = {
  '/cwl/ssq': () => [CWL('ssq', 30), 'https://www.cwl.gov.cn/ygkj/wqkjgg/'],
  '/cwl/qlc': () => [CWL('qlc', 30), 'https://www.cwl.gov.cn/ygkj/wqkjgg/'],
  '/cwl/kl8': () => [CWL('kl8', 30), 'https://www.cwl.gov.cn/ygkj/wqkjgg/'],
  '/cwl/3d': () => [CWL('3d', 30), 'https://www.cwl.gov.cn/ygkj/wqkjgg/'],
  '/cwl/fc3d': () => [CWL('3d', 30), 'https://www.cwl.gov.cn/ygkj/wqkjgg/'],
  '/spt/dlt': () => [SPT(85, 30), 'https://static.sporttery.cn/'],
  '/spt/qxc': () => [SPT('04', 30), 'https://static.sporttery.cn/'],
  '/spt/pl3': () => [SPT(35, 30), 'https://static.sporttery.cn/'],
  '/spt/pl5': () => [SPT(350133, 30), 'https://static.sporttery.cn/'],
  '/jc/football': () => ['https://webapi.sporttery.cn/gateway/jc/football/getMatchCalculatorV1.qry?channelCode=i_jc&clientCode=3001', 'https://www.sporttery.cn/'],
  '/jc/basketball': () => ['https://webapi.sporttery.cn/gateway/jc/basketball/getMatchCalculatorV1.qry?channelCode=i_jc&clientCode=3001', 'https://www.sporttery.cn/'],
};

http.createServer(async (req, res) => {
  let reqPath = (req.url || '').split('?')[0];
  for (const prefix of ['/cwl/', '/spt/', '/jc/']) {
    const idx = reqPath.indexOf(prefix);
    if (idx > 0) { reqPath = reqPath.slice(idx); break; }
  }
  const hit = MAP[reqPath];
  if (!hit) { res.writeHead(404); return res.end('not found'); }
  try {
    const [url, ref] = hit();
    const r = await fetch(url, { headers: { 'User-Agent': UA, Referer: ref }, signal: AbortSignal.timeout(20000) });
    const buf = Buffer.from(await r.arrayBuffer());
    res.writeHead(r.ok ? 200 : 502, {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=180',
    });
    res.end(buf);
  } catch (e) {
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: String(e.message) }));
  }
}).listen(3213, '127.0.0.1', () => console.log('lottery data proxy on 127.0.0.1:3213'));
