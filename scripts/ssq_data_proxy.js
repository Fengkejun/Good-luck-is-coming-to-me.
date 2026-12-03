const http = require('http');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36';
const CWL = (name, n) => `https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name=${name}&issueCount=${n}`;
const SPT = (no, n) => `https://webapi.sporttery.cn/gateway/lottery/getHistoryPageListV1.qry?gameNo=${no}&provinceId=0&pageSize=${n}&isVerify=1&pageNo=1`;
const MAP = {
  '/cwl/ssq': () => [CWL('ssq',30), 'https://www.cwl.gov.cn/ygkj/wqkjgg/'],
  '/cwl/qlc': () => [CWL('qlc',30), 'https://www.cwl.gov.cn/ygkj/wqkjgg/'],
  '/cwl/kl8': () => [CWL('kl8',30), 'https://www.cwl.gov.cn/ygkj/wqkjgg/'],
  '/spt/dlt': () => [SPT(85,30), 'https://static.sporttery.cn/'],
  '/spt/pl3': () => [SPT(35,30), 'https://static.sporttery.cn/'],
};
http.createServer(async (req, res) => {
  // 兼容 Caddy 可能带来的前缀：/ssq/api/latest/cwl/ssq -> /cwl/ssq
  let path = (req.url || '').split('?')[0];
  const i = path.indexOf('/cwl/') >= 0 ? path.indexOf('/cwl/') : path.indexOf('/spt/');
  if (i > 0) path = path.slice(i);
  const hit = MAP[path];
  if (!hit) { res.writeHead(404); return res.end('not found'); }
  try {
    const [url, ref] = hit();
    const r = await fetch(url, { headers: { 'User-Agent': UA, Referer: ref }, signal: AbortSignal.timeout(20000) });
    const buf = Buffer.from(await r.arrayBuffer());
    res.writeHead(r.ok ? 200 : 502, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=300' });
    res.end(buf);
  } catch (e) { res.writeHead(502); res.end(JSON.stringify({ error: String(e.message) })); }
}).listen(3213, "127.0.0.1", () => console.log("ssq data proxy on 127.0.0.1:3213"));
