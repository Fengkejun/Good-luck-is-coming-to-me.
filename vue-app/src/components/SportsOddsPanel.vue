<template>
  <div class="card" style="margin-top:0">
    <div class="rc-head">
      <h2 style="margin:0"><span class="dot"></span>竞彩赔率</h2>
      <div class="rc-tools">
        <button type="button" class="ghost sm" :class="{ on: sport === 'football' }" @click="switchSport('football')">⚽ 竞彩足球</button>
        <button type="button" class="ghost sm" :class="{ on: sport === 'basketball' }" @click="switchSport('basketball')">🏀 竞彩篮球</button>
        <button type="button" class="ghost sm" :disabled="loading" @click="loadOdds">{{ loading ? '刷新中…' : '刷新赔率' }}</button>
      </div>
    </div>

    <div class="jc-filter">
      <select v-model="selectedLeague" class="ledger-sel">
        <option value="">全部联赛 ({{ matches.length }} 场)</option>
        <option v-for="lg in leagues" :key="lg" :value="lg">{{ lg }}</option>
      </select>
      <input class="rc-search" v-model="keyword" placeholder="搜索队名 / 赛事编号…" />
      <span class="jc-time" v-if="updatedAt">更新于 {{ updatedAt }}</span>
    </div>

    <div v-if="loading && !matches.length" class="empty">
      <span class="big">◦</span>正在从中国体彩官方接口拉取在售赛事与赔率…
    </div>
    <div v-else-if="errorMsg && !matches.length" class="empty">
      <span class="big">!</span>{{ errorMsg }}<br>
      <span style="font-size:12px">请确认当前网络可访问 webapi.sporttery.cn，或稍后重试</span>
    </div>
    <div v-else-if="!filtered.length" class="empty">
      <span class="big">◦</span>当前筛选条件下暂无在售赛事
    </div>

    <!-- 竞彩足球列表 -->
    <div v-else-if="sport === 'football'" class="jc-list">
      <div v-for="m in filtered" :key="m.id" class="jc-card">
        <div class="jc-meta">
          <span class="jc-num">{{ m.num }}</span>
          <span class="jc-league" :style="{ background: m.leagueColor }">{{ m.league }}</span>
          <span class="jc-dt">{{ m.matchDate }} {{ m.matchTime }}</span>
        </div>
        <div class="jc-teams">
          <span class="jc-team home">{{ m.home }}<em v-if="m.homeRank">{{ m.homeRank }}</em></span>
          <span class="jc-vs">VS</span>
          <span class="jc-team away">{{ m.away }}<em v-if="m.awayRank">{{ m.awayRank }}</em></span>
        </div>
        <div class="jc-odds">
          <div class="jc-row" v-if="m.had">
            <span class="jc-line">胜平负</span>
            <button type="button" class="odd-btn" :class="{ on: isPicked(m.id, 'had-h') }" @click="togglePick(m, 'had-h', '胜', m.had.h)">
              <span>胜</span><b>{{ m.had.h }}</b>
            </button>
            <button type="button" class="odd-btn" :class="{ on: isPicked(m.id, 'had-d') }" @click="togglePick(m, 'had-d', '平', m.had.d)">
              <span>平</span><b>{{ m.had.d }}</b>
            </button>
            <button type="button" class="odd-btn" :class="{ on: isPicked(m.id, 'had-a') }" @click="togglePick(m, 'had-a', '负', m.had.a)">
              <span>负</span><b>{{ m.had.a }}</b>
            </button>
          </div>
          <div class="jc-row" v-if="m.hhad">
            <span class="jc-line">让球 {{ m.hhad.line }}</span>
            <button type="button" class="odd-btn" :class="{ on: isPicked(m.id, 'hhad-h') }" @click="togglePick(m, 'hhad-h', `让${m.hhad.line}胜`, m.hhad.h)">
              <span>让胜</span><b>{{ m.hhad.h }}</b>
            </button>
            <button type="button" class="odd-btn" :class="{ on: isPicked(m.id, 'hhad-d') }" @click="togglePick(m, 'hhad-d', `让${m.hhad.line}平`, m.hhad.d)">
              <span>让平</span><b>{{ m.hhad.d }}</b>
            </button>
            <button type="button" class="odd-btn" :class="{ on: isPicked(m.id, 'hhad-a') }" @click="togglePick(m, 'hhad-a', `让${m.hhad.line}负`, m.hhad.a)">
              <span>让负</span><b>{{ m.hhad.a }}</b>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 竞彩篮球列表 -->
    <div v-else class="jc-list">
      <div v-for="m in filtered" :key="m.id" class="jc-card">
        <div class="jc-meta">
          <span class="jc-num">{{ m.num }}</span>
          <span class="jc-league" :style="{ background: m.leagueColor }">{{ m.league }}</span>
          <span class="jc-dt">{{ m.matchDate }} {{ m.matchTime }}</span>
        </div>
        <div class="jc-teams">
          <span class="jc-team away">{{ m.away }}(客)<em v-if="m.awayRank">{{ m.awayRank }}</em></span>
          <span class="jc-vs">VS</span>
          <span class="jc-team home">{{ m.home }}(主)<em v-if="m.homeRank">{{ m.homeRank }}</em></span>
        </div>
        <div class="jc-odds">
          <div class="jc-row" v-if="m.mnl">
            <span class="jc-line">胜负</span>
            <button type="button" class="odd-btn" :class="{ on: isPicked(m.id, 'mnl-a') }" @click="togglePick(m, 'mnl-a', '客胜', m.mnl.a)">
              <span>客胜</span><b>{{ m.mnl.a }}</b>
            </button>
            <button type="button" class="odd-btn" :class="{ on: isPicked(m.id, 'mnl-h') }" @click="togglePick(m, 'mnl-h', '主胜', m.mnl.h)">
              <span>主胜</span><b>{{ m.mnl.h }}</b>
            </button>
          </div>
          <div class="jc-row" v-if="m.hdc">
            <span class="jc-line">主让 {{ m.hdc.line }}</span>
            <button type="button" class="odd-btn" :class="{ on: isPicked(m.id, 'hdc-a') }" @click="togglePick(m, 'hdc-a', '客赢让分', m.hdc.a)">
              <span>客胜</span><b>{{ m.hdc.a }}</b>
            </button>
            <button type="button" class="odd-btn" :class="{ on: isPicked(m.id, 'hdc-h') }" @click="togglePick(m, 'hdc-h', `主${m.hdc.line}胜`, m.hdc.h)">
              <span>主胜</span><b>{{ m.hdc.h }}</b>
            </button>
          </div>
          <div class="jc-row" v-if="m.hilo">
            <span class="jc-line">总分 {{ m.hilo.line }}</span>
            <button type="button" class="odd-btn" :class="{ on: isPicked(m.id, 'hilo-h') }" @click="togglePick(m, 'hilo-h', `大${m.hilo.line}`, m.hilo.h)">
              <span>大分</span><b>{{ m.hilo.h }}</b>
            </button>
            <button type="button" class="odd-btn" :class="{ on: isPicked(m.id, 'hilo-l') }" @click="togglePick(m, 'hilo-l', `小${m.hilo.line}`, m.hilo.l)">
              <span>小分</span><b>{{ m.hilo.l }}</b>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 串关模拟计算条 -->
    <div v-if="picks.length" class="jc-slip">
      <div class="jc-slip-head">
        <b>串关模拟计算器（{{ picks.length }} 场 {{ picks.length === 1 ? '单关' : picks.length + '串1' }}）</b>
        <button type="button" class="ghost sm" @click="picks = []">清空</button>
      </div>
      <div class="jc-slip-tags">
        <span v-for="p in picks" :key="p.matchId" class="jc-pick-chip">
          {{ p.num }} {{ p.home }} {{ p.label }} @{{ p.sp }}
        </span>
      </div>
      <div class="jc-slip-calc">
        <label>模拟本金（元）<input type="number" min="2" step="2" v-model.number="stake" style="width:84px;margin-left:6px" /></label>
        <span>理论 SP 乘积：<b>{{ totalSp.toFixed(2) }}</b></span>
        <span>理论参考奖金：<b style="color:#ffc247">¥{{ (stake * totalSp).toFixed(2) }}</b></span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { fetchSportsOdds } from '../api.js';

const sport = ref('football');
const loading = ref(false);
const errorMsg = ref('');
const updatedAt = ref('');
const matches = ref([]);
const selectedLeague = ref('');
const keyword = ref('');
const picks = ref([]);
const stake = ref(10);

const leagues = computed(() => [...new Set(matches.value.map((m) => m.league).filter(Boolean))]);
const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return matches.value.filter((m) => {
    if (selectedLeague.value && m.league !== selectedLeague.value) return false;
    if (!kw) return true;
    return [m.num, m.league, m.home, m.away].some((s) => String(s || '').toLowerCase().includes(kw));
  });
});

const totalSp = computed(() => picks.value.reduce((acc, p) => acc * (Number(p.sp) || 1), 1));

async function loadOdds() {
  loading.value = true;
  errorMsg.value = '';
  const res = await fetchSportsOdds(sport.value);
  if (res.ok) {
    matches.value = res.matches;
    updatedAt.value = res.updatedAt;
  } else {
    matches.value = [];
    errorMsg.value = '暂未获取到实时竞彩数据';
  }
  loading.value = false;
}

function switchSport(s) {
  if (sport.value === s) return;
  sport.value = s;
  selectedLeague.value = '';
  keyword.value = '';
  picks.value = [];
  loadOdds();
}

function isPicked(matchId, optKey) {
  return picks.value.some((p) => p.matchId === matchId && p.optKey === optKey);
}

function togglePick(m, optKey, label, sp) {
  if (!sp || Number.isNaN(Number(sp))) return;
  const idx = picks.value.findIndex((p) => p.matchId === m.id);
  if (idx >= 0) {
    if (picks.value[idx].optKey === optKey) {
      picks.value.splice(idx, 1);
      return;
    }
    picks.value.splice(idx, 1, { matchId: m.id, num: m.num, home: m.home, optKey, label, sp });
  } else {
    picks.value.push({ matchId: m.id, num: m.num, home: m.home, optKey, label, sp });
  }
}

onMounted(loadOdds);
</script>
