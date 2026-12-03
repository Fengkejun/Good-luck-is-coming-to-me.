/* ===== Crypto 级密码学安全随机引擎（Web Crypto CSPRNG + 无偏拒绝采样） =====
 * 对标 lotto-agent：选号完全由确定性规则代码 + 密码学真随机完成，
 * 使用拒绝采样彻底消除 modulo bias（取模偏差），兼容浏览器与 Node 19+。
 */

const UINT32_MAX = 0x100000000;

function getCryptoObj() {
  if (typeof globalThis !== 'undefined' && globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    return globalThis.crypto;
  }
  return null;
}

export function isCryptoAvailable() {
  return getCryptoObj() !== null;
}

export function randomEngineInfo() {
  const secure = isCryptoAvailable();
  return {
    secure,
    label: secure ? 'Crypto CSPRNG' : 'Fallback PRNG',
    detail: secure
      ? 'Web Crypto API (getRandomValues) + 无偏拒绝采样'
      : '当前环境无 Web Crypto，已降级为标准随机',
  };
}

/**
 * 生成 [min, max] 闭区间内的均匀随机整数（无取模偏差）
 */
export function cryptoInt(min, max) {
  const lo = Math.ceil(min);
  const hi = Math.floor(max);
  if (hi <= lo) return lo;
  const range = hi - lo + 1;
  const cryptoObj = getCryptoObj();
  if (!cryptoObj) {
    return lo + Math.floor(Math.random() * range);
  }
  const limit = Math.floor(UINT32_MAX / range) * range;
  const buf = new Uint32Array(1);
  let x = 0;
  do {
    cryptoObj.getRandomValues(buf);
    x = buf[0];
  } while (x >= limit);
  return lo + (x % range);
}

/**
 * 生成 [0, 1) 53-bit 高精度密码学随机浮点数
 */
export function cryptoFloat() {
  const cryptoObj = getCryptoObj();
  if (!cryptoObj) return Math.random();
  const buf = new Uint32Array(2);
  cryptoObj.getRandomValues(buf);
  const hi = buf[0] >>> 5; // 27 bits
  const lo = buf[1] >>> 6; // 26 bits
  return (hi * 67108864 + lo) / 9007199254740992;
}

/**
 * 从 pool 中无放回均匀抽取 k 个元素（部分 Fisher-Yates + CSPRNG）
 */
export function cryptoSampleFromPool(pool, k) {
  const arr = pool.slice();
  const kk = Math.min(k, arr.length);
  const out = [];
  for (let i = 0; i < kk; i++) {
    const j = cryptoInt(i, arr.length - 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
    out.push(arr[i]);
  }
  return out;
}

/**
 * 从 [min, max] 无放回均匀抽取 k 个不重复数字（默认升序）
 */
export function cryptoSampleUnique(min, max, k, sorted = true) {
  const pool = [];
  for (let v = min; v <= max; v++) pool.push(v);
  const res = cryptoSampleFromPool(pool, k);
  return sorted ? res.sort((a, b) => a - b) : res;
}

/**
 * 生成可重复数字序列（如排列3、福彩3D、排列5、七星彩前6位）
 */
export function cryptoSampleDigits(count, min = 0, max = 9) {
  const out = [];
  for (let i = 0; i < count; i++) out.push(cryptoInt(min, max));
  return out;
}
