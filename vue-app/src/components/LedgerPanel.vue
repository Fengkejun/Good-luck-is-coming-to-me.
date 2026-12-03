<template>
  <div class="ledger-wrap">
    <!-- 盈亏报表卡片 -->
    <div class="card" style="margin-top:0">
      <div class="rc-head">
        <h2 style="margin:0"><span class="dot"></span>盈亏报表</h2>
        <div class="rc-tools">
          <button v-for="r in ranges" :key="r.id" type="button" class="ghost sm" :class="{ on: range === r.id }" @click="range = r.id">{{ r.name }}</button>
          <button type="button" class="ghost sm" @click="copyReport">复制战报</button>
          <button type="button" class="ghost sm" @click="exportJSON">导出备份</button>
          <label class="ghost sm file-btn">导入备份<input type="file" accept=".json" @change="importJSON" /></label>
        </div>
      </div>

      <div class="an-sum">
        <div class="an-sum-item"><span>有效票据</span><b>{{ report.count }} 注</b></div>
        <div class="an-sum-item"><span>累计投入</span><b>¥{{ report.totalCost.toLocaleString() }}</b></div>
        <div class="an-sum-item"><span>累计回收</span><b style="color:#ffc247">¥{{ report.totalPrize.toLocaleString() }}</b></div>
        <div class="an-sum-item">
          <span>净盈亏</span>
          <b :style="{ color: report.net >= 0 ? '#2ee6a8' : '#ff5b6e' }">
            {{ report.net >= 0 ? '+' : '' }}¥{{ report.net.toLocaleString() }}
          </b>
        </div>
        <div class="an-sum-item"><span>回报率</span><b>{{ report.roi }}%</b></div>
        <div class="an-sum-item"><span>中奖 / 待开奖</span><b>{{ report.wonCount }} / {{ report.pendingCount }}</b></div>
      </div>

      <div v-if="report.byGame.length" class="rep-games">
        <div v-for="g in report.byGame" :key="g.game" class="rep-game-chip">
          <b>{{ g.name }}</b>
          <span>{{ g.count }} 注</span>
          <span>投入 ¥{{ g.cost }}</span>
          <span style="color:#ffc247">回收 ¥{{ g.prize.toFixed(0) }}</span>
          <span style="color:#2ee6a8">中 {{ g.won }} 注</span>
        </div>
      </div>
    </div>

    <!-- 我的票据台账 -->
    <div class="card">
      <div class="rc-head">
        <h2 style="margin:0"><span class="dot"></span>票据台账</h2>
        <div class="rc-tools">
          <button type="button" class="primary mini" @click="$emit('auto-check')">一键自动兑奖</button>
          <select v-model="filterStatus" class="ledger-sel">
            <option value="all">全部状态 ({{ tickets.length }})</option>
            <option value="purchased">待开奖</option>
            <option value="won">已中奖</option>
            <option value="lost">未中奖</option>
            <option value="preview">仅参考</option>
            <option value="cancelled">已取消</option>
          </select>
          <button type="button" class="ghost sm" @click="clearCancelled">清理已取消</button>
        </div>
      </div>

      <div v-if="filteredTickets.length" class="ledger-list">
        <div v-for="t in filteredTickets" :key="t.id" class="ledger-item" :class="t.status">
          <div class="ld-top">
            <span class="db-badge">{{ t.gameName }}</span>
            <span class="ld-issue" v-if="t.issue">第 {{ t.issue }} 期</span>
            <span class="ld-date" v-if="t.drawDate">{{ t.drawDate }}</span>
            <span class="ld-meta">
              <template v-if="t.playType">{{ playLabel(t) }} · </template>
              {{ t.multiple }}倍<template v-if="t.additional"> · 追加</template> · ¥{{ t.cost }}
            </span>
            <span class="score" :class="statusCls(t.status)" style="margin-left:auto">
              {{ statusText(t) }}
            </span>
          </div>

          <div class="ld-body">
            <div class="balls sm">
              <span v-for="(v, i) in t.nums" :key="'n' + i" class="ball red">{{ fmtTicketBall(t.game, v) }}</span>
              <template v-if="t.extra && t.extra.length">
                <span class="sep">|</span>
                <span v-for="(v, i) in t.extra" :key="'e' + i" class="ball blue">{{ fmtTicketBall(t.game, v, true) }}</span>
              </template>
            </div>
            <div class="ld-actions">
              <button v-if="t.status === 'preview' || t.status === 'cancelled'" type="button" class="ghost sm" @click="setStatus(t.id, 'purchased')">确认已买</button>
              <button v-if="t.status === 'purchased'" type="button" class="ghost sm" @click="setStatus(t.id, 'cancelled')">取消</button>
              <button type="button" class="ghost sm" @click="removeOne(t.id)">删除</button>
            </div>
          </div>
        </div>
      </div>
      <div v-else class="empty">
        <span class="big">◦</span>台账暂无匹配票据<br>
        <span style="font-size:12px">在「推荐号码」页点击「绑定下期并记账」即可将选号持久化保存并自动兑奖</span>
      </div>
    </div>

    <!-- 自动化提醒 & Skill 定时任务命令 -->
    <div class="card">
      <div class="rc-head">
        <h2 style="margin:0"><span class="dot"></span>定时计划</h2>
        <button type="button" class="ghost sm" @click="showAddSched = !showAddSched">
          {{ showAddSched ? '收起表单' : '+ 新建定时计划' }}
        </button>
      </div>

      <div v-if="showAddSched" class="sched-form">
        <select v-model="newSched.action">
          <option value="generate">定时 Crypto 选号</option>
          <option value="check_prize">开奖后自动兑奖</option>
        </select>
        <select v-model="newSched.game">
          <option value="all">全部彩种</option>
          <option v-for="k in order" :key="k" :value="k">{{ games[k].name }}</option>
        </select>
        <input type="time" v-model="newSched.time" />
        <input v-if="newSched.action === 'generate'" type="number" min="1" max="20" v-model.number="newSched.count" placeholder="注数" style="width:76px" />
        <button type="button" class="primary mini" @click="addSchedule">添加计划</button>
      </div>

      <div class="sched-list">
        <div v-for="s in schedules" :key="s.id" class="sched-row">
          <label class="tg">
            <input type="checkbox" :checked="s.enabled" @change="toggleSched(s.id)" />
            <span class="sw"></span>
          </label>
          <div class="sched-info">
            <b>{{ s.name }}</b>
            <span>触发时间 {{ s.time }} · 彩种：{{ s.game === 'all' ? '全部' : (games[s.game]?.name || s.game) }}</span>
          </div>
          <button type="button" class="ghost sm" @click="copyCron(s)">复制 Cron / 计划任务命令</button>
          <button type="button" class="ghost sm" @click="delSched(s.id)">删除</button>
        </div>
      </div>

      <div class="pm-honest" style="margin-top:10px">
        项目内置 Python Skill 脚本 <code>scripts/lotto_cli.py</code>（纯 Python <code>secrets</code> CSPRNG + SQLite 持久化 + 官方开奖抓取 + 自动兑奖 + 报表），可直接接入 OpenClaw 或通过上面按钮生成定时任务。
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { buildReport, reportToText } from '../ledger.js';
import { pad } from '../engine.js';

const props = defineProps({
  tickets: { type: Array, default: () => [] },
  schedules: { type: Array, default: () => [] },
  games: { type: Object, required: true },
  order: { type: Array, required: true },
});

const emit = defineEmits(['update:tickets', 'update:schedules', 'auto-check', 'toast', 'copy']);

const ranges = [
  { id: 'all', name: '总账' },
  { id: 'monthly', name: '本月' },
  { id: 'weekly', name: '近7天' },
  { id: 'daily', name: '今日' },
];
const range = ref('all');
const filterStatus = ref('all');
const showAddSched = ref(false);
const newSched = ref({ action: 'generate', game: 'dlt', time: '09:00', count: 5 });

const report = computed(() => buildReport(props.tickets, range.value));

const filteredTickets = computed(() => {
  const list = (props.tickets || []).slice().reverse();
  if (filterStatus.value === 'all') return list;
  return list.filter((t) => t.status === filterStatus.value);
});

function fmtTicketBall(gameKey, v, isExtra = false) {
  const g = props.games[gameKey];
  if (g && g.type === 'digit') {
    if (isExtra && gameKey === 'qxc') return pad(v);
    return String(v);
  }
  return pad(v);
}

function playLabel(t) {
  if (t.game === 'kl8') return `选${t.playType}`;
  if (t.playType === 'direct') return '直选';
  if (t.playType === 'group3') return '组三';
  if (t.playType === 'group6') return '组六';
  return t.playType;
}

function statusCls(st) {
  if (st === 'won') return 's-hi';
  if (st === 'purchased') return 's-mid';
  return 's-low';
}

function statusText(t) {
  if (t.status === 'won') {
    const amt = t.prize && t.prize.amount > 0 ? ` ¥${t.prize.amount.toLocaleString()}` : ' 浮动奖';
    return `${t.prize?.levelName || '已中奖'}${amt}`;
  }
  if (t.status === 'lost') return '未中奖';
  if (t.status === 'purchased') return '已购买 · 待开奖';
  if (t.status === 'preview') return '仅参考（不算成本）';
  if (t.status === 'cancelled') return '已取消';
  return t.status;
}

function setStatus(id, st) {
  const next = props.tickets.map((t) => (t.id === id ? { ...t, status: st } : t));
  emit('update:tickets', next);
  emit('toast', st === 'purchased' ? '已确认购买并计入成本' : '已取消该注票据');
}

function removeOne(id) {
  emit('update:tickets', props.tickets.filter((t) => t.id !== id));
}

function clearCancelled() {
  const next = props.tickets.filter((t) => t.status !== 'cancelled');
  emit('update:tickets', next);
  emit('toast', '已清理已取消的票据');
}

function copyReport() {
  emit('copy', { text: reportToText(report.value), ok: '已复制盈亏战报文本' });
}

function exportJSON() {
  const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), tickets: props.tickets }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `lottery-ledger-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  emit('toast', '已导出台账备份 JSON');
}

function importJSON(ev) {
  const file = ev.target.files && ev.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result || '{}'));
      const arr = Array.isArray(data) ? data : data.tickets;
      if (!Array.isArray(arr)) throw new Error('格式无效');
      const have = new Set(props.tickets.map((x) => x.id));
      const merged = props.tickets.concat(arr.filter((x) => x && x.id && !have.has(x.id)));
      emit('update:tickets', merged);
      emit('toast', `导入成功，当前共 ${merged.length} 条台账`);
    } catch (e) {
      emit('toast', '导入失败：JSON 文件格式不正确');
    }
  };
  reader.readAsText(file);
  ev.target.value = '';
}

function addSchedule() {
  const s = newSched.value;
  const gName = s.game === 'all' ? '全彩种' : (props.games[s.game]?.name || s.game);
  const name = s.action === 'generate'
    ? `每日 ${s.time} 自动生成 ${gName} ${s.count || 5} 注`
    : `每日 ${s.time} ${gName} 开奖后自动兑奖`;
  const next = props.schedules.concat([{
    id: 'sch_' + Date.now().toString(36),
    name,
    action: s.action,
    game: s.game,
    time: s.time,
    count: s.count || 5,
    enabled: true,
  }]);
  emit('update:schedules', next);
  showAddSched.value = false;
  emit('toast', '已添加定时计划');
}

function toggleSched(id) {
  emit('update:schedules', props.schedules.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)));
}

function delSched(id) {
  emit('update:schedules', props.schedules.filter((s) => s.id !== id));
}

function copyCron(s) {
  const [hh, mm] = String(s.time || '09:00').split(':');
  const cmd = s.action === 'generate'
    ? `python scripts/lotto_cli.py generate --lottery-type ${s.game === 'all' ? 'dlt' : s.game} --count ${s.count || 5}`
    : `python scripts/lotto_cli.py check_prize`;
  const snippet = `# Linux / macOS crontab:\n${Number(mm)} ${Number(hh)} * * * ${cmd}\n# Windows PowerShell 定时命令:\n${cmd}`;
  emit('copy', { text: snippet, ok: '已复制 Cron 与 CLI 定时命令' });
}
</script>
