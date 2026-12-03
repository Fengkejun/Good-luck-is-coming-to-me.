import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const CWL = (name, n = 30) => `https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name=${name}&issueCount=${n}`;
const SPT = (no, n = 30) => `https://webapi.sporttery.cn/gateway/lottery/getHistoryPageListV1.qry?gameNo=${no}&provinceId=0&pageSize=${n}&isVerify=1&pageNo=1`;

const PROXY_ROUTES = {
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

function lotteryProxyPlugin() {
  const middleware = async (req, res, next) => {
    const rawUrl = (req.url || '').split('?')[0];
    let route = null;
    for (const prefix of ['/api/latest/cwl/', '/api/latest/spt/', '/api/latest/jc/']) {
      const idx = rawUrl.indexOf(prefix);
      if (idx >= 0) {
        route = rawUrl.slice(idx + '/api/latest'.length);
        break;
      }
    }
    if (!route || !PROXY_ROUTES[route]) return next();
    try {
      const [target, referer] = PROXY_ROUTES[route]();
      const upstream = await fetch(target, {
        headers: { 'User-Agent': UA, Referer: referer },
        signal: AbortSignal.timeout(15000),
      });
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.statusCode = upstream.ok ? 200 : 502;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=120');
      res.end(buf);
    } catch (e) {
      res.statusCode = 502;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: String(e && e.message ? e.message : e) }));
    }
  };
  return {
    name: 'lottery-official-proxy',
    configureServer(server) { server.middlewares.use(middleware); },
    configurePreviewServer(server) { server.middlewares.use(middleware); },
  };
}

export default defineConfig({
  plugins: [vue(), lotteryProxyPlugin()],
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
});
