/**
 * Cloudflare Pages Function: /api/lyric
 * Returns word-by-word (YRC / KRC) + translation + romanization + LRC lyrics
 * for wy / tx / kw / kg, with cross-source Kugou KRC enrichment for true
 * millisecond-accurate Apple Music karaoke sweep on every platform.
 *
 * Query: ?source=wy&id=xxx&title=...&artist=...&duration=240
 */

const KRC_KEY = [64, 71, 97, 119, 94, 50, 116, 71, 81, 54, 49, 45, 206, 210, 110, 105];
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=600',
    },
  });
}

function corsPreflight() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

async function fetchJson(url, headers = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, ...headers },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`歌词接口 HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function decodeBase64Utf8(value) {
  if (!value) return '';
  const binary = atob(value);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder('utf-8').decode(bytes);
}

async function decodeKrcBase64(b64) {
  if (!b64) return '';
  const binary = atob(b64);
  const raw = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) raw[i] = binary.charCodeAt(i);
  if (raw.length <= 4) return '';
  const body = raw.slice(4);
  for (let i = 0; i < body.length; i++) body[i] ^= KRC_KEY[i % 16];
  const ds = new DecompressionStream('deflate');
  const writer = ds.writable.getWriter();
  writer.write(body);
  writer.close();
  return await new Response(ds.readable).text();
}

function normName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[\s()（）[\]【】·•\-_—.,'"!?！？：:《》/]+/g, '');
}

function pickBestKugouCandidate(candidates, title, artist, durationSec) {
  if (!Array.isArray(candidates) || !candidates.length) return null;
  const wantTitle = normName(title);
  const wantArtist = normName(artist);
  const wantDurMs = durationSec > 0 ? durationSec * 1000 : 0;

  let best = null;
  let bestScore = -Infinity;
  for (const cand of candidates.slice(0, 8)) {
    if (!cand?.id || !cand?.accesskey) continue;
    let score = Number(cand.score) || 0;
    // Prefer true syllable KRC (krctype === 2)
    if (Number(cand.krctype) === 2) score += 45;
    const cSong = normName(cand.song);
    const cSinger = normName(cand.singer);
    if (wantTitle && cSong) {
      if (cSong === wantTitle) score += 60;
      else if (cSong.includes(wantTitle) || wantTitle.includes(cSong)) score += 30;
      else score -= 40;
    }
    if (wantArtist && cSinger) {
      if (cSinger.includes(wantArtist) || wantArtist.includes(cSinger)) score += 25;
    }
    if (wantDurMs > 0 && Number(cand.duration) > 0) {
      const diff = Math.abs(Number(cand.duration) - wantDurMs);
      if (diff <= 3000) score += 30;
      else if (diff <= 8000) score += 10;
      else if (diff > 20000) score -= 50;
    }
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  // If we searched by keyword (not hash), require reasonable match quality
  if (wantTitle && bestScore < 20) return null;
  return best;
}

async function fetchKugouKrc({ hash = '', title = '', artist = '', duration = 0 }) {
  try {
    const cleanTitle = String(title || '').trim();
    const cleanArtist = String(artist || '').split(/[\/、,&]/)[0]?.trim() || '';
    const keyword = cleanTitle ? (cleanArtist ? `${cleanArtist} - ${cleanTitle}` : cleanTitle) : '';
    const params = new URLSearchParams({
      ver: '1',
      man: 'yes',
      client: 'mobi',
      keyword,
    });
    if (hash) params.set('hash', hash);
    if (duration > 0) params.set('duration', String(Math.round(duration * 1000)));

    const search = await fetchJson(
      `https://krcs.kugou.com/search?${params.toString()}`,
      { Referer: 'https://www.kugou.com/' },
      6500
    );
    const candidates = search?.candidates || [];
    const candidate = hash && candidates[0]?.id
      ? candidates[0]
      : pickBestKugouCandidate(candidates, cleanTitle, cleanArtist, duration);
    if (!candidate?.id || !candidate?.accesskey) return null;

    const krcRes = await fetchJson(
      `https://lyrics.kugou.com/download?ver=1&client=pc&id=${encodeURIComponent(candidate.id)}` +
        `&accesskey=${encodeURIComponent(candidate.accesskey)}&fmt=krc&charset=utf8`,
      { Referer: 'https://www.kugou.com/' },
      6500
    );
    if (krcRes?.content) {
      const krc = await decodeKrcBase64(krcRes.content);
      if (krc && /\[\d+,\d+\]<\d+,\d+,\d+>/.test(krc)) {
        return { krc, lrc: '' };
      }
    }
    if (hash) {
      const lrcRes = await fetchJson(
        `https://lyrics.kugou.com/download?ver=1&client=pc&id=${encodeURIComponent(candidate.id)}` +
          `&accesskey=${encodeURIComponent(candidate.accesskey)}&fmt=lrc&charset=utf8`,
        { Referer: 'https://www.kugou.com/' },
        6500
      );
      if (lrcRes?.content) {
        return { krc: '', lrc: decodeBase64Utf8(lrcRes.content) };
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function lyricWy(id) {
  const url =
    `https://music.163.com/api/song/lyric?id=${encodeURIComponent(id)}` +
    `&lv=1&tv=1&rv=1&yv=1&ytv=1&yrv=1`;
  const data = await fetchJson(url, { Referer: 'https://music.163.com/' });
  return {
    yrc: data?.yrc?.lyric || '',
    lyric: data?.lrc?.lyric || '',
    tlyric: data?.ytlrc?.lyric || data?.tlyric?.lyric || '',
    romalrc: data?.yromalrc?.lyric || data?.romalrc?.lyric || '',
  };
}

async function lyricTx(mid) {
  const url =
    `https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?songmid=${encodeURIComponent(mid)}` +
    `&g_tk=5381&loginUin=0&hostUin=0&format=json&inCharset=utf8&outCharset=utf-8&notice=0&platform=yqq.json&needNewCode=0`;
  const data = await fetchJson(url, { Referer: 'https://y.qq.com/' });
  return {
    yrc: '',
    lyric: decodeBase64Utf8(data?.lyric || ''),
    tlyric: decodeBase64Utf8(data?.trans || ''),
    romalrc: '',
  };
}

async function lyricKw(id) {
  const rid = String(id).replace(/^MUSIC_/, '');
  const data = await fetchJson(
    `https://www.kuwo.cn/openapi/v1/www/lyric/getlyric?musicId=${encodeURIComponent(rid)}`,
    { Referer: `https://www.kuwo.cn/play_detail/${rid}/` }
  );
  const list = data?.data?.lrclist || [];
  const lyric = list
    .map((line) => {
      const t = parseFloat(line.time);
      if (Number.isNaN(t)) return line.lineLyric || '';
      const m = Math.floor(t / 60);
      const s = t % 60;
      const mm = String(m).padStart(2, '0');
      const ss = s.toFixed(2).padStart(5, '0');
      return `[${mm}:${ss}]${line.lineLyric || ''}`;
    })
    .join('\n');
  return { yrc: '', lyric, tlyric: '', romalrc: '' };
}

async function lyricKg(hash, meta) {
  const res = await fetchKugouKrc({ hash, ...meta });
  return {
    yrc: '',
    krc: res?.krc || '',
    lyric: res?.lrc || '',
    tlyric: '',
    romalrc: '',
  };
}

const LYRIC_FETCHERS = {
  wy: lyricWy,
  tx: lyricTx,
  kw: lyricKw,
  kg: lyricKg,
};

export async function onRequest(context) {
  const { request } = context;
  if (request.method === 'OPTIONS') return corsPreflight();
  if (request.method !== 'GET') return json({ code: 405, message: 'Method Not Allowed' }, 405);

  const { searchParams } = new URL(request.url);
  const source = (searchParams.get('source') || 'wy').toLowerCase();
  const id =
    searchParams.get('id') ||
    searchParams.get('songId') ||
    searchParams.get('songmid') ||
    searchParams.get('hash') ||
    '';
  const title = searchParams.get('title') || '';
  const artist = searchParams.get('artist') || '';
  const duration = Number(searchParams.get('duration') || 0) || 0;

  if (!id) return json({ code: 400, message: '缺少 id', lyric: '' }, 400);
  if (!LYRIC_FETCHERS[source]) {
    return json({ code: 0, source, lyric: '', message: '该音源暂不支持歌词' });
  }

  try {
    const meta = { title, artist, duration };
    // Run native lyric fetch and (for tx/kw, or wy fallback) Kugou KRC syllable match in parallel
    const nativePromise = LYRIC_FETCHERS[source](id, meta).catch(() => ({
      yrc: '',
      krc: '',
      lyric: '',
      tlyric: '',
      romalrc: '',
    }));
    const crossKrcPromise =
      source !== 'kg' && title
        ? fetchKugouKrc(meta)
        : Promise.resolve(null);

    const [nativeRes, crossKrc] = await Promise.all([nativePromise, crossKrcPromise]);
    const yrc = nativeRes?.yrc || '';
    const krc = nativeRes?.krc || (!yrc && crossKrc?.krc ? crossKrc.krc : '');
    const lyric = nativeRes?.lyric || '';
    const tlyric = nativeRes?.tlyric || '';
    const romalrc = nativeRes?.romalrc || '';
    const format = yrc ? 'yrc' : krc ? 'krc' : lyric ? 'lrc' : 'none';

    return json({
      code: 0,
      source,
      id,
      format,
      yrc,
      krc,
      lyric,
      tlyric,
      romalrc,
    });
  } catch (err) {
    return json({ code: 500, message: err?.message || '歌词获取失败', lyric: '' }, 500);
  }
}
