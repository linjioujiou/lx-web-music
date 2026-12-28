/**
 * Pure-Web LX Music custom source runtime for Cloudflare Pages Functions.
 * Implements the minimal `globalThis.lx` contract (events, request, crypto.md5, crypto.randomBytes)
 * using only Web standard APIs (zero Node.js builtins, zero eval).
 */
import { IKUN_RAW_SCRIPT_META, runIkunV6Script } from './ikun-v6.js';

const REQUEST_TIMEOUT = 20000;
const DECOY_HOST_RE = /cdn-img\.gitcode\.com/i;

function md5Hex(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  const len = bytes.length;
  const wordsLen = (((len + 8) >>> 6) + 1) << 4;
  const w = new Uint32Array(wordsLen);
  for (let i = 0; i < len; i++) w[i >> 2] |= bytes[i] << ((i & 3) << 3);
  w[len >> 2] |= 0x80 << ((len & 3) << 3);
  w[wordsLen - 2] = (len << 3) >>> 0;
  w[wordsLen - 1] = len >>> 29;
  const K = new Uint32Array(64);
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;
  const S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ];
  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;
  for (let i = 0; i < wordsLen; i += 16) {
    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;
    for (let j = 0; j < 64; j++) {
      let F;
      let g;
      if (j < 16) { F = (B & C) | (~B & D); g = j; }
      else if (j < 32) { F = (D & B) | (~D & C); g = (5 * j + 1) & 15; }
      else if (j < 48) { F = B ^ C ^ D; g = (3 * j + 5) & 15; }
      else { F = C ^ (B | ~D); g = (7 * j) & 15; }
      const tmp = (A + F + K[j] + w[i + g]) >>> 0;
      A = D;
      D = C;
      C = B;
      B = (B + ((tmp << S[j]) | (tmp >>> (32 - S[j])))) >>> 0;
    }
    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }
  const out = new Uint8Array(16);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, a0, true);
  dv.setUint32(4, b0, true);
  dv.setUint32(8, c0, true);
  dv.setUint32(12, d0, true);
  let hex = '';
  for (let i = 0; i < 16; i++) hex += out[i].toString(16).padStart(2, '0');
  return hex;
}

function wrapBytes(u8) {
  u8.toString = (enc = 'utf8') => {
    if (enc === 'hex') {
      let hex = '';
      for (let i = 0; i < u8.length; i++) hex += u8[i].toString(16).padStart(2, '0');
      return hex;
    }
    if (enc === 'base64') {
      let bin = '';
      for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
      return btoa(bin);
    }
    return new TextDecoder().decode(u8);
  };
  return u8;
}

let runtimePromise = null;
let initNetPending = null;

function createLxRuntime() {
  let reqHandler = null;
  let initedResolve = null;
  let initedReject = null;
  const initedPromise = new Promise((resolve, reject) => {
    initedResolve = resolve;
    initedReject = reject;
  });

  const lx = {
    EVENT_NAMES: {
      request: 'request',
      inited: 'inited',
      updateAlert: 'updateAlert',
    },
    version: '2.0.0',
    env: 'desktop',
    currentScriptInfo: { ...IKUN_RAW_SCRIPT_META },
    utils: {
      buffer: {
        from(input, enc) {
          if (input instanceof Uint8Array) return wrapBytes(new Uint8Array(input));
          if (enc === 'base64') return wrapBytes(Uint8Array.from(atob(String(input)), (c) => c.charCodeAt(0)));
          if (enc === 'hex') {
            const hex = String(input);
            const arr = new Uint8Array(hex.length >> 1);
            for (let i = 0; i < arr.length; i++) arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
            return wrapBytes(arr);
          }
          return wrapBytes(new TextEncoder().encode(String(input)));
        },
        bufToString(buf, enc) {
          return wrapBytes(buf instanceof Uint8Array ? buf : new Uint8Array(buf)).toString(enc);
        },
      },
      crypto: {
        md5: md5Hex,
        randomBytes(size) {
          return wrapBytes(crypto.getRandomValues(new Uint8Array(size)));
        },
        aesEncrypt() {
          return wrapBytes(new Uint8Array(0));
        },
        rsaEncrypt() {
          return wrapBytes(new Uint8Array(0));
        },
      },
      zlib: {
        inflate: (b) => b,
        deflate: (b) => b,
      },
    },
    on(event, fn) {
      if (event === 'request') reqHandler = fn;
    },
    send(event, data) {
      if (event === 'inited' && initedResolve) {
        initedResolve(data);
        initedResolve = null;
      }
      return Promise.resolve();
    },
    request(url, options, callback) {
      const method = String(options?.method || 'GET').toUpperCase();
      const headers = { ...(options?.headers || {}) };
      const timeoutMs = Number(options?.timeout) || REQUEST_TIMEOUT;
      let body;
      if (options?.body !== undefined && method !== 'GET' && method !== 'HEAD') {
        body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const task = fetch(url, {
        method,
        headers,
        body,
        redirect: 'follow',
        signal: controller.signal,
      })
        .then(async (res) => {
          const text = await res.text();
          let parsed = text;
          try {
            parsed = JSON.parse(text);
          } catch {}
          const respHeaders = {};
          res.headers.forEach((v, k) => {
            respHeaders[k] = v;
          });
          callback(null, { statusCode: res.status, headers: respHeaders, body: parsed }, parsed);
        })
        .catch((err) => {
          callback(err?.name === 'AbortError' ? new Error('音源请求超时') : err);
        })
        .finally(() => clearTimeout(timer));

      if (typeof url === 'string' && url.includes('/lx/init')) {
        initNetPending = task;
      }
      return () => controller.abort();
    },
  };

  globalThis.lx = lx;
  try {
    runIkunV6Script();
  } catch (err) {
    if (initedReject) initedReject(err);
    throw err;
  }

  return initedPromise.then(async (initedData) => {
    if (!reqHandler) throw new Error('音源脚本未注册 request 处理器');
    if (initNetPending) {
      try {
        await initNetPending;
      } catch {}
    }
    return {
      sources: initedData?.sources || {},
      handler: reqHandler,
    };
  });
}

function getRuntime(forceReset = false) {
  if (forceReset) {
    runtimePromise = null;
    initNetPending = null;
  }
  if (!runtimePromise) {
    runtimePromise = createLxRuntime().catch((err) => {
      runtimePromise = null;
      throw err;
    });
  }
  return runtimePromise;
}

export async function resolveIkunMusicUrl(source, musicInfo, type) {
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const runtime = await getRuntime(attempt > 0);
      const result = await runtime.handler({
        source,
        action: 'musicUrl',
        info: {
          type,
          musicInfo,
        },
      });
      const url = typeof result === 'string' ? result.trim() : '';
      if (!/^https?:\/\//i.test(url)) {
        throw new Error('音源未返回有效播放地址');
      }
      if (DECOY_HOST_RE.test(url)) {
        throw new Error('音源鉴权会话异常，请稍后重试');
      }
      return url;
    } catch (err) {
      lastError = err;
      const msg = String(err?.message || err || '');
      // Retry once with fresh session if session expired or init raced
      if (attempt === 0 && /session|sid|过期|超时|会话|401|403/i.test(msg)) {
        continue;
      }
      throw err;
    }
  }
  throw lastError || new Error('音源解析失败');
}
