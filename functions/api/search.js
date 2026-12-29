/**
 * Cloudflare Pages Function: /api/search
 * Proxies music search for platforms exposed by the desktop source.
 * Query: ?q=keyword&source=wy|tx|kw|kg&limit=20
 */

const SOURCE_LABELS = {
  wy: '网易云音乐',
  tx: 'QQ音乐',
  kw: '酷我音乐',
  kg: '酷狗音乐',
};

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=30',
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

async function fetchJson(url, headers = {}, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, ...headers },
      signal: controller.signal,
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    try {
      return JSON.parse(text);
    } catch {
      // kuwo sometimes returns almost-json
      return JSON.parse(text.replace(/'/g, '"'));
    }
  } finally {
    clearTimeout(timer);
  }
}

async function searchWy(keyword, limit) {
  const headers = { Referer: 'https://music.163.com/' };
  let songs = [];
  try {
    const data = await fetchJson(
      `https://music.163.com/api/cloudsearch/pc?s=${encodeURIComponent(keyword)}&type=1&offset=0&limit=${limit}&total=true`,
      headers
    );
    songs = data?.result?.songs || [];
  } catch {}
  if (!songs.length) {
    const data = await fetchJson(
      `https://music.163.com/api/search/get/web?s=${encodeURIComponent(keyword)}&type=1&offset=0&limit=${limit}`,
      headers
    );
    songs = data?.result?.songs || [];
  }
  return songs.map((s) => {
    const artists = (s.artists || s.ar || []).map((a) => a.name).filter(Boolean).join(' / ');
    const albumObj = s.album || s.al || {};
    let artwork = (albumObj.picUrl || s.al?.picUrl || '').replace(/^http:\/\//i, 'https://');
    if (artwork) artwork = `${artwork}${artwork.includes('?') ? '&' : '?'}param=800y800`;
    const durationMs = s.duration || s.dt || 0;
    const priv = s.privilege || {};
    const types = [];
    if (s.l && s.l.size > 0) types.push({ type: '128k', size: s.l.size });
    if (s.h && s.h.size > 0 && (priv.maxbr || 0) >= 320000) types.push({ type: '320k', size: s.h.size });
    if (s.sq && s.sq.size > 0 && (priv.maxbr || 0) >= 999000) types.push({ type: 'flac', size: s.sq.size });
    if (s.hr && s.hr.size > 0 && priv.maxBrLevel === 'hires') types.push({ type: 'flac24bit', size: s.hr.size });
    return {
      id: String(s.id),
      songmid: String(s.id),
      hash: null,
      title: s.name || '未知歌曲',
      artist: artists || '未知歌手',
      album: albumObj.name || '',
      duration: Math.floor(durationMs / 1000),
      artwork,
      types,
      source: 'wy',
      sourceLabel: SOURCE_LABELS.wy,
    };
  });
}

const TX_SIGN_PART1 = [23, 14, 6, 36, 16, 40, 7, 19];
const TX_SIGN_PART2 = [16, 1, 32, 12, 19, 27, 8, 5];
const TX_SIGN_SCRAMBLE = [
  89, 39, 179, 150, 218, 82, 58, 252, 177, 52,
  186, 123, 120, 64, 242, 133, 143, 161, 121, 179,
];

async function txZzcSign(text) {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  const hash = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const part1 = TX_SIGN_PART1.map((idx) => hash[idx] || '').join('');
  const part2 = TX_SIGN_PART2.map((idx) => hash[idx] || '').join('');
  const part3 = TX_SIGN_SCRAMBLE.map((v, i) => v ^ parseInt(hash.slice(i * 2, i * 2 + 2), 16));
  const b64 = btoa(String.fromCharCode(...part3)).replace(/[\\/+=]/g, '');
  return `zzc${part1}${b64}${part2}`.toLowerCase();
}

function txSearchId() {
  let guid = '';
  for (let i = 0; i < 32; i++) guid += Math.floor(Math.random() * 16).toString(16);
  return guid.toUpperCase() + String(Math.floor(Math.random() * 100000)).padStart(5, '0');
}

async function searchTxMusicu(keyword, limit) {
  const payload = {
    comm: {
      _channelid: '0',
      _os_version: '6.2.9200-2',
      ct: '19',
      cv: '2151',
      guid: '1F70E520B2EAA7D25E11760783C53CA9',
      patch: '118',
      psrf_access_token_expiresAt: 0,
      psrf_qqaccess_token: '',
      psrf_qqopenid: '',
      psrf_qqunionid: '',
      tmeAppID: 'qqmusic',
      tmeLoginType: 0,
      uin: '0',
      wid: '7223299733393904640',
    },
    'music.search.SearchCgiService': {
      module: 'music.search.SearchCgiService',
      method: 'DoSearchForQQMusicDesktop',
      param: {
        grp: 1,
        num_per_page: limit,
        page_num: 1,
        query: keyword,
        remoteplace: 'txt.newclient.top',
        search_type: 0,
        searchid: txSearchId(),
      },
    },
  };
  const bodyStr = JSON.stringify(payload);
  const sign = await txZzcSign(bodyStr);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(`https://u.y.qq.com/cgi-bin/musics.fcg?sign=${sign}`, {
      method: 'POST',
      headers: {
        'User-Agent': 'QQMusic 14090508(android 12)',
        'Content-Type': 'application/json',
        Referer: 'https://y.qq.com/',
      },
      body: bodyStr,
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const req = data?.['music.search.SearchCgiService'] ?? data?.req;
    if (data?.code !== 0 || req?.code !== 0) {
      throw new Error(`QQ搜索返回异常 (${data?.code}/${req?.code})`);
    }
    return req?.data?.body?.song?.list || [];
  } finally {
    clearTimeout(timer);
  }
}

async function searchTx(keyword, limit) {
  let list = [];
  let lastErr;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      list = await searchTxMusicu(keyword, limit);
      if (list.length) break;
    } catch (e) {
      lastErr = e;
    }
  }

  // Fallback to smartbox_new if desktop RPC returns empty
  if (!list.length) {
    try {
      const smartUrl =
        `https://c.y.qq.com/splcloud/fcgi-bin/smartbox_new.fcg?is_xml=0&key=${encodeURIComponent(keyword)}` +
        `&g_tk=5381&loginUin=0&hostUin=0&format=json&inCharset=utf8&outCharset=utf-8&notice=0&platform=yqq.json&needNewCode=0`;
      const data = await fetchJson(smartUrl, { Referer: 'https://y.qq.com/' });
      const items = data?.data?.song?.itemlist || [];
      if (items.length) {
        return items.slice(0, limit).map((s) => ({
          id: s.mid || String(s.id || ''),
          songmid: s.mid || String(s.id || ''),
          hash: null,
          title: s.name || '未知歌曲',
          artist: s.singer || '未知歌手',
          album: '',
          duration: 0,
          artwork: '',
          types: [{ type: '128k' }, { type: '320k' }],
          source: 'tx',
          sourceLabel: SOURCE_LABELS.tx,
        }));
      }
    } catch (e) {
      lastErr = lastErr || e;
    }
  }

  if (!list.length && lastErr) throw lastErr;

  return list
    .filter((s) => s.mid || s.songmid)
    .map((s) => {
      const mid = s.mid || s.songmid || '';
      const artists = (s.singer || []).map((a) => a.name).filter(Boolean).join(' / ');
      const albumMid = s.album?.mid || s.albummid || '';
      const singerMid = s.singer?.[0]?.mid || '';
      const artwork = albumMid && albumMid !== '空'
        ? `https://y.gtimg.cn/music/photo_new/T002R800x800M000${albumMid}.jpg`
        : singerMid
          ? `https://y.gtimg.cn/music/photo_new/T001R500x500M000${singerMid}.jpg`
          : '';
      const file = s.file || {};
      const types = [];
      if (Number(file.size_128mp3) > 0) types.push({ type: '128k', size: Number(file.size_128mp3) });
      if (Number(file.size_320mp3) > 0) types.push({ type: '320k', size: Number(file.size_320mp3) });
      if (Number(file.size_flac) > 0) types.push({ type: 'flac', size: Number(file.size_flac) });
      if (Number(file.size_hires) > 0) types.push({ type: 'flac24bit', size: Number(file.size_hires) });
      if (!types.length) types.push({ type: '128k' }, { type: '320k' });
      return {
        id: mid,
        songmid: mid,
        hash: null,
        title: s.title || s.name || s.songname || '未知歌曲',
        artist: artists || '未知歌手',
        album: s.album?.name || s.albumname || '',
        duration: s.interval || 0,
        artwork,
        types,
        source: 'tx',
        sourceLabel: SOURCE_LABELS.tx,
      };
    });
}

async function searchKw(keyword, limit) {
  const data = await fetchJson(
    `https://search.kuwo.cn/r.s?client=kt&all=${encodeURIComponent(keyword)}` +
      `&pn=0&rn=${limit}&uid=794762570&ver=kwplayer_ar_9.2.2.1&vipver=1` +
      `&show_copyright_off=1&newver=1&ft=music&cluster=0&strategy=2012&encoding=utf8` +
      `&rformat=json&vermerge=1&mobi=1&issubtitle=1`,
    { Referer: 'https://www.kuwo.cn/' }
  );
  const list = data?.abslist || data?.list || [];
  return list.map((s) => {
    const rid = String(s.MUSICRID || s.rid || s.id || '').replace(/^MUSIC_/, '');
    let artwork = s.web_albumpic_short || s.albumpic || s.pic || '';
    if (artwork && !artwork.startsWith('http')) {
      artwork = `https://img2.kuwo.cn/star/albumcover/${artwork.replace(/^(120|240|300)\//, '500/')}`;
    } else if (artwork) {
      artwork = artwork.replace(/^http:\/\//i, 'https://').replace(/\/albumcover\/(120|240|300)\//, '/albumcover/500/');
    }
    const duration = parseInt(s.DURATION || s.duration || 0, 10) || 0;
    const types = [{ type: '128k' }, { type: '320k' }];
    return {
      id: rid,
      songmid: rid,
      hash: null,
      title: s.SONGNAME || s.name || s.songname || '未知歌曲',
      artist: s.ARTIST || s.artist || '未知歌手',
      album: s.ALBUM || s.album || '',
      duration,
      artwork,
      types,
      source: 'kw',
      sourceLabel: SOURCE_LABELS.kw,
    };
  });
}

async function searchKg(keyword, limit) {
  const headers = { Referer: 'https://www.kugou.com/' };
  const urls = [
    `https://mobilecdn.kugou.com/api/v3/search/song?format=json&keyword=${encodeURIComponent(keyword)}&page=1&pagesize=${limit}&showtype=1`,
    `https://songsearch.kugou.com/song_search_v2?keyword=${encodeURIComponent(keyword)}&page=1&pagesize=${limit}&userid=-1&clientver=&platform=WebFilter&filter=2&iscorrection=1&privilege_filter=0`,
  ];
  let list = [];
  let lastErr;
  for (const url of urls) {
    try {
      const data = await fetchJson(url, headers);
      list = data?.data?.info || data?.data?.lists || [];
      if (list.length) break;
    } catch (e) {
      lastErr = e;
    }
  }
  if (!list.length && lastErr) throw lastErr;

  return list.map((s) => {
    const hash = String(s.hash || s.FileHash || '').toLowerCase();
    const duration = s.duration || s.timeLength || s.Duration || 0;
    let artwork = s.album_img || s.imgUrl || s.Image || s.trans_param?.union_cover || '';
    if (artwork) artwork = artwork.replace('{size}', '400');
    const types = [{ type: '128k' }];
    if (s.hash_320 || s['320hash']) types.push({ type: '320k' });
    if (s.sqhash || s.SQFileHash) types.push({ type: 'flac' });
    if (s.hash_high || s.HQFileHash) types.push({ type: 'flac24bit' });
    return {
      id: hash || String(s.audio_id || s.AlbumID || s.ID || ''),
      songmid: hash || String(s.audio_id || s.ID || ''),
      hash: hash || null,
      title: s.songname || s.SongName || s.SongName || '未知歌曲',
      artist: s.singername || s.SingerName || '未知歌手',
      album: s.album_name || s.AlbumName || '',
      duration,
      artwork,
      types,
      source: 'kg',
      sourceLabel: SOURCE_LABELS.kg,
    };
  });
}

async function searchMg(keyword, limit) {
  const headers = {
    Referer: 'https://m.music.migu.cn/',
    Channel: '0146951',
  };
  const urls = [
    `https://m.music.migu.cn/migu/remoting/scr_search_tag?rows=${limit}&type=2&keyword=${encodeURIComponent(keyword)}&pgc=1`,
    `https://pd.musicapp.migu.cn/MIGUM3.0/v1.0/content/search_all.do?text=${encodeURIComponent(keyword)}&pageNo=1&pageSize=${limit}&searchSwitch=%7B%22song%22%3A1%7D`,
  ];
  let list = [];
  let lastErr;
  for (const url of urls) {
    try {
      const data = await fetchJson(url, headers);
      list = data?.musics || data?.songResultData?.result || [];
      if (list.length) break;
    } catch (e) {
      lastErr = e;
    }
  }
  if (!list.length && lastErr) throw lastErr;

  return list.map((s) => {
    const songmid = s.copyrightId || s.copyrightID || s.id || s.songId || s.contentId || '';
    const artists = Array.isArray(s.artists)
      ? s.artists.map((a) => a.name).filter(Boolean).join(' / ')
      : s.singerName || s.artist || '';
    const types = [{ type: '128k' }, { type: '320k' }];
    return {
      id: String(songmid),
      songmid: String(songmid),
      hash: null,
      title: s.songName || s.name || s.title || '未知歌曲',
      artist: artists || '未知歌手',
      album: s.albumName || s.album || '',
      duration: 0,
      artwork: s.cover || s.pic || s.imgItems?.[0]?.img || '',
      types,
      source: 'mg',
      sourceLabel: SOURCE_LABELS.mg,
    };
  });
}

const SEARCHERS = {
  wy: searchWy,
  tx: searchTx,
  kw: searchKw,
  kg: searchKg,
};

export async function onRequest(context) {
  const { request } = context;
  if (request.method === 'OPTIONS') return corsPreflight();
  if (request.method !== 'GET') return json({ code: 405, message: 'Method Not Allowed' }, 405);

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') || searchParams.get('keyword') || '').trim();
  const source = (searchParams.get('source') || 'tx').toLowerCase();
  const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '20', 10) || 20, 1), 50);

  if (!q) return json({ code: 400, message: '缺少搜索关键词 q', songs: [] }, 400);
  if (!SEARCHERS[source]) {
    return json({ code: 400, message: `不支持的音源: ${source}`, songs: [] }, 400);
  }

  try {
    const songs = await SEARCHERS[source](q, limit);
    return json({
      code: 0,
      source,
      sourceLabel: SOURCE_LABELS[source],
      keyword: q,
      songs: Array.isArray(songs) ? songs : [],
    });
  } catch (err) {
    const message =
      err?.name === 'AbortError'
        ? `${SOURCE_LABELS[source] || source} 搜索超时，请换音源或稍后重试`
        : err?.message || '搜索失败';
    return json({ code: 500, message, songs: [] }, 500);
  }
}
