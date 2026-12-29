/**
 * Cloudflare Pages Function: /api/discover
 * 网易云公开发现接口聚合：首页推荐 / 排行榜 / 歌单详情 / 歌手热门
 *
 *   ?type=home                → 推荐歌单、热门歌手、核心榜单（含前 3 首预览）、热搜
 *   ?type=toplists            → 全部官方榜单
 *   ?type=playlist&id=xxx     → 歌单 / 榜单详情 + 歌曲
 *   ?type=artist&id=xxx       → 歌手信息 + 热门 50 首
 */

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';
const WY_HEADERS = { 'User-Agent': UA, Referer: 'https://music.163.com/' };
const CORE_TOPLISTS = [19723756, 3779629, 3778678, 2884035]; // 飙升 / 新歌 / 热歌 / 原创

function json(data, status = 200, maxAge = 600) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': status === 200 ? `public, max-age=${maxAge}, s-maxage=${maxAge}` : 'no-store',
    },
  });
}

async function wy(path, timeoutMs = 9000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`https://music.163.com${path}`, {
      headers: WY_HEADERS,
      signal: controller.signal,
      cf: { cacheTtl: 300, cacheEverything: true },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data && data.code && data.code !== 200) throw new Error(data.message || data.msg || `code ${data.code}`);
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function https(url) {
  return url ? String(url).replace(/^http:\/\//i, 'https://') : '';
}

function sized(url, size = 300) {
  const u = https(url);
  if (!u) return '';
  return `${u}${u.includes('?') ? '&' : '?'}param=${size}y${size}`;
}

function normalizeTrack(t, privilege) {
  if (!t || !t.id) return null;
  const priv = privilege || t.privilege || {};
  const albumObj = t.al || t.album || {};
  const artists = (t.ar || t.artists || []).map((a) => a.name).filter(Boolean).join(' / ');
  const maxbr = priv.maxbr || 0;
  const types = [];
  if (t.l?.size || t.m?.size) types.push({ type: '128k', size: (t.l || t.m).size });
  if (t.h?.size && (maxbr === 0 || maxbr >= 320000)) types.push({ type: '320k', size: t.h.size });
  if (t.sq?.size && (maxbr === 0 || maxbr >= 999000)) types.push({ type: 'flac', size: t.sq.size });
  if (t.hr?.size && (!priv.maxBrLevel || priv.maxBrLevel === 'hires')) types.push({ type: 'flac24bit', size: t.hr.size });
  return {
    id: String(t.id),
    songmid: String(t.id),
    hash: null,
    title: t.name || '未知歌曲',
    artist: artists || '未知歌手',
    artistId: String((t.ar || t.artists || [])[0]?.id || ''),
    album: albumObj.name || '',
    duration: Math.floor((t.dt || t.duration || 0) / 1000),
    artwork: sized(albumObj.picUrl, 800),
    types,
    source: 'wy',
    sourceLabel: '网易云音乐',
  };
}

function normalizeTracks(tracks = [], privileges = []) {
  const privMap = new Map((privileges || []).map((p) => [String(p.id), p]));
  return tracks.map((t) => normalizeTrack(t, privMap.get(String(t.id)))).filter(Boolean);
}

async function playlistDetail(id, n = 200) {
  const data = await wy(`/api/v6/playlist/detail?id=${encodeURIComponent(id)}&n=${n}&s=0`);
  const p = data.playlist || {};
  return {
    playlist: {
      id: String(p.id || id),
      name: p.name || '歌单',
      cover: sized(p.coverImgUrl, 800),
      description: p.description || '',
      creator: p.creator?.nickname || '',
      trackCount: p.trackCount || (p.tracks || []).length,
      playCount: p.playCount || 0,
      updateFrequency: p.updateFrequency || '',
      isToplist: Boolean(p.ToplistType || p.updateFrequency || CORE_TOPLISTS.includes(Number(p.id))),
    },
    songs: normalizeTracks(p.tracks || [], data.privileges || []),
  };
}

async function toplists() {
  const data = await wy('/api/toplist');
  return (data.list || []).map((x) => ({
    id: String(x.id),
    name: x.name,
    cover: sized(x.coverImgUrl, 600),
    description: x.description || '',
    updateFrequency: x.updateFrequency || '',
    playCount: x.playCount || 0,
  }));
}

async function home() {
  const settle = (p) => p.then((v) => v, () => null);
  const [rcmd, artists, lists, hot] = await Promise.all([
    settle(wy('/api/personalized/playlist?limit=18')),
    settle(wy('/api/artist/top?limit=18&offset=0')),
    settle(toplists()),
    settle(wy('/api/search/hot?type=1111')),
  ]);

  const coreMeta = (lists || []).filter((x) => CORE_TOPLISTS.includes(Number(x.id)));
  coreMeta.sort((a, b) => CORE_TOPLISTS.indexOf(Number(a.id)) - CORE_TOPLISTS.indexOf(Number(b.id)));
  const previews = await Promise.all(
    coreMeta.map((m) => settle(playlistDetail(m.id, 3)).then((d) => ({ ...m, preview: (d?.songs || []).slice(0, 3) })))
  );

  return {
    playlists: (rcmd?.result || []).map((x) => ({
      id: String(x.id),
      name: x.name,
      cover: sized(x.picUrl, 600),
      playCount: x.playCount || 0,
      copywriter: x.copywriter || '',
    })),
    artists: (artists?.artists || []).map((a) => ({
      id: String(a.id),
      name: a.name,
      avatar: sized(a.picUrl || a.img1v1Url, 500),
      albumSize: a.albumSize || 0,
      musicSize: a.musicSize || 0,
    })),
    toplists: previews,
    hotSearch: (hot?.result?.hots || []).map((x) => x.first).filter(Boolean).slice(0, 12),
  };
}

async function artistDetail(id) {
  const data = await wy(`/api/v1/artist/${encodeURIComponent(id)}`);
  const a = data.artist || {};
  return {
    artist: {
      id: String(a.id || id),
      name: a.name || '歌手',
      avatar: sized(a.picUrl || a.img1v1Url, 800),
      description: a.briefDesc || '',
      musicSize: a.musicSize || 0,
      albumSize: a.albumSize || 0,
    },
    songs: normalizeTracks(data.hotSongs || [], []),
  };
}

export async function onRequest(context) {
  const { request } = context;
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS' },
    });
  }
  const url = new URL(request.url);
  const type = (url.searchParams.get('type') || 'home').toLowerCase();
  const id = (url.searchParams.get('id') || '').trim();

  try {
    if (type === 'home') return json({ code: 0, ...(await home()) }, 200, 900);
    if (type === 'toplists') return json({ code: 0, toplists: await toplists() }, 200, 1800);
    if (type === 'playlist') {
      if (!/^\d+$/.test(id)) return json({ code: 400, message: '缺少歌单 id' }, 400);
      return json({ code: 0, ...(await playlistDetail(id, 200)) }, 200, 600);
    }
    if (type === 'artist') {
      if (!/^\d+$/.test(id)) return json({ code: 400, message: '缺少歌手 id' }, 400);
      return json({ code: 0, ...(await artistDetail(id)) }, 200, 1800);
    }
    return json({ code: 400, message: `未知类型: ${type}` }, 400);
  } catch (err) {
    const message = err?.name === 'AbortError' ? '网易云接口超时，请稍后重试' : err?.message || '获取失败';
    return json({ code: 500, message }, 500);
  }
}
