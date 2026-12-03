// 双色球 2026-12-01 开奖条件脚本（JS）
// 返回 { fire: true } 时才会触发 agent 任务并推送消息
const cmd = `curl -s --max-time 25 "https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name=ssq&issueCount=1&pageNo=1&pageSize=1&systemType=PC" -H "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36" -H "Referer: https://www.cwl.gov.cn/ygkj/wqkjgg/ssq/"`;

let raw = "";
try {
  const res = await exec({ command: cmd });
  raw = String(res?.aggregated ?? res?.stdout ?? "");
} catch (e) {
  return json({ fire: false, message: `开奖查询失败: ${String(e).slice(0, 120)}` });
}

// 从输出里抠出 JSON（可能混有日志）
const start = raw.indexOf("{");
const end = raw.lastIndexOf("}");
if (start < 0 || end < 0) {
  return json({ fire: false, message: "未取到有效响应" });
}

let data;
try {
  data = JSON.parse(raw.slice(start, end + 1));
} catch (e) {
  return json({ fire: false, message: "响应解析失败" });
}

const r = (data?.result || [])[0] || {};
const date = String(r.date || "");
const code = String(r.code || "");
const red = String(r.red || "");
const blue = String(r.blue || "");

if (!code) {
  return json({ fire: false, message: "暂无开奖数据" });
}

// 只要 2026-12-01 这期出现就触发一次
const fire = date.includes("2026-12-01");

return json({
  fire,
  message: fire
    ? `双色球 ${code}（${date}）已开奖：红球 ${red} 蓝球 ${blue}`
    : `尚未开奖，最新 ${code} ${date}`,
  state: { lastCode: code, lastDate: date },
});
