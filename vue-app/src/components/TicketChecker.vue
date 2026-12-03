<template>
  <div class="card" style="margin-top:0">
    <div class="rc-head">
      <h2 style="margin:0"><span class="dot"></span>核对中奖</h2>
      <div class="rc-tools">
        <button type="button" class="ghost sm" @click="importCurrentTickets">导入当前推荐列表</button>
        <button type="button" class="ghost sm" @click="clearAll">清空</button>
      </div>
    </div>

    <div class="chk-controls">
      <label class="chk-field">
        <span>核对模式</span>
        <select v-model="mode">
          <option value="single">按指定期号核对</option>
          <option value="recent30">扫描最近 30 期历史战绩</option>
        </select>
      </label>

      <label class="chk-field" v-if="mode === 'single'">
        <span>目标开奖期号</span>
        <select v-model="selectedCode">
          <option v-for="d in recentDraws" :key="d.code" :value="d.code">
            第 {{ d.code }} 期（{{ d.date }}）
          </option>
        </select>
      </label>

      <label class="chk-field" v-if="game.playTypes && game.playTypes.length">
        <span>投注玩法</span>
        <select v-model="playType">
          <option v-for="pt in game.playTypes.filter((x) => x.id !== '20')" :key="pt.id" :value="pt.id">
            {{ pt.name }}
          </option>
        </select>
      </label>

      <label class="chk-field sm">
        <span>倍数</span>
        <input type="number" min="1" max="99" v-model.number="multiple" />
      </label>

      <label class="chk-toggle" v-if="game.supportsAdditional">
        <input type="checkbox" v-model="additional" />
        <span>大乐透追加（3元/注）</span>
      </label>
    </div>

    <div class="chk-input">
      <textarea
        v-model="rawText"
        :placeholder="placeholderText"
        rows="5"
      ></textarea>
      <div class="chk-actions">
        <span class="pm-hint">每行一注，支持空格 / 逗号 / + 分隔</span>
        <button type="button" class="primary mini" @click="runCheck">开始核对中奖</button>
      </div>
    </div>

    <!-- 目标期号开奖展示 -->
    <div v-if="mode === 'single' && targetDraw" class="chk-draw-banner">
      <div class="chk-draw-meta">
        <b>第 {{ targetDraw.code }} 期开奖号码</b>
        <span>{{ targetDraw.date }}</span>
        <span v-if="targetDetail && targetDetail.pool" class="chk-pool">
          奖池 {{ formatMoneyCN(targetDetail.pool) }}
        </span>
      </div>
      <div class="balls sm">
        <span v-for="(v, idx) in targetDraw.main" :key="'dm' + idx" class="ball" :class="game.main.cls">{{ showBall(v) }}</span>
        <template v-if="targetDraw.extra && targetDraw.extra.length">
          <span class="sep">|</span>
          <span v-for="(v, idx) in targetDraw.extra" :key="'de' + idx" class="ball" :class="game.extra ? game.extra.cls : 'blue'">{{ showBall(v, true) }}</span>
        </template>
      </div>
    </div>

    <!-- 单期核对结果 -->
    <div v-if="singleResult" class="chk-result">
      <div class="an-sum">
        <div class="an-sum-item"><span>核对注数</span><b>{{ singleResult.items.length }} 注</b></div>
        <div class="an-sum-item"><span>中奖注数</span><b :style="{ color: singleResult.wonCount ? '#2ee6a8' : '#8b96b3' }">{{ singleResult.wonCount }} 注</b></div>
        <div class="an-sum-item"><span>总投入</span><b>¥{{ singleResult.totalCost }}</b></div>
        <div class="an-sum-item"><span>合计奖金</span><b :style="{ color: singleResult.totalPrize ? '#ffc247' : '#8b96b3' }">¥{{ singleResult.totalPrize.toLocaleString() }}</b></div>
        <div class="an-sum-item"><span>净盈亏</span><b :style="{ color: singleResult.net >= 0 ? '#2ee6a8' : '#ff5b6e' }">{{ singleResult.net >= 0 ? '+' : '' }}¥{{ singleResult.net.toLocaleString() }}</b></div>
      </div>

      <div class="chk-list">
        <div v-for="(row, ri) in singleResult.items" :key="ri" class="chk-row" :class="{ won: row.res.won }">
          <span class="idx">{{ ri + 1 }}</span>
          <div class="balls sm">
            <span
              v-for="(v, vi) in row.main"
              :key="'m' + vi"
              class="ball"
              :class="[game.main.cls, { hit: row.res.hitMainIndices.includes(vi) }]"
            >{{ showBall(v) }}</span>
            <template v-if="row.extra.length">
              <span class="sep">|</span>
              <span
                v-for="(v, vi) in row.extra"
                :key="'e' + vi"
                class="ball"
                :class="[game.extra ? game.extra.cls : 'blue', { hit: row.res.hitExtraIndices.includes(vi) }]"
              >{{ showBall(v, true) }}</span>
            </template>
          </div>
          <div class="chk-row-meta">
            <span class="chk-hit-cnt">命中 {{ row.res.hitMain }}<template v-if="game.extra || game.hasSpecialDrawBall"> + {{ row.res.hitExtra }}</template></span>
            <span class="score" :class="row.res.won ? 's-hi' : 's-low'">
              {{ row.res.levelName }}<template v-if="row.res.won"> · {{ row.res.totalAmount > 0 ? '¥' + row.res.totalAmount.toLocaleString() : '浮动奖' }}</template>
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- 最近 30 期历史扫描结果 -->
    <div v-if="scanResult" class="chk-result">
      <div class="an-sum">
        <div class="an-sum-item"><span>扫描范围</span><b>近 {{ scanResult.periods }} 期</b></div>
        <div class="an-sum-item"><span>号码组数</span><b>{{ scanResult.groupCount }} 注</b></div>
        <div class="an-sum-item"><span>累计中奖次</span><b style="color:#2ee6a8">{{ scanResult.totalWins }} 次</b></div>
        <div class="an-sum-item"><span>最佳奖级</span><b style="color:#ffc247">{{ scanResult.bestLabel || '未中奖' }}</b></div>
        <div class="an-sum-item"><span>模拟总奖金</span><b style="color:#ffc247">¥{{ scanResult.totalPrize.toLocaleString() }}</b></div>
      </div>
      <div v-if="scanResult.hits.length" class="chk-list">
        <div v-for="(h, hi) in scanResult.hits.slice(0, 30)" :key="hi" class="chk-row won">
          <span class="rc-code" style="min-width:90px">第 {{ h.code }} 期</span>
          <span class="rc-date" style="min-width:95px">{{ h.date }}</span>
          <span style="font-size:12px;color:#c6cee4">第 {{ h.groupIdx + 1 }} 注命中 {{ h.res.hitMain }}<template v-if="game.extra"> + {{ h.res.hitExtra }}</template></span>
          <span class="score s-hi" style="margin-left:auto">{{ h.res.levelName }} · {{ h.res.totalAmount ? '¥' + h.res.totalAmount.toLocaleString() : '浮动奖' }}</span>
        </div>
      </div>
      <div v-else class="empty"><span class="big">◦</span>这批号码在最近 {{ scanResult.periods }} 期历史开奖中未触发中奖</div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { parsePasted, splitGroup, pad, fmtBall } from '../engine.js';
import { evaluateTicket } from '../prizes.js';
import { formatMoneyCN } from '../api.js';

const props = defineProps({
  game: { type: Object, required: true },
  draws: { type: Array, default: () => [] },
  detailsMap: { type: Object, default: () => ({}) },
  currentTickets: { type: Array, default: () => [] },
  defaultPlayType: { type: String, default: '' },
});

const emit = defineEmits(['toast']);

const mode = ref('single');
const selectedCode = ref('');
const rawText = ref('');
const multiple = ref(1);
const additional = ref(false);
const playType = ref(props.defaultPlayType || props.game.defaultPlayType || '');

const singleResult = ref(null);
const scanResult = ref(null);

const recentDraws = computed(() => (props.draws || []).slice(-60).reverse());
const targetDraw = computed(() => recentDraws.value.find((d) => String(d.code) === String(selectedCode.value)) || recentDraws.value[0] || null);
const targetDetail = computed(() => (targetDraw.value ? props.detailsMap[String(targetDraw.value.code)] || null : null));

watch(() => props.draws, (arr) => {
  if (arr && arr.length) {
    selectedCode.value = String(arr[arr.length - 1].code);
  }
}, { immediate: true });

watch(() => props.game.key, () => {
  playType.value = props.defaultPlayType || props.game.defaultPlayType || '';
  additional.value = false;
  singleResult.value = null;
  scanResult.value = null;
});

const placeholderText = computed(() => {
  const k = props.game.key;
  if (k === 'ssq') return '粘贴双色球号码（每行一注），例：\n02 14 19 21 24 27 + 10\n红球 03 08 15 22 27 31 蓝球 09';
  if (k === 'dlt') return '粘贴大乐透号码（每行一注），例：\n05 06 08 17 19 + 06 08\n前区 01 06 10 17 26 后区 02 05';
  if (k === 'qxc') return '粘贴七星彩号码（前6位 0-9 + 第7位 0-14），例：\n4 1 2 4 6 2 + 6';
  if (k === 'kl8') return '粘贴快乐8号码（按所选玩法，如选十为 10 个 01-80 号码），例：\n02 08 09 16 18 19 21 25 26 27';
  if (k === 'fc3d' || k === 'pl3') return '粘贴 3 位数字（0-9），例：\n7 8 4\n493';
  if (k === 'pl5') return '粘贴 5 位数字（0-9），例：\n9 2 5 1 8\n92518';
  return '粘贴号码（每行一注），支持空格/逗号/+ 分隔';
});

function showBall(v, isExtra = false) {
  if (props.game.type === 'digit') {
    if (isExtra && props.game.key === 'qxc') return pad(v);
    return String(v);
  }
  return fmtBall(v, props.game);
}

function importCurrentTickets() {
  if (!props.currentTickets || !props.currentTickets.length) {
    emit('toast', '当前推荐列表为空，请先生成号码');
    return;
  }
  rawText.value = props.currentTickets.map((t) => {
    const m = t.st.nums.map((v) => showBall(v)).join(' ');
    const e = t.extra && t.extra.length ? ' + ' + t.extra.map((v) => showBall(v, true)).join(' ') : '';
    return m + e;
  }).join('\n');
  emit('toast', `已导入 ${props.currentTickets.length} 注推荐号码`);
}

function clearAll() {
  rawText.value = '';
  singleResult.value = null;
  scanResult.value = null;
}

function runCheck() {
  const groups = parsePasted(rawText.value, props.game);
  if (!groups.length) {
    emit('toast', '请先粘贴或导入至少一注号码');
    return;
  }
  const expectedMain = props.game.key === 'kl8'
    ? Math.max(1, Math.min(10, Number(playType.value) || 10))
    : props.game.main.pick;

  const parsed = [];
  for (const g of groups) {
    const { main, extra } = splitGroup(g, props.game, playType.value);
    if (main.length < expectedMain) continue;
    parsed.push({ main: main.slice(0, expectedMain), extra });
  }
  if (!parsed.length) {
    emit('toast', `格式不匹配：${props.game.name}需要每行 ${expectedMain} 个主号`);
    return;
  }

  singleResult.value = null;
  scanResult.value = null;

  if (mode.value === 'single') {
    const draw = targetDraw.value;
    if (!draw) { emit('toast', '暂无可用开奖数据'); return; }
    const detail = targetDetail.value;
    let totalCost = 0;
    let totalPrize = 0;
    let wonCount = 0;
    const items = parsed.map((p) => {
      const res = evaluateTicket(props.game.key, {
        nums: p.main,
        extra: p.extra,
        playType: playType.value,
        multiple: multiple.value,
        additional: additional.value,
      }, draw, detail);
      totalCost += res.cost;
      totalPrize += res.totalAmount;
      if (res.won) wonCount++;
      return { ...p, res };
    });
    singleResult.value = {
      items,
      wonCount,
      totalCost: +totalCost.toFixed(2),
      totalPrize: +totalPrize.toFixed(2),
      net: +(totalPrize - totalCost).toFixed(2),
    };
    emit('toast', wonCount ? `核对完成：命中 ${wonCount} 注！` : '核对完成：本期未中奖');
  } else {
    const slice = (props.draws || []).slice(-30).reverse();
    const hits = [];
    let totalPrize = 0;
    let bestLevel = 99;
    let bestLabel = '';
    slice.forEach((draw) => {
      const detail = props.detailsMap[String(draw.code)] || null;
      parsed.forEach((p, idx) => {
        const res = evaluateTicket(props.game.key, {
          nums: p.main,
          extra: p.extra,
          playType: playType.value,
          multiple: multiple.value,
          additional: additional.value,
        }, draw, detail);
        if (res.won) {
          hits.push({ code: draw.code, date: draw.date, groupIdx: idx, res });
          totalPrize += res.totalAmount;
          if (res.level > 0 && res.level < bestLevel) {
            bestLevel = res.level;
            bestLabel = res.levelName;
          }
        }
      });
    });
    scanResult.value = {
      periods: slice.length,
      groupCount: parsed.length,
      totalWins: hits.length,
      bestLabel,
      totalPrize: +totalPrize.toFixed(2),
      hits,
    };
    emit('toast', `已扫描最近 ${slice.length} 期，共触发 ${hits.length} 次中奖`);
  }
}
</script>
