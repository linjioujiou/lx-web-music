/**
 * LX Web Music — Tinted Pressing Player
 * Warm Cream Paper · Translucent Vinyl · Multi-Source Playback (ikun v6) · Word-by-Word Lyrics
 */

import { createAppleLyricsEngine } from './lyrics-engine.js?v=am-controls3';
import { extractVinylPalette, pickThemeColors } from './vinyl-palette.js?v=tp4';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

const PLACEHOLDER_COVER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Crect fill='%23F7EEDC' width='300' height='300'/%3E%3Ccircle cx='150' cy='150' r='74' fill='%23F25A1C' fill-opacity='.78'/%3E%3Ccircle cx='150' cy='150' r='24' fill='%23FBF5E9'/%3E%3Ccircle cx='150' cy='150' r='6' fill='%23F1E8D8'/%3E%3C/svg%3E";

const STORAGE_KEY = 'lx-web-queue-v1';
const FAVORITES_KEY = 'lx-web-favorites-v1';
const FAV_SONGS_KEY = 'lx-web-fav-songs-v1';
const RECENT_KEY = 'lx-web-recent-v1';
const QUALITY_KEY = 'lx-web-quality';
const VOLUME_KEY = 'lx-web-volume';
const THEME_KEY = 'lx-web-theme';
const ROOM_UID_KEY = 'lx-room-uid-v1';
const ROOM_NAME_KEY = 'lx-room-name-v1';

const VINYL_TINTS = [
  { cls: 'tint-0', tint: 'var(--vinyl-persimmon)', deep: 'var(--vinyl-persimmon-deep)' },
  { cls: 'tint-1', tint: 'var(--vinyl-bottle)', deep: 'var(--vinyl-bottle-deep)' },
  { cls: 'tint-2', tint: 'var(--vinyl-plum)', deep: 'var(--vinyl-plum-deep)' },
  { cls: 'tint-3', tint: 'var(--vinyl-citron)', deep: 'var(--vinyl-citron-deep)' },
  { cls: 'tint-4', tint: 'var(--vinyl-cobalt)', deep: 'var(--vinyl-cobalt-deep)' },
];

const SOURCES = ['wy', 'tx', 'kw', 'kg'];
const SUPPORTED_SOURCES = new Set(SOURCES);
const SOURCE_LABELS = {
  wy: '网易云音乐',
  tx: 'QQ音乐',
  kw: '酷我音乐',
  kg: '酷狗音乐',
};

let PLATFORM_QUALITY = {
  wy: ['128k', '320k', 'flac', 'flac24bit', 'hires', 'atmos', 'master'],
  tx: ['128k', '320k', 'flac', 'flac24bit', 'hires', 'atmos'],
  kg: ['128k', '320k', 'flac', 'flac24bit', 'hires', 'atmos', 'master'],
  kw: ['128k', '320k', 'flac', 'flac24bit', 'hires'],
};

const QUALITY_LABELS = {
  '128k': '标准',
  '320k': '较高',
  flac: '无损',
  flac24bit: '24-bit 无损',
  hires: 'Hi-Res',
  atmos: '全景声',
  master: '母带',
};

const QUALITY_BADGE_TEXT = {
  '128k': '标准 128K',
  '320k': '较高 320K',
  flac: '无损 FLAC',
  flac24bit: '无损 24-bit',
  hires: 'Hi-Res',
  atmos: '杜比全景声',
  master: '超清母带',
};

const MODE_PATHS = {
  order: 'M4 6.25h10.5M4 12h10.5M4 17.75h6.5M17.5 7.75v8.5l5-4.25z',
  loop: 'M17 2.5l3.5 3.5L17 9.5M3.5 11v-1a4 4 0 0 1 4-4h13M7 21.5 3.5 18 7 14.5M20.5 13v1a4 4 0 0 1-4 4h-13',
  single: 'M17 2.5l3.5 3.5L17 9.5M3.5 11v-1a4 4 0 0 1 4-4h13M7 21.5 3.5 18 7 14.5M20.5 13v1a4 4 0 0 1-4 4h-13M11.25 15.25v-5l-1.75 1.1',
  shuffle: 'M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.8-1.1 2-1.7 3.3-1.7H22M18 2l4 4-4 4M2 6h1.9c1.5 0 2.9.9 3.6 2.2M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8M18 14l4 4-4 4',
};

const MODE_LABELS = {
  order: '顺序播放',
  loop: '列表循环',
  single: '单曲循环',
  shuffle: '随机播放',
};

const STAR_OFF_D = 'M5.588,21.649C6.109,22.045 6.744,21.924 7.440,21.414L12.006,18.061L16.561,21.414C17.267,21.924 17.901,22.045 18.423,21.649C18.933,21.264 19.034,20.620 18.761,19.818L16.953,14.462L21.558,11.168C22.254,10.669 22.560,10.093 22.354,9.479C22.143,8.866 21.570,8.576 20.713,8.586L15.077,8.624L13.361,3.236C13.093,2.414 12.646,1.955 12.006,1.955C11.360,1.955 10.913,2.414 10.649,3.236L8.935,8.624L3.292,8.586C2.442,8.576 1.863,8.866 1.657,9.474C1.440,10.093 1.753,10.669 2.453,11.168L7.052,14.462L5.246,19.818C4.972,20.620 5.078,21.264 5.588,21.649ZM7.682,18.779C7.668,18.761 7.665,18.752 7.677,18.703L9.250,14.410C9.463,13.817 9.437,13.548 8.866,13.172L5.070,10.624C5.037,10.604 5.024,10.585 5.030,10.566C5.036,10.542 5.056,10.537 5.100,10.537L9.666,10.698C10.296,10.714 10.551,10.568 10.715,9.952L11.962,5.559C11.974,5.515 11.987,5.499 12.006,5.499C12.025,5.499 12.037,5.515 12.050,5.559L13.291,9.952C13.461,10.568 13.710,10.714 14.346,10.698L18.917,10.537C18.960,10.537 18.979,10.542 18.986,10.566C18.992,10.585 18.978,10.598 18.947,10.624L15.145,13.178C14.580,13.554 14.548,13.817 14.756,14.410L16.328,18.703C16.346,18.752 16.343,18.761 16.329,18.779C16.310,18.796 16.292,18.784 16.260,18.764L12.668,15.932C12.157,15.540 11.850,15.540 11.344,15.932L7.746,18.764C7.714,18.784 7.695,18.796 7.682,18.779Z';
const STAR_ON_D = 'M5.588,21.649C6.109,22.045 6.744,21.924 7.440,21.414L12.006,18.061L16.561,21.414C17.267,21.924 17.901,22.045 18.423,21.649C18.933,21.264 19.034,20.620 18.761,19.818L16.953,14.462L21.558,11.168C22.254,10.669 22.560,10.093 22.354,9.479C22.143,8.866 21.570,8.586 20.713,8.586L15.077,8.586L13.361,3.236C13.093,2.414 12.646,1.955 12.006,1.955C11.360,1.955 10.913,2.414 10.649,3.236L8.935,8.586L3.292,8.586C2.442,8.586 1.863,8.866 1.657,9.474C1.440,10.093 1.753,10.669 2.453,11.168L7.052,14.462L5.246,19.818C4.972,20.620 5.078,21.264 5.588,21.649Z';

const state = {
  source: 'wy',
  route: { name: 'home', param: '' },
  queue: [],
  currentIndex: -1,
  playing: false,
  mode: 'order',
  quality: localStorage.getItem(QUALITY_KEY) || '320k',
  sheetOpen: false,
  sheetPane: 'lyrics',
  showRemaining: true,
  seeking: false,
  moreMenuOpen: false,
  favorites: new Set(),
  favSongs: [],
  recent: [],
  searchQuery: '',
  searchSongs: [],
  homeData: null,
  toplistsAll: null,
  cache: new Map(),
  room: {
    code: '',
    rev: 0,
    members: [],
    messages: [],
    playback: null,
    needsAutoplayUnlock: false,
    uid: '',
    name: '',
  },
};

const audio = $('#audio');
const els = {
  mainScroll: $('#mainScroll'),
  view: $('#view'),
  form: $('#searchForm'),
  input: $('#searchInput'),
  tabs: $('#sourceTabs'),
  btnTheme: $('#btnTheme'),
  themeColorMeta: $('#themeColorMeta'),
  btnBackHist: $('#btnBackHist'),
  btnFwdHist: $('#btnFwdHist'),
  favCount: $('#favCount'),
  recentCount: $('#recentCount'),
  queueCount: $('#queueCount'),
  roomNavBadge: $('#roomNavBadge'),
  roomStatusPill: $('#roomStatusPill'),
  roomPillText: $('#roomPillText'),
  sidebarNow: $('#sidebarNow'),
  sidebarNowCover: $('#sidebarNowCover'),
  sidebarNowTitle: $('#sidebarNowTitle'),

  miniCover: $('#miniCover'),
  miniTitle: $('#miniTitle'),
  miniArtist: $('#miniArtist'),
  btnOpenDetail: $('#btnOpenDetail'),
  btnFav: $('#btnFav'),
  btnPlay: $('#btnPlay'),
  btnPrev: $('#btnPrev'),
  btnNext: $('#btnNext'),
  btnMode: $('#btnMode'),
  btnLyrics: $('#btnLyrics'),
  btnQueue: $('#btnQueue'),
  btnMute: $('#btnMute'),
  seekBar: $('#seekBar'),
  volBar: $('#volBar'),
  curTime: $('#curTime'),
  durTime: $('#durTime'),
  qualitySelect: $('#qualitySelect'),
  toast: $('#toast'),

  npSheet: $('#npSheet'),
  npPlatterDisc: $('#npPlatterDisc'),
  npSheetCover: $('#npSheetCover'),
  npSheetTitle: $('#npSheetTitle'),
  npSheetArtist: $('#npSheetArtist'),
  npSheetSource: $('#npSheetSource'),
  npBtnFav: $('#npBtnFav'),
  npBtnMore: $('#npBtnMore'),
  npMoreWrap: $('#npMoreWrap'),
  npMoreMenu: $('#npMoreMenu'),
  npMenuQuality: $('#npMenuQuality'),
  npMenuQualityVal: $('#npMenuQualityVal'),
  npMenuTrans: $('#npMenuTrans'),
  npMenuTransVal: $('#npMenuTransVal'),
  npMiniCover: $('#npMiniCover'),
  npMiniTitle: $('#npMiniTitle'),
  npMiniArtist: $('#npMiniArtist'),
  npBtnBackCover: $('#npBtnBackCover'),
  npQualityBadge: $('#npQualityBadge'),
  npQualityText: $('#npQualityText'),
  npTimeline: $('#npTimeline'),
  npScrubFill: $('#npScrubFill'),
  npSeekBar: $('#npSeekBar'),
  npCurTime: $('#npCurTime'),
  npDurTime: $('#npDurTime'),
  npBtnPlay: $('#npBtnPlay'),
  npBtnPrev: $('#npBtnPrev'),
  npBtnNext: $('#npBtnNext'),
  npVolumeRow: $('#npVolumeRow'),
  npVolSliderFill: $('#npVolSliderFill'),
  npVolBar: $('#npVolBar'),
  npVolMin: $('#npVolMin'),
  npVolMax: $('#npVolMax'),
  npBtnTrans: $('#npBtnTrans'),
  npBtnLyricsPane: $('#npBtnLyricsPane'),
  npLyricsPane: $('#npLyricsPane'),
  npQueuePane: $('#npQueuePane'),
  npQueueList: $('#npQueueList'),
  npQueueSub: $('#npQueueSub'),
  npQueueClear: $('#npQueueClear'),
  lyricsBox: $('#lyricsBox'),
  lyricsInner: $('#lyricsInner'),
  btnCloseDetail: $('#btnCloseDetail'),
  btnGrabberClose: $('#btnGrabberClose'),
  btnSheetQueue: $('#btnSheetQueue'),
  npLyricsHint: $('#npLyricsHint'),
};

let toastTimer = null;
let lyricsEngine = null;
let lyricRequestId = 0;
let vinylColorRequestId = 0;
let activeCoverPalette = null;
let qualityFallbackActive = false;
let playbackBusy = false;
let searchRequestId = 0;
let playbackRequestId = 0;
let cancelActivePlayback = null;
let renderSeq = 0;
let roomPollTimer = null;
let roomApplyingRemote = false;
let roomSyncTimer = null;

/* =========================================================
   UTILITIES & STORAGE
   ========================================================= */
function haptic(ms = 8) {
  try { navigator.vibrate?.(ms); } catch {}
}

function toast(msg, ms = 2400) {
  if (!els.toast) return;
  els.toast.textContent = msg;
  els.toast.hidden = false;
  els.toast.style.animation = 'none';
  void els.toast.offsetWidth;
  els.toast.style.animation = '';
  clearTimeout(toastTimer);
  if (ms > 0) toastTimer = setTimeout(() => { els.toast.hidden = true; }, ms);
}

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const s = Math.floor(sec % 60);
  const m = Math.floor(sec / 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatCount(n) {
  const num = Number(n) || 0;
  if (num >= 1e8) return (num / 1e8).toFixed(1).replace(/\.0$/, '') + '亿';
  if (num >= 1e4) return Math.round(num / 1e4) + '万';
  return num ? String(num) : '';
}

function greetingText() {
  const h = new Date().getHours();
  if (h < 6) return '夜深了，听首歌吧';
  if (h < 11) return '早上好';
  if (h < 14) return '中午好';
  if (h < 18) return '下午好';
  return '晚上好';
}

function songKey(song) {
  return `${song.source}:${song.hash || song.songmid || song.id}`;
}

function hdCoverUrl(url, size = 800) {
  if (!url || url.startsWith('data:') || url.startsWith('blob:')) return url || PLACEHOLDER_COVER;
  let u = String(url).trim().replace(/^http:\/\//i, 'https://');
  if (/music\.126\.net/i.test(u)) {
    u = u.replace(/([?&])param=\d+y\d+/i, `$1param=${size}y${size}`);
    if (!/[?&]param=/i.test(u)) u += (u.includes('?') ? '&' : '?') + `param=${size}y${size}`;
    return u;
  }
  if (/y\.gtimg\.cn/i.test(u)) {
    const qSize = size >= 600 ? 800 : 500;
    return u.replace(/T002R\d+x\d+M000/i, `T002R${qSize}x${qSize}M000`);
  }
  if (/kuwo\.cn\/star\/albumcover\//i.test(u)) {
    return u.replace(/\/albumcover\/(120|240|300)\//i, '/albumcover/500/');
  }
  if (/kugou\.com/i.test(u)) {
    return u.replace(/\{size\}/gi, '400').replace(/\/(150|240)\//, '/400/');
  }
  return u;
}

function setImgWithFallback(imgEl, primaryUrl, fallbackUrl) {
  if (!imgEl) return;
  const p = primaryUrl || PLACEHOLDER_COVER;
  const f = fallbackUrl && fallbackUrl !== p ? fallbackUrl : PLACEHOLDER_COVER;
  imgEl.onerror = function () {
    if (this.src !== f && f !== PLACEHOLDER_COVER) {
      this.onerror = function () { this.onerror = null; this.src = PLACEHOLDER_COVER; };
      this.src = f;
    } else {
      this.onerror = null;
      this.src = PLACEHOLDER_COVER;
    }
  };
  imgEl.src = p;
}

function playIdOf(song) {
  return song.hash || song.songmid || song.id;
}

function cleanText(str) {
  return String(str ?? '')
    .replace(/\u0000/g, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function esc(str) {
  return cleanText(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function setRangeProgress(el, ratio) {
  if (!el) return;
  const p = clamp(ratio * 100, 0, 100);
  el.style.setProperty('--progress', `${p}%`);
}

function saveQueue() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ queue: state.queue, currentIndex: state.currentIndex }));
  } catch {}
  updateNavCounts();
}

function loadQueue() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (Array.isArray(data.queue)) {
      state.queue = data.queue.filter((s) => SUPPORTED_SOURCES.has(s?.source));
    }
    if (typeof data.currentIndex === 'number' && state.queue.length) {
      state.currentIndex = clamp(data.currentIndex, 0, state.queue.length - 1);
    } else {
      state.currentIndex = -1;
    }
  } catch {}
}

function saveFavorites() {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify([...state.favorites]));
    localStorage.setItem(FAV_SONGS_KEY, JSON.stringify(state.favSongs.slice(0, 300)));
  } catch {}
  updateNavCounts();
}

function loadFavorites() {
  try {
    const keys = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]');
    if (Array.isArray(keys)) state.favorites = new Set(keys.filter((k) => typeof k === 'string'));
  } catch {}
  try {
    const list = JSON.parse(localStorage.getItem(FAV_SONGS_KEY) || '[]');
    if (Array.isArray(list)) {
      state.favSongs = list.filter((s) => s && SUPPORTED_SOURCES.has(s.source));
      for (const s of state.favSongs) state.favorites.add(songKey(s));
    }
  } catch {}
  // Hydrate any legacy favorite keys found in queue
  for (const s of state.queue) {
    const k = songKey(s);
    if (state.favorites.has(k) && !state.favSongs.some((x) => songKey(x) === k)) {
      state.favSongs.unshift({ ...s });
    }
  }
}

function isFavorited(song) {
  return Boolean(song && state.favorites.has(songKey(song)));
}

function toggleFavoriteSong(song) {
  if (!song) {
    toast('当前没有正在播放的歌曲');
    return false;
  }
  const key = songKey(song);
  const willFav = !state.favorites.has(key);
  if (willFav) {
    state.favorites.add(key);
    state.favSongs = [{ ...song }, ...state.favSongs.filter((s) => songKey(s) !== key)];
  } else {
    state.favorites.delete(key);
    state.favSongs = state.favSongs.filter((s) => songKey(s) !== key);
  }
  saveFavorites();
  haptic(willFav ? 12 : 6);
  syncFavoriteUI(state.queue[state.currentIndex]);
  // Update any visible row star buttons
  $$(`.row-btn[data-fav-key="${CSS.escape(key)}"]`).forEach((btn) => {
    btn.classList.toggle('is-faved', willFav);
    btn.setAttribute('aria-pressed', willFav ? 'true' : 'false');
  });
  if (state.route.name === 'favorites') renderCurrentRoute();
  toast(willFav ? `已收藏「${song.title}」` : '已取消收藏', 1600);
  return willFav;
}

function syncFavoriteUI(song) {
  const faved = isFavorited(song);
  for (const btn of [els.btnFav, els.npBtnFav]) {
    if (!btn) continue;
    btn.disabled = !song;
    btn.classList.toggle('is-faved', faved);
    btn.setAttribute('aria-pressed', faved ? 'true' : 'false');
    btn.title = faved ? '取消收藏' : '收藏歌曲';
    btn.setAttribute('aria-label', faved ? '取消收藏' : '收藏歌曲');
  }
}

function loadRecent() {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    if (Array.isArray(raw)) state.recent = raw.filter((s) => s && SUPPORTED_SOURCES.has(s.source));
  } catch {}
}

function pushRecent(song) {
  if (!song) return;
  const key = songKey(song);
  state.recent = [{ ...song, playedAt: Date.now() }, ...state.recent.filter((s) => songKey(s) !== key)].slice(0, 100);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(state.recent));
  } catch {}
  updateNavCounts();
}

function updateNavCounts() {
  if (els.favCount) els.favCount.textContent = state.favSongs.length ? String(state.favSongs.length) : '';
  if (els.recentCount) els.recentCount.textContent = state.recent.length ? String(state.recent.length) : '';
  if (els.queueCount) els.queueCount.textContent = state.queue.length ? String(state.queue.length) : '';
}

/* =========================================================
   API CALLS
   ========================================================= */
async function fetchJson(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    const data = await res.json().catch(() => null);
    if (!data) throw new Error('接口返回异常');
    if (!res.ok || data.code !== 0) throw new Error(data.message || `HTTP ${res.status}`);
    return data;
  } catch (err) {
    if (err?.name === 'AbortError') throw new Error('请求超时，请稍后重试');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function apiDiscover(type, id = '') {
  const cacheKey = `${type}:${id}`;
  if (state.cache.has(cacheKey)) return state.cache.get(cacheKey);
  const qs = new URLSearchParams({ type });
  if (id) qs.set('id', id);
  const data = await fetchJson(`/api/discover?${qs}`, 14000);
  state.cache.set(cacheKey, data);
  return data;
}

async function apiSearch(keyword, source) {
  return fetchJson(`/api/search?q=${encodeURIComponent(keyword)}&source=${encodeURIComponent(source)}&limit=30`, 15000);
}

function buildDesktopMusicInfo(song) {
  const id = playIdOf(song);
  const info = {
    name: song.title || '',
    singer: song.artist || '',
    album: song.album || '',
    musicId: id,
    songmid: song.songmid || id,
    img: song.artwork || '',
    interval: song.duration || 0,
  };
  if (song.hash) info.hash = song.hash;
  if (Array.isArray(song.types) && song.types.length) info.types = song.types;
  return info;
}

async function apiUrl(song, quality) {
  const q = quality || state.quality;
  const body = {
    requestKey: 'request__' + Math.random().toString().slice(2),
    data: {
      source: song.source,
      action: 'musicUrl',
      info: { type: q, musicInfo: buildDesktopMusicInfo(song) },
    },
  };
  const res = await fetch('/api/url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  const data = await res.json();
  const result = data?.result?.data;
  if (!res.ok || data.code !== 0 || !result?.url) {
    throw new Error(data.message || '无法获取播放地址');
  }
  return {
    url: result.url,
    quality: result.type || q,
    provider: 'ikun v6',
    source: data.result.source || song.source,
  };
}

async function apiLyric(song) {
  const params = new URLSearchParams({
    source: song.source,
    id: playIdOf(song),
    title: song.title || '',
    artist: song.artist || '',
    duration: String(song.duration || 0),
  });
  try {
    const res = await fetch(`/api/lyric?${params}`, { cache: 'no-store' });
    const data = await res.json();
    return data && data.code === 0 ? data : { lyric: '' };
  } catch {
    return { lyric: '' };
  }
}

/* =========================================================
   PLAYBACK ENGINE
   ========================================================= */
function playbackQualityLadder(source, requested) {
  const list = PLATFORM_QUALITY[source] || ['128k', '320k', 'flac'];
  const index = list.indexOf(requested);
  if (index >= 0) return list.slice(0, index + 1).reverse();
  return [requested, ...list.slice().reverse().filter((q) => q !== requested)];
}

function playResolvedUrl(url, timeoutMs = 15000) {
  const playbackUrl = location.protocol === 'https:' && url.startsWith('http:')
    ? 'https:' + url.slice(5)
    : url;
  return new Promise((resolve, reject) => {
    let settled = false;
    const cancel = () => finish(new DOMException('Playback superseded', 'AbortError'));
    const finish = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('error', onError);
      if (cancelActivePlayback === cancel) cancelActivePlayback = null;
      if (err) reject(err);
      else resolve();
    };
    const onPlaying = () => finish();
    const onError = () => finish(new Error('音频链接加载失败'));
    const timer = setTimeout(() => finish(new Error('音频加载超时')), timeoutMs);

    audio.addEventListener('playing', onPlaying, { once: true });
    audio.addEventListener('error', onError, { once: true });
    cancelActivePlayback = cancel;
    audio.src = playbackUrl;
    audio.load();
    audio.play().catch(finish);
  });
}

function setPlaybackBusy(on) {
  playbackBusy = on;
  els.btnPlay?.classList.toggle('is-loading', on);
  els.npBtnPlay?.classList.toggle('is-loading', on);
  if (els.btnPlay) els.btnPlay.disabled = on;
  if (els.npBtnPlay) els.npBtnPlay.disabled = on;
}

function cancelPendingPlayback() {
  playbackRequestId += 1;
  qualityFallbackActive = false;
  if (cancelActivePlayback) cancelActivePlayback();
  cancelActivePlayback = null;
}

function syncQualityBadge(quality) {
  const q = quality || state.quality || '320k';
  if (els.npQualityText) els.npQualityText.textContent = QUALITY_BADGE_TEXT[q] || QUALITY_LABELS[q] || q;
  if (els.npMenuQualityVal) els.npMenuQualityVal.textContent = QUALITY_LABELS[q] || q;
}

function hashTintIndex(str) {
  let h = 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % VINYL_TINTS.length;
}

function applyPaletteVars(targetEl, palette, theme) {
  const c = pickThemeColors(palette, theme);
  if (!c || !targetEl) return;
  for (const node of [targetEl, ...targetEl.querySelectorAll('.sleeve-unit, .sleeve-stage, .vinyl-disc')]) {
    node.style.setProperty('--disc-tint', c.tint);
    node.style.setProperty('--disc-deep', c.deep);
  }
}

function syncActiveCoverPaletteToTheme() {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  const c = pickThemeColors(activeCoverPalette, theme);
  if (c) {
    document.documentElement.style.setProperty('--active-tint', c.tint);
    document.documentElement.style.setProperty('--active-deep', c.deep);
    if (els.npPlatterDisc) {
      els.npPlatterDisc.style.setProperty('--disc-tint', c.tint);
      els.npPlatterDisc.style.setProperty('--disc-deep', c.deep);
    }
    const brandDisc = $('.brand-disc');
    if (brandDisc) {
      brandDisc.style.setProperty('--disc-tint', c.tint);
      brandDisc.style.setProperty('--disc-deep', c.deep);
    }
  }
  $$('[data-cover-tint]').forEach((el) => {
    const pal = el._vinylPalette;
    if (pal) applyPaletteVars(el, pal, theme);
  });
}

function tintElementFromCover(el, coverUrl) {
  if (!el || !coverUrl) return;
  el.dataset.coverTint = '1';
  extractVinylPalette(coverUrl).then((pal) => {
    if (!pal || !el.isConnected) return;
    el._vinylPalette = pal;
    const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    applyPaletteVars(el, pal, theme);
  });
}

function applyActivePressingTint(song) {
  const idx = song ? hashTintIndex(songKey(song)) : 0;
  const spec = VINYL_TINTS[idx];
  activeCoverPalette = null;
  document.documentElement.style.setProperty('--active-tint', spec.tint);
  document.documentElement.style.setProperty('--active-deep', spec.deep);
  if (els.npPlatterDisc) {
    els.npPlatterDisc.className = `vinyl-disc np-platter-disc ${spec.cls}`;
    els.npPlatterDisc.style.removeProperty('--disc-tint');
    els.npPlatterDisc.style.removeProperty('--disc-deep');
  }
  const reqId = ++vinylColorRequestId;
  if (song?.artwork) {
    extractVinylPalette(song.artwork).then((pal) => {
      if (reqId !== vinylColorRequestId || !pal) return;
      activeCoverPalette = pal;
      syncActiveCoverPaletteToTheme();
    });
  }
}

function applyTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem(THEME_KEY, next); } catch {}
  if (els.themeColorMeta) {
    els.themeColorMeta.setAttribute('content', next === 'dark' ? '#1C140E' : '#F1E8D8');
  }
  if (els.btnTheme) {
    const moon = els.btnTheme.querySelector('.theme-moon');
    const sun = els.btnTheme.querySelector('.theme-sun');
    if (moon && sun) {
      moon.hidden = next === 'dark';
      sun.hidden = next !== 'dark';
    }
    els.btnTheme.title = next === 'dark' ? '切换浅色纸面模式' : '切换深色暗房模式';
  }
  syncActiveCoverPaletteToTheme();
}

function updateNowPlaying(song) {
  applyActivePressingTint(song);
  if (!song) {
    els.miniCover.src = PLACEHOLDER_COVER;
    els.miniTitle.textContent = '未在播放';
    els.miniArtist.textContent = '选一首歌开始聆听';
    if (els.sidebarNow) els.sidebarNow.hidden = true;
    if (els.npSheetCover) els.npSheetCover.src = PLACEHOLDER_COVER;
    if (els.npMiniCover) els.npMiniCover.src = PLACEHOLDER_COVER;
    if (els.npSheetTitle) els.npSheetTitle.textContent = '未在播放';
    if (els.npSheetArtist) els.npSheetArtist.textContent = '选一首歌开始聆听';
    if (els.npMiniTitle) els.npMiniTitle.textContent = '未在播放';
    if (els.npMiniArtist) els.npMiniArtist.textContent = '—';
    if (els.npSheetSource) els.npSheetSource.textContent = '—';
    syncFavoriteUI(null);
    document.title = 'linjioujiou Web Music Player';
    return;
  }

  const coverSmall = hdCoverUrl(song.artwork, 300);
  const coverHd = hdCoverUrl(song.artwork, 800);
  const sourceLabel = song.sourceLabel || SOURCE_LABELS[song.source] || song.source;
  setImgWithFallback(els.miniCover, coverSmall, song.artwork);
  els.miniTitle.textContent = song.title;
  els.miniArtist.textContent = song.artist;
  if (els.sidebarNow) {
    els.sidebarNow.hidden = false;
    setImgWithFallback(els.sidebarNowCover, coverSmall, song.artwork);
    els.sidebarNowTitle.textContent = song.title;
  }
  setImgWithFallback(els.npSheetCover, coverHd, song.artwork);
  setImgWithFallback(els.npMiniCover, coverSmall, song.artwork);
  if (els.npSheetTitle) els.npSheetTitle.textContent = song.title;
  if (els.npSheetArtist) els.npSheetArtist.textContent = song.artist || song.album || '未知歌手';
  if (els.npMiniTitle) els.npMiniTitle.textContent = song.title;
  if (els.npMiniArtist) els.npMiniArtist.textContent = song.artist;
  if (els.npSheetSource) els.npSheetSource.textContent = sourceLabel;
  syncFavoriteUI(song);
  syncQualityBadge(state.quality);
  document.title = `${song.title} - ${song.artist} · linjioujiou Web Music Player`;
  highlightActiveTrackRows();
}

function highlightActiveTrackRows() {
  const cur = state.queue[state.currentIndex];
  const activeKey = cur ? songKey(cur) : '';
  $$('.track-row').forEach((row) => {
    row.classList.toggle('active', Boolean(activeKey && row.dataset.songKey === activeKey));
  });
}

function renderSheetQueue() {
  if (els.npQueueSub) els.npQueueSub.textContent = `${state.queue.length} 首歌曲`;
  if (els.npQueueClear) els.npQueueClear.disabled = state.queue.length === 0;
  if (!els.npQueueList) return;
  els.npQueueList.innerHTML = '';
  if (!state.queue.length) {
    els.npQueueList.innerHTML = '<p class="am-lrc-empty" style="text-align:center">待播清单为空</p>';
    return;
  }
  const frag = document.createDocumentFragment();
  state.queue.forEach((song, i) => {
    const row = document.createElement('div');
    row.className = 'np-q-item' + (i === state.currentIndex ? ' is-active' : '');
    const cov = song.artwork || PLACEHOLDER_COVER;
    row.innerHTML =
      `<img class="np-q-cover" src="${esc(cov)}" alt="" loading="lazy" />` +
      `<div class="np-q-meta"><div class="np-q-title">${esc(song.title)}</div>` +
      `<div class="np-q-sub">${esc(song.artist)} · ${esc(song.sourceLabel || song.source)}</div></div>` +
      `<button type="button" class="np-q-rm" data-act="rm" aria-label="移除">移除</button>`;
    row.querySelector('img').onerror = function () { this.src = PLACEHOLDER_COVER; };
    row.addEventListener('click', (e) => {
      if (e.target.closest('[data-act="rm"]')) {
        e.stopPropagation();
        removeFromQueue(i);
        return;
      }
      state.currentIndex = i;
      saveQueue();
      playCurrent();
    });
    frag.appendChild(row);
  });
  els.npQueueList.appendChild(frag);
}

async function playCurrent(options = {}) {
  const song = state.queue[state.currentIndex];
  if (!song) return;
  cancelPendingPlayback();
  const requestId = playbackRequestId;
  const resumeAt = Number(options.resumeAt) || 0;
  const previousPlayback = options.preserveCurrentAudio && audio.src
    ? { src: audio.currentSrc || audio.src, time: resumeAt, wasPlaying: !audio.paused }
    : null;
  if (!options.preserveCurrentAudio) audio.pause();
  updateNowPlaying(song);
  renderSheetQueue();
  if (state.route.name === 'queue') renderCurrentRoute();

  const currentLyricReq = ++lyricRequestId;
  if (!options.preserveCurrentAudio) {
    lyricsEngine?.render(null);
    apiLyric(song).then((payload) => {
      if (currentLyricReq !== lyricRequestId) return;
      lyricsEngine?.render(payload);
    });
  }

  const selectedQuality = els.qualitySelect?.value || state.quality || '320k';
  state.quality = selectedQuality;
  localStorage.setItem(QUALITY_KEY, selectedQuality);
  const qualityCandidates = playbackQualityLadder(song.source, selectedQuality);
  const attemptedUrls = new Set();
  let lastError = null;

  qualityFallbackActive = true;
  setPlaybackBusy(true);
  try {
    for (let i = 0; i < qualityCandidates.length; i++) {
      if (requestId !== playbackRequestId) return;
      const quality = qualityCandidates[i];
      toast(`正在解析：${song.title} · ${QUALITY_LABELS[quality] || quality}`, 0);
      let candidateLoaded = false;
      try {
        const data = await apiUrl(song, quality);
        if (requestId !== playbackRequestId) return;
        const actualQuality = data.quality || quality;
        const actualIdx = qualityCandidates.indexOf(actualQuality);
        if (actualIdx > i) i = actualIdx;
        if (!data.url || attemptedUrls.has(data.url)) continue;
        attemptedUrls.add(data.url);
        candidateLoaded = true;
        await playResolvedUrl(data.url);
        if (requestId !== playbackRequestId) return;
        if (resumeAt > 0 && Number.isFinite(audio.duration)) {
          audio.currentTime = Math.min(resumeAt, Math.max(0, audio.duration - 1));
        }
        if (options.autoPlay === false) {
          audio.pause();
        }
        state.playing = !audio.paused;
        pushRecent(song);
        syncQualityBadge(actualQuality);
        updatePlayUI();
        if (!options.fromRoom && !roomApplyingRemote && state.room.code) {
          pushRoomPlayback(`${state.room.name} 切换到了《${song.title}》`);
        }
        const downgraded = actualQuality !== selectedQuality;
        if (!options.fromRoom) {
          toast(
            downgraded
              ? `已自动降级至 ${QUALITY_LABELS[actualQuality] || actualQuality}`
              : `正在播放 · ${QUALITY_LABELS[actualQuality] || actualQuality}`,
            2200
          );
        }
        return;
      } catch (err) {
        if (err?.name === 'AbortError' || requestId !== playbackRequestId) return;
        if (err?.name === 'NotAllowedError' && options.fromRoom) {
          state.room.needsAutoplayUnlock = true;
          updatePlayUI();
          if (state.route.name === 'room') refreshRoomUIOnly();
          toast('浏览器限制了自动播放，请点击“同步播放”', 3600);
          return;
        }
        lastError = err;
        if (candidateLoaded || !previousPlayback) {
          audio.pause();
          audio.removeAttribute('src');
          audio.load();
        }
      }
    }

    if (previousPlayback) {
      audio.src = previousPlayback.src;
      audio.load();
      audio.addEventListener('loadedmetadata', () => {
        if (Number.isFinite(audio.duration)) {
          audio.currentTime = Math.min(previousPlayback.time, Math.max(0, audio.duration - 1));
        }
      }, { once: true });
      if (previousPlayback.wasPlaying) await audio.play().catch(() => {});
      updatePlayUI();
      toast('该音质不可用，已保持当前音质');
      return;
    }

    state.playing = false;
    updatePlayUI();
    toast('播放失败：' + (lastError?.message || '所有音质均不可用'));
  } finally {
    if (requestId === playbackRequestId) {
      qualityFallbackActive = false;
      setPlaybackBusy(false);
      updatePlayUI();
    }
  }
}

function addToQueue(song, playNow = false) {
  const exists = state.queue.findIndex((s) => songKey(s) === songKey(song));
  if (exists >= 0) {
    if (playNow) {
      state.currentIndex = exists;
      saveQueue();
      playCurrent();
    } else {
      toast('已在播放队列中');
    }
    renderSheetQueue();
    return;
  }
  state.queue.push({ ...song });
  if (playNow || state.currentIndex < 0) {
    state.currentIndex = state.queue.length - 1;
    saveQueue();
    renderSheetQueue();
    if (playNow || state.queue.length === 1) playCurrent();
  } else {
    saveQueue();
    renderSheetQueue();
    toast('已加入播放队列');
    if (state.room.code && !roomApplyingRemote) {
      pushRoomPlayback(`${state.room.name} 点歌加入了《${song.title}》`);
    }
  }
}

function playList(songs, startIndex = 0) {
  if (!Array.isArray(songs) || !songs.length) return;
  state.queue = songs.map((s) => ({ ...s }));
  state.currentIndex = clamp(startIndex, 0, state.queue.length - 1);
  saveQueue();
  renderSheetQueue();
  playCurrent();
}

function removeFromQueue(index) {
  if (index < 0 || index >= state.queue.length) return;
  const removed = state.queue[index];
  state.queue.splice(index, 1);
  if (!state.queue.length) {
    cancelPendingPlayback();
    setPlaybackBusy(false);
    state.currentIndex = -1;
    audio.pause();
    audio.removeAttribute('src');
    state.playing = false;
    updatePlayUI();
    updateNowPlaying(null);
  } else if (index < state.currentIndex) {
    state.currentIndex -= 1;
  } else if (index === state.currentIndex) {
    if (state.currentIndex >= state.queue.length) state.currentIndex = state.queue.length - 1;
    playCurrent();
  }
  saveQueue();
  renderSheetQueue();
  if (state.route.name === 'queue') renderCurrentRoute();
  if (state.room.code && !roomApplyingRemote) {
    pushRoomPlayback(removed ? `${state.room.name} 移除了《${removed.title}》` : '');
  }
}

function clearAllQueue() {
  cancelPendingPlayback();
  setPlaybackBusy(false);
  state.queue = [];
  state.currentIndex = -1;
  audio.pause();
  audio.removeAttribute('src');
  state.playing = false;
  updatePlayUI();
  updateNowPlaying(null);
  lyricsEngine?.render(null);
  saveQueue();
  renderSheetQueue();
  if (state.route.name === 'queue') renderCurrentRoute();
  if (state.room.code && !roomApplyingRemote) {
    pushRoomPlayback(`${state.room.name} 清空了房间队列`);
  }
  toast('已清空播放队列');
}

function updatePlayUI() {
  const playing = !!(audio && !audio.paused && audio.src && !audio.ended);
  state.playing = playing;
  document.body.classList.toggle('is-playing', playing);
  els.npSheet?.classList.toggle('is-playing', playing);

  for (const btn of [els.btnPlay, els.npBtnPlay]) {
    if (!btn) continue;
    btn.classList.toggle('is-playing', playing);
    btn.dataset.playing = playing ? 'true' : 'false';
    btn.setAttribute('aria-label', playing ? '暂停' : '播放');
    btn.title = playing ? '暂停' : '播放';
  }

  const hasQueue = state.queue.length > 0;
  const hasCurrent = Boolean(state.queue[state.currentIndex]);
  if (els.btnPlay) els.btnPlay.disabled = playbackBusy || !hasCurrent;
  if (els.npBtnPlay) els.npBtnPlay.disabled = playbackBusy || !hasCurrent;
  if (els.btnPrev) els.btnPrev.disabled = !hasQueue;
  if (els.btnNext) els.btnNext.disabled = !hasQueue;
  if (els.btnMode) els.btnMode.disabled = !hasQueue;
  if (els.npBtnPrev) els.npBtnPrev.disabled = !hasQueue;
  if (els.npBtnNext) els.npBtnNext.disabled = !hasQueue;
  if (els.btnOpenDetail) els.btnOpenDetail.disabled = !hasCurrent;
  if (els.seekBar) els.seekBar.disabled = !audio.src;
  const roomToggleBtn = $('#btnRoomPlayToggle');
  if (roomToggleBtn) {
    roomToggleBtn.textContent = playing ? '暂停播放' : '播放 / 同步';
    roomToggleBtn.disabled = playbackBusy || !hasCurrent;
  }
}

async function togglePlay() {
  haptic(8);
  if (!audio.src) {
    if (state.queue.length) {
      if (state.currentIndex < 0) state.currentIndex = 0;
      playCurrent();
    } else {
      toast('请先选择一首歌曲');
    }
    return;
  }
  if (audio.paused) {
    try {
      await audio.play();
      state.room.needsAutoplayUnlock = false;
      updatePlayUI();
      if (state.room.code && !roomApplyingRemote) {
        pushRoomPlayback(`${state.room.name} 继续播放`);
      }
    } catch (err) {
      toast(err.message || '播放失败');
    }
  } else {
    audio.pause();
    updatePlayUI();
    if (state.room.code && !roomApplyingRemote) {
      pushRoomPlayback(`${state.room.name} 暂停了播放`);
    }
  }
}

function nextIndex() {
  const n = state.queue.length;
  if (!n) return -1;
  if (state.mode === 'single') return state.currentIndex;
  if (state.mode === 'shuffle') {
    if (n === 1) return 0;
    let i = state.currentIndex;
    while (i === state.currentIndex) i = Math.floor(Math.random() * n);
    return i;
  }
  if (state.currentIndex + 1 < n) return state.currentIndex + 1;
  return state.mode === 'loop' ? 0 : -1;
}

function prevIndex() {
  const n = state.queue.length;
  if (!n) return -1;
  if (state.mode === 'shuffle') return nextIndex();
  if (state.currentIndex - 1 >= 0) return state.currentIndex - 1;
  return state.mode === 'loop' ? n - 1 : state.currentIndex;
}

function playNext() {
  const i = nextIndex();
  if (i < 0) {
    state.playing = false;
    updatePlayUI();
    return;
  }
  if (state.mode === 'single') {
    audio.currentTime = 0;
    audio.play().catch(() => {});
    return;
  }
  state.currentIndex = i;
  saveQueue();
  playCurrent();
}

function playPrev() {
  if (audio.currentTime > 3) {
    audio.currentTime = 0;
    return;
  }
  const i = prevIndex();
  if (i < 0) return;
  state.currentIndex = i;
  saveQueue();
  playCurrent();
}

function updateModeButton() {
  const path = MODE_PATHS[state.mode] || MODE_PATHS.order;
  const label = MODE_LABELS[state.mode] || MODE_LABELS.order;
  if (!els.btnMode) return;
  const svgPath = els.btnMode.querySelector('svg path');
  if (svgPath) svgPath.setAttribute('d', path);
  els.btnMode.title = label;
  els.btnMode.setAttribute('aria-label', label);
  els.btnMode.classList.toggle('is-active-mode', state.mode !== 'order');
}

function cycleMode() {
  haptic(6);
  const order = ['order', 'loop', 'single', 'shuffle'];
  state.mode = order[(order.indexOf(state.mode) + 1) % order.length];
  updateModeButton();
  toast(MODE_LABELS[state.mode], 1500);
}

function setVolumeUI(percent) {
  const p = clamp(Number(percent) || 0, 0, 100);
  if (els.volBar) {
    els.volBar.value = String(p);
    setRangeProgress(els.volBar, p / 100);
  }
  if (els.npVolBar) els.npVolBar.value = String(p);
  if (els.npVolSliderFill) els.npVolSliderFill.style.setProperty('--vol', `${p}%`);
  const muted = p === 0;
  if (els.btnMute) {
    const on = els.btnMute.querySelector('.vol-on');
    const off = els.btnMute.querySelector('.vol-off');
    if (on && off) { on.hidden = muted; off.hidden = !muted; }
  }
}

function applyVolume(percent, { persist = true } = {}) {
  const p = clamp(Number(percent) || 0, 0, 100);
  audio.volume = p / 100;
  setVolumeUI(p);
  if (persist) localStorage.setItem(VOLUME_KEY, String(p));
}

function toggleMute() {
  if (audio.volume > 0) {
    audio.dataset.prevVol = String(Math.round(audio.volume * 100));
    applyVolume(0, { persist: false });
  } else {
    applyVolume(Number(audio.dataset.prevVol || localStorage.getItem(VOLUME_KEY) || 80) || 80, { persist: true });
  }
}

/* =========================================================
   DETAIL SHEET (#npSheet)
   ========================================================= */
function setMoreMenuOpen(open) {
  state.moreMenuOpen = Boolean(open);
  if (els.npMoreMenu) els.npMoreMenu.hidden = !state.moreMenuOpen;
  if (els.npBtnMore) els.npBtnMore.setAttribute('aria-expanded', state.moreMenuOpen ? 'true' : 'false');
}

function setSheetPane(pane) {
  const next = pane === 'album' || pane === 'queue' ? pane : 'lyrics';
  state.sheetPane = next;
  if (els.npSheet) els.npSheet.dataset.pane = next;
  if (els.npLyricsPane) els.npLyricsPane.hidden = next === 'queue';
  if (els.npQueuePane) els.npQueuePane.hidden = next !== 'queue';
  if (els.npBtnLyricsPane) {
    els.npBtnLyricsPane.classList.toggle('is-on', next === 'lyrics');
    els.npBtnLyricsPane.setAttribute('aria-pressed', next === 'lyrics' ? 'true' : 'false');
  }
  if (els.btnSheetQueue) {
    els.btnSheetQueue.classList.toggle('is-on', next === 'queue');
    els.btnSheetQueue.setAttribute('aria-pressed', next === 'queue' ? 'true' : 'false');
  }
  if (next === 'lyrics' && state.sheetOpen && lyricsEngine) {
    lyricsEngine.start();
    requestAnimationFrame(() => lyricsEngine.syncNow(audio.currentTime || 0, true));
  } else {
    lyricsEngine?.stop();
  }
}

function openNowPlayingSheet(preferredPane) {
  if (!els.npSheet) return;
  state.sheetOpen = true;
  if (preferredPane) {
    setSheetPane(preferredPane);
  } else if (window.innerWidth <= 860 && !lyricsEngine?.getState().hasLyrics) {
    setSheetPane('album');
  } else {
    setSheetPane(state.sheetPane || (window.innerWidth <= 860 ? 'album' : 'lyrics'));
  }
  els.npSheet.hidden = false;
  els.npSheet.setAttribute('aria-hidden', 'false');
  requestAnimationFrame(() => els.npSheet.classList.add('is-open'));
  if (lyricsEngine && state.sheetPane === 'lyrics') {
    lyricsEngine.start();
    requestAnimationFrame(() => lyricsEngine.syncNow(audio.currentTime || 0, true));
  }
}

function closeNowPlayingSheet() {
  if (!els.npSheet) return;
  setMoreMenuOpen(false);
  state.sheetOpen = false;
  els.npSheet.classList.remove('is-open');
  els.npSheet.setAttribute('aria-hidden', 'true');
  lyricsEngine?.stop();
  window.setTimeout(() => {
    if (!state.sheetOpen) {
      els.npSheet.hidden = true;
    }
  }, 360);
}

function updateDurTimeLabel() {
  const dur = audio.duration;
  const cur = audio.currentTime || 0;
  if (!Number.isFinite(dur) || dur <= 0) {
    els.durTime.textContent = '0:00';
    if (els.npDurTime) els.npDurTime.textContent = '0:00';
    return;
  }
  els.durTime.textContent = formatTime(dur);
  if (els.npDurTime) {
    els.npDurTime.textContent = state.showRemaining
      ? '-' + formatTime(Math.max(0, dur - cur))
      : formatTime(dur);
  }
}

/* =========================================================
   UI COMPONENTS & VIEW RENDERERS
   ========================================================= */
function renderTrackTable(songs, { mode = 'collection', emptyTitle = '暂无歌曲', emptyDesc = '' } = {}) {
  const wrap = document.createElement('div');
  if (!songs || !songs.length) {
    wrap.innerHTML = `<div class="empty-box"><h3>${esc(emptyTitle)}</h3><p>${esc(emptyDesc)}</p></div>`;
    return wrap;
  }

  wrap.className = 'track-table';
  const head = document.createElement('div');
  head.className = 'track-head';
  head.innerHTML = '<span>#</span><span>歌曲</span><span>专辑</span><span style="text-align:right">时长</span><span></span>';
  wrap.appendChild(head);

  const cur = state.queue[state.currentIndex];
  const activeKey = cur ? songKey(cur) : '';

  songs.forEach((song, idx) => {
    const key = songKey(song);
    const faved = isFavorited(song);
    const row = document.createElement('div');
    row.className = 'track-row' + (activeKey === key ? ' active' : '');
    row.dataset.songKey = key;
    const cover = song.artwork || PLACEHOLDER_COVER;
    row.innerHTML =
      `<div class="track-idx">${idx + 1}</div>` +
      `<div class="track-main">` +
        `<img class="track-cover" src="${esc(cover)}" alt="" loading="lazy" />` +
        `<div class="track-info">` +
          `<div class="track-title" title="${esc(song.title)}">${esc(song.title)}</div>` +
          `<div class="track-artist" title="${esc(song.artist)}">${esc(song.artist)}</div>` +
        `</div>` +
      `</div>` +
      `<div class="track-album" title="${esc(song.album || '')}">${esc(song.album || '—')}</div>` +
      `<div class="track-dur">${song.duration ? formatTime(song.duration) : '—'}</div>` +
      `<div class="track-actions">` +
        `<button type="button" class="row-btn${faved ? ' is-faved' : ''}" data-act="fav" data-fav-key="${esc(key)}" title="${faved ? '取消收藏' : '收藏'}" aria-pressed="${faved ? 'true' : 'false'}">` +
          `<svg class="icon-fav-off" viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="${STAR_OFF_D}"/></svg>` +
          `<svg class="icon-fav-on" viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="${STAR_ON_D}"/></svg>` +
        `</button>` +
        (mode === 'queue'
          ? `<button type="button" class="row-btn" data-act="rm" title="从队列移除"><svg class="ico" viewBox="0 0 24 24" width="16" height="16"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`
          : `<button type="button" class="row-btn" data-act="add" title="加入播放队列"><svg class="ico" viewBox="0 0 24 24" width="16" height="16"><path d="M12 5v14M5 12h14"/></svg></button>`) +
      `</div>`;

    row.querySelector('img').onerror = function () { this.src = PLACEHOLDER_COVER; };
    row.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (btn) {
        e.stopPropagation();
        const act = btn.dataset.act;
        if (act === 'fav') toggleFavoriteSong(song);
        else if (act === 'add') addToQueue(song, false);
        else if (act === 'rm') removeFromQueue(idx);
        return;
      }
      if (mode === 'queue') {
        state.currentIndex = idx;
        saveQueue();
        playCurrent();
      } else if (mode === 'collection') {
        playList(songs, idx);
      } else {
        addToQueue(song, true);
      }
    });
    wrap.appendChild(row);
  });

  return wrap;
}

function makePlayFabSvg() {
  return '<svg viewBox="2 0 38 38" width="17" height="17" fill="currentColor"><path d="M7.5776,36C5.619,36 4.1567,34.6943 4,32.5008L4,5.4992C4.1567,3.3057 5.619,2 7.5776,2C8.5438,2 9.2227,2.2873 10.3195,2.8618L35.1536,15.5269C36.9293,16.4409 38,17.3287 38,19C38,20.6713 36.9293,21.5591 35.1536,22.4731L10.3195,35.1382C9.2227,35.7127 8.5438,36 7.5776,36Z"/></svg>';
}

async function quickPlayPlaylist(id, label = '歌单') {
  toast(`正在加载「${label}」...`, 0);
  try {
    const data = await apiDiscover('playlist', id);
    if (data.songs?.length) playList(data.songs, 0);
    else toast('该歌单暂无可播放歌曲');
  } catch (err) {
    toast(err.message || '加载失败');
  }
}

async function renderHome(seq) {
  const v = els.view;
  v.innerHTML =
    `<div class="page-header"><div><p class="eyebrow">CRATE · DISCOVER</p><h1 class="page-title">${greetingText()}</h1></div></div>` +
    `<div class="quick-band" id="homeQuick"></div>` +
    `<div class="skeleton-grid">${Array.from({ length: 6 }, () => '<div class="skel skel-card"></div>').join('')}</div>`;

  renderHomeQuickTiles($('#homeQuick', v));

  let data = state.homeData;
  if (!data) {
    try {
      data = await apiDiscover('home');
      state.homeData = data;
    } catch (err) {
      if (seq !== renderSeq) return;
      const errBox = document.createElement('div');
      errBox.className = 'empty-box';
      errBox.innerHTML = `<h3>首页推荐加载失败</h3><p>${esc(err.message || '请稍后重试，或直接使用顶部搜索')}</p>`;
      v.querySelector('.skeleton-grid')?.replaceWith(errBox);
      return;
    }
  }
  if (seq !== renderSeq) return;

  v.querySelector('.skeleton-grid')?.remove();

  // 1. 排行榜 (Crate rows with translucent peeking vinyl)
  if (data.toplists?.length) {
    const sec = document.createElement('section');
    sec.className = 'sec';
    sec.innerHTML = `<div class="sec-head"><h2>排行榜</h2><a class="sec-more" href="#/charts">查看全部 →</a></div><div class="charts-grid"></div>`;
    const grid = sec.querySelector('.charts-grid');
    data.toplists.forEach((chart, idx) => {
      const tintCls = `tint-${idx % VINYL_TINTS.length}`;
      const row = document.createElement('article');
      row.className = `chart-row ${tintCls}`;
      const tracksHtml = (chart.preview || [])
        .map((t, i) => `<li><b>0${i + 1}</b><span>${esc(t.title)} <em>— ${esc(t.artist)}</em></span></li>`)
        .join('');
      row.innerHTML =
        `<div class="sleeve-unit chart-sleeve ${tintCls}">` +
          `<div class="sleeve-cover"><img src="${esc(chart.cover || PLACEHOLDER_COVER)}" alt="" loading="lazy" /></div>` +
          `<div class="vinyl-disc" aria-hidden="true"><span class="vinyl-label"></span></div>` +
        `</div>` +
        `<div class="chart-body"><div class="chart-head"><strong>${esc(chart.name)}</strong><span>${esc(chart.updateFrequency || 'DAILY')}</span></div>` +
        `<ol class="chart-tracks">${tracksHtml}</ol></div>` +
        `<div class="chart-side">` +
          `<span class="swatch-dot" aria-hidden="true"></span>` +
          `<button type="button" class="mini-spin-btn" data-play-pl="${esc(chart.id)}" aria-label="播放${esc(chart.name)}">${makePlayFabSvg()}</button>` +
        `</div>`;
      row.addEventListener('click', (e) => {
        if (e.target.closest('[data-play-pl]')) {
          e.stopPropagation();
          quickPlayPlaylist(chart.id, chart.name);
          return;
        }
        navigate(`#/playlist/${chart.id}`);
      });
      grid.appendChild(row);
      if (chart.cover) tintElementFromCover(row, chart.cover);
    });
    v.appendChild(sec);
  }

  // 2. 推荐歌单 (2px Sleeves + Peeking Translucent Vinyl)
  if (data.playlists?.length) {
    const sec = document.createElement('section');
    sec.className = 'sec';
    sec.innerHTML = `<div class="sec-head"><h2>推荐歌单</h2></div><div class="sleeve-grid"></div>`;
    const grid = sec.querySelector('.sleeve-grid');
    data.playlists.slice(0, 12).forEach((pl, idx) => {
      const tintCls = `tint-${idx % VINYL_TINTS.length}`;
      const card = document.createElement('article');
      card.className = `sleeve-item ${tintCls}`;
      const cnt = formatCount(pl.playCount);
      card.innerHTML =
        `<div class="sleeve-stage ${tintCls}">` +
          `<div class="sleeve-cover"><img src="${esc(pl.cover || PLACEHOLDER_COVER)}" alt="" loading="lazy" /></div>` +
          `<div class="vinyl-disc" aria-hidden="true"><span class="vinyl-label"></span></div>` +
          `<button type="button" class="sleeve-play-fab" data-play-pl="${esc(pl.id)}" aria-label="播放${esc(pl.name)}">${makePlayFabSvg()}</button>` +
        `</div>` +
        `<div class="sleeve-title" title="${esc(pl.name)}">${esc(pl.name)}</div>` +
        (cnt ? `<div class="sleeve-meta">${esc(cnt)} SPINS</div>` : '');
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-play-pl]')) {
          e.stopPropagation();
          quickPlayPlaylist(pl.id, pl.name);
          return;
        }
        navigate(`#/playlist/${pl.id}`);
      });
      grid.appendChild(card);
      if (pl.cover) tintElementFromCover(card, pl.cover);
    });
    v.appendChild(sec);
  }

  // 3. 热门歌手
  if (data.artists?.length) {
    const sec = document.createElement('section');
    sec.className = 'sec';
    sec.innerHTML = `<div class="sec-head"><h2>热门歌手</h2></div><div class="artist-grid"></div>`;
    const grid = sec.querySelector('.artist-grid');
    data.artists.slice(0, 12).forEach((a) => {
      const card = document.createElement('article');
      card.className = 'artist-item';
      card.innerHTML =
        `<div class="artist-avatar"><img src="${esc(a.avatar || PLACEHOLDER_COVER)}" alt="" loading="lazy" /></div>` +
        `<div class="artist-name">${esc(a.name)}</div>` +
        `<div class="artist-meta">${a.musicSize ? `${a.musicSize} TRACKS` : 'ARTIST'}</div>`;
      card.addEventListener('click', () => navigate(`#/artist/${a.id}`));
      grid.appendChild(card);
    });
    v.appendChild(sec);
  }

  // 4. 最近播放预览
  if (state.recent.length) {
    const sec = document.createElement('section');
    sec.className = 'sec';
    sec.innerHTML = `<div class="sec-head"><h2>最近播放</h2><a class="sec-more" href="#/recent">全部 (${state.recent.length}) →</a></div>`;
    sec.appendChild(renderTrackTable(state.recent.slice(0, 5), { mode: 'collection' }));
    v.appendChild(sec);
  }

  // 5. 我的收藏预览
  if (state.favSongs.length) {
    const sec = document.createElement('section');
    sec.className = 'sec';
    sec.innerHTML = `<div class="sec-head"><h2>我的收藏</h2><a class="sec-more" href="#/favorites">全部 (${state.favSongs.length}) →</a></div>`;
    sec.appendChild(renderTrackTable(state.favSongs.slice(0, 5), { mode: 'collection' }));
    v.appendChild(sec);
  }
}

function renderHomeQuickTiles(container) {
  if (!container) return;
  const cells = [
    { title: '我的收藏', sub: state.favSongs.length ? `${state.favSongs.length} SAVED` : 'FAVORITES', tint: 'tint-0', href: '#/favorites' },
    { title: '最近播放', sub: state.recent.length ? `${state.recent.length} PLAYED` : 'ROTATION', tint: 'tint-1', href: '#/recent' },
    { title: '飙升榜', sub: 'RISING · TOP 100', tint: 'tint-2', href: '#/playlist/19723756' },
    { title: '热歌榜', sub: 'HOT · TOP 200', tint: 'tint-4', href: '#/playlist/3778678' },
  ];
  container.innerHTML = '';
  cells.forEach((c) => {
    const a = document.createElement('a');
    a.className = `quick-cell ${c.tint}`;
    a.href = c.href;
    a.innerHTML = `<span class="quick-dot" aria-hidden="true"></span><div class="quick-meta"><strong>${esc(c.title)}</strong><span>${esc(c.sub)}</span></div>`;
    container.appendChild(a);
  });
}

async function renderCharts(seq) {
  const v = els.view;
  v.innerHTML =
    `<div class="page-header"><div><p class="eyebrow">CHARTS · PRESSINGS</p><h1 class="page-title">排行榜</h1></div></div>` +
    `<div class="skeleton-grid">${Array.from({ length: 10 }, () => '<div class="skel skel-card"></div>').join('')}</div>`;
  try {
    const data = state.toplistsAll || (await apiDiscover('toplists'));
    state.toplistsAll = data;
    if (seq !== renderSeq) return;
    const grid = document.createElement('div');
    grid.className = 'sleeve-grid';
    (data.toplists || []).slice(0, 32).forEach((item, idx) => {
      const tintCls = `tint-${idx % VINYL_TINTS.length}`;
      const card = document.createElement('article');
      card.className = `sleeve-item ${tintCls}`;
      card.innerHTML =
        `<div class="sleeve-stage ${tintCls}">` +
          `<div class="sleeve-cover"><img src="${esc(item.cover || PLACEHOLDER_COVER)}" alt="" loading="lazy" /></div>` +
          `<div class="vinyl-disc" aria-hidden="true"><span class="vinyl-label"></span></div>` +
          `<button type="button" class="sleeve-play-fab" data-play-pl="${esc(item.id)}" aria-label="播放${esc(item.name)}">${makePlayFabSvg()}</button>` +
        `</div>` +
        `<div class="sleeve-title">${esc(item.name)}</div>` +
        `<div class="sleeve-meta">${esc(item.updateFrequency || 'OFFICIAL CHART')}</div>`;
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-play-pl]')) {
          e.stopPropagation();
          quickPlayPlaylist(item.id, item.name);
          return;
        }
        navigate(`#/playlist/${item.id}`);
      });
      grid.appendChild(card);
      if (item.cover) tintElementFromCover(card, item.cover);
    });
    v.querySelector('.skeleton-grid')?.replaceWith(grid);
  } catch (err) {
    if (seq !== renderSeq) return;
    v.querySelector('.skeleton-grid')?.replaceWith(Object.assign(document.createElement('div'), {
      className: 'empty-box',
      innerHTML: `<h3>榜单加载失败</h3><p>${esc(err.message || '请稍后重试')}</p>`,
    }));
  }
}

async function renderPlaylistPage(id, seq) {
  const v = els.view;
  v.innerHTML = `<div class="skel" style="height:190px"></div><div style="display:flex;flex-direction:column;gap:8px">${Array.from({ length: 8 }, () => '<div class="skel skel-row"></div>').join('')}</div>`;
  try {
    const data = await apiDiscover('playlist', id);
    if (seq !== renderSeq) return;
    const pl = data.playlist || {};
    const songs = data.songs || [];
    const tintCls = `tint-${hashTintIndex(id)}`;
    v.innerHTML = '';

    const hero = document.createElement('section');
    hero.className = 'collection-hero';
    hero.innerHTML =
      `<div class="sleeve-unit hero-sleeve ${tintCls}">` +
        `<div class="sleeve-cover"><img src="${esc(pl.cover || PLACEHOLDER_COVER)}" alt="" /></div>` +
        `<div class="vinyl-disc" aria-hidden="true"><span class="vinyl-label"></span></div>` +
      `</div>` +
      `<div class="collection-meta">` +
        `<p class="eyebrow">${pl.isToplist ? 'OFFICIAL CHART' : 'CURATED PRESSING'} · ${songs.length} TRACKS</p>` +
        `<h1>${esc(pl.name || '歌单')}</h1>` +
        (pl.description ? `<p class="collection-desc">${esc(pl.description)}</p>` : '') +
        `<div class="collection-actions">` +
          `<button type="button" class="btn-ink" id="btnPlayAll">${makePlayFabSvg()}<span>播放全部</span></button>` +
          `<button type="button" class="btn-paper" id="btnShuffleAll">随机播放</button>` +
        `</div>` +
      `</div>`;
    hero.querySelector('#btnPlayAll').addEventListener('click', () => playList(songs, 0));
    hero.querySelector('#btnShuffleAll').addEventListener('click', () => {
      if (!songs.length) return;
      state.mode = 'shuffle';
      updateModeButton();
      playList(songs, Math.floor(Math.random() * songs.length));
    });
    v.appendChild(hero);
    if (pl.cover) tintElementFromCover(hero.querySelector('.hero-sleeve'), pl.cover);
    v.appendChild(renderTrackTable(songs, { mode: 'collection', emptyTitle: '歌单为空', emptyDesc: '暂无可展示歌曲' }));
  } catch (err) {
    if (seq !== renderSeq) return;
    v.innerHTML = `<div class="empty-box"><h3>歌单加载失败</h3><p>${esc(err.message || '请稍后重试')}</p></div>`;
  }
}

async function renderArtistPage(id, seq) {
  const v = els.view;
  v.innerHTML = `<div class="skel" style="height:190px"></div><div style="display:flex;flex-direction:column;gap:8px">${Array.from({ length: 8 }, () => '<div class="skel skel-row"></div>').join('')}</div>`;
  try {
    const data = await apiDiscover('artist', id);
    if (seq !== renderSeq) return;
    const a = data.artist || {};
    const songs = data.songs || [];
    v.innerHTML = '';

    const hero = document.createElement('section');
    hero.className = 'collection-hero';
    hero.innerHTML =
      `<div class="sleeve-unit hero-sleeve is-round">` +
        `<div class="sleeve-cover"><img src="${esc(a.avatar || PLACEHOLDER_COVER)}" alt="" /></div>` +
      `</div>` +
      `<div class="collection-meta">` +
        `<p class="eyebrow">ARTIST · ${songs.length} TOP TRACKS</p>` +
        `<h1>${esc(a.name || '歌手')}</h1>` +
        (a.description ? `<p class="collection-desc">${esc(a.description)}</p>` : '') +
        `<div class="collection-actions">` +
          `<button type="button" class="btn-ink" id="btnPlayAll">${makePlayFabSvg()}<span>播放热门</span></button>` +
        `</div>` +
      `</div>`;
    hero.querySelector('#btnPlayAll').addEventListener('click', () => playList(songs, 0));
    v.appendChild(hero);
    v.appendChild(renderTrackTable(songs, { mode: 'collection', emptyTitle: '暂无热门歌曲' }));
  } catch (err) {
    if (seq !== renderSeq) return;
    v.innerHTML = `<div class="empty-box"><h3>歌手信息加载失败</h3><p>${esc(err.message || '请稍后重试')}</p></div>`;
  }
}

async function renderSearchPage(queryParam, seq) {
  const v = els.view;
  const q = (queryParam || state.searchQuery || '').trim();
  if (q && els.input) els.input.value = q;

  if (!q) {
    v.innerHTML = `<div class="page-header"><div><h1 class="page-title">搜索</h1><p class="page-sub">当前平台：${esc(SOURCE_LABELS[state.source])} · 输入关键词或点击下方热搜</p></div></div>`;
    let hot = state.homeData?.hotSearch;
    if (!hot) {
      try {
        const d = await apiDiscover('home');
        state.homeData = d;
        hot = d.hotSearch || [];
      } catch {
        hot = ['周杰伦', '林俊杰', '陈奕迅', '邓紫棋', '薛之谦', '海阔天空', '晴天', '稻香'];
      }
    }
    if (seq !== renderSeq) return;
    const sec = document.createElement('section');
    sec.className = 'sec';
    sec.innerHTML = `<div class="sec-head"><h2>大家都在搜</h2></div><div class="hot-tags"></div>`;
    const box = sec.querySelector('.hot-tags');
    (hot || []).forEach((kw) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hot-tag';
      btn.textContent = kw;
      btn.addEventListener('click', () => triggerSearch(kw));
      box.appendChild(btn);
    });
    v.appendChild(sec);
    return;
  }

  state.searchQuery = q;
  const reqId = ++searchRequestId;
  els.form?.classList.add('is-loading');
  v.innerHTML =
    `<div class="page-header"><div><h1 class="page-title">「${esc(q)}」</h1><p class="page-sub">正在 ${esc(SOURCE_LABELS[state.source])} 中搜索...</p></div></div>` +
    `<div style="display:flex;flex-direction:column;gap:8px">${Array.from({ length: 8 }, () => '<div class="skel skel-row"></div>').join('')}</div>`;

  try {
    const data = await apiSearch(q, state.source);
    if (reqId !== searchRequestId || seq !== renderSeq) return;
    state.searchSongs = data.songs || [];
    v.innerHTML =
      `<div class="page-header"><div><h1 class="page-title">「${esc(q)}」</h1>` +
      `<p class="page-sub">${esc(data.sourceLabel || SOURCE_LABELS[state.source])} · 共找到 ${state.searchSongs.length} 首歌曲</p></div></div>`;
    v.appendChild(renderTrackTable(state.searchSongs, {
      mode: 'search',
      emptyTitle: '没有找到相关歌曲',
      emptyDesc: '换个关键词，或在右上角切换其他音乐平台试试',
    }));
  } catch (err) {
    if (reqId !== searchRequestId || seq !== renderSeq) return;
    v.innerHTML = `<div class="empty-box"><h3>搜索失败</h3><p>${esc(err.message || '请切换其他平台或稍后重试')}</p></div>`;
  } finally {
    if (reqId === searchRequestId) els.form?.classList.remove('is-loading');
  }
}

function renderFavoritesPage() {
  const v = els.view;
  const songs = state.favSongs;
  v.innerHTML = '';
  const hero = document.createElement('section');
  hero.className = 'collection-hero';
  hero.innerHTML =
    `<div class="sleeve-unit hero-sleeve tint-0">` +
      `<div class="sleeve-cover"><img src="${esc(songs[0]?.artwork || PLACEHOLDER_COVER)}" alt="" /></div>` +
      `<div class="vinyl-disc" aria-hidden="true"><span class="vinyl-label"></span></div>` +
    `</div>` +
    `<div class="collection-meta">` +
      `<p class="eyebrow">FAVORITES · ${songs.length} TRACKS</p>` +
      `<h1>我的收藏</h1>` +
      `<p class="collection-desc">与播放页星标收藏实时同步的珍藏唱片</p>` +
      `<div class="collection-actions">` +
        `<button type="button" class="btn-ink" id="btnPlayFavAll" ${songs.length ? '' : 'disabled'}>${makePlayFabSvg()}<span>播放全部</span></button>` +
      `</div>` +
    `</div>`;
  hero.querySelector('#btnPlayFavAll')?.addEventListener('click', () => playList(songs, 0));
  v.appendChild(hero);
  if (songs[0]?.artwork) tintElementFromCover(hero.querySelector('.hero-sleeve'), songs[0].artwork);
  v.appendChild(renderTrackTable(songs, {
    mode: 'collection',
    emptyTitle: '还没有收藏歌曲',
    emptyDesc: '点击歌曲行或播放页右上角的星标即可收藏到这里',
  }));
}

function renderRecentPage() {
  const v = els.view;
  const songs = state.recent;
  v.innerHTML = '';
  const hero = document.createElement('section');
  hero.className = 'collection-hero';
  hero.innerHTML =
    `<div class="sleeve-unit hero-sleeve tint-1">` +
      `<div class="sleeve-cover"><img src="${esc(songs[0]?.artwork || PLACEHOLDER_COVER)}" alt="" /></div>` +
      `<div class="vinyl-disc" aria-hidden="true"><span class="vinyl-label"></span></div>` +
    `</div>` +
    `<div class="collection-meta">` +
      `<p class="eyebrow">ROTATION · ${songs.length} PLAYED</p>` +
      `<h1>最近播放</h1>` +
      `<p class="collection-desc">按播放时间倒序记录，最多保留 100 首</p>` +
      `<div class="collection-actions">` +
        `<button type="button" class="btn-ink" id="btnPlayRecent" ${songs.length ? '' : 'disabled'}>${makePlayFabSvg()}<span>全部播放</span></button>` +
        `<button type="button" class="btn-paper" id="btnClearRecent" ${songs.length ? '' : 'disabled'}>清空记录</button>` +
      `</div>` +
    `</div>`;
  hero.querySelector('#btnPlayRecent')?.addEventListener('click', () => playList(songs, 0));
  hero.querySelector('#btnClearRecent')?.addEventListener('click', () => {
    state.recent = [];
    try { localStorage.removeItem(RECENT_KEY); } catch {}
    updateNavCounts();
    renderRecentPage();
    toast('已清空最近播放');
  });
  v.appendChild(hero);
  if (songs[0]?.artwork) tintElementFromCover(hero.querySelector('.hero-sleeve'), songs[0].artwork);
  v.appendChild(renderTrackTable(songs, {
    mode: 'collection',
    emptyTitle: '暂无播放记录',
    emptyDesc: '去首页逛逛榜单或搜索你想听的歌吧',
  }));
}

function renderQueuePage() {
  const v = els.view;
  v.innerHTML = '';
  const header = document.createElement('div');
  header.className = 'page-header';
  header.innerHTML =
    `<div><p class="eyebrow">UP NEXT · ${state.queue.length} TRACKS</p><h1 class="page-title">播放队列</h1></div>` +
    `<button type="button" class="btn-paper" id="btnClearQueuePage" ${state.queue.length ? '' : 'disabled'}>清空队列</button>`;
  header.querySelector('#btnClearQueuePage')?.addEventListener('click', clearAllQueue);
  v.appendChild(header);
  v.appendChild(renderTrackTable(state.queue, {
    mode: 'queue',
    emptyTitle: '播放队列为空',
    emptyDesc: '点击任意歌单、榜单或搜索结果即可加入队列',
  }));
}

/* =========================================================
   LISTEN TOGETHER ROOM (一起听 — 全员协作实时同步)
   ========================================================= */
function initRoomIdentity() {
  let uid = '';
  try { uid = localStorage.getItem(ROOM_UID_KEY) || ''; } catch {}
  if (!uid) {
    uid = `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    try { localStorage.setItem(ROOM_UID_KEY, uid); } catch {}
  }
  let name = '';
  try { name = localStorage.getItem(ROOM_NAME_KEY) || ''; } catch {}
  if (!name) {
    name = `黑胶听客·${Math.floor(10 + Math.random() * 89)}`;
    try { localStorage.setItem(ROOM_NAME_KEY, name); } catch {}
  }
  state.room.uid = uid;
  state.room.name = name;
}

function setRoomNickname(nextName) {
  const clean = cleanText(nextName).slice(0, 24);
  if (!clean) return;
  state.room.name = clean;
  try { localStorage.setItem(ROOM_NAME_KEY, clean); } catch {}
  if (state.room.code) {
    apiRoomPost({ action: 'rename', code: state.room.code, uid: state.room.uid, name: clean })
      .then((d) => { if (d?.room) applyRemoteRoom(d.room, d.serverNow, { skipPlayback: true }); })
      .catch(() => {});
  }
}

function updateRoomBadges() {
  const active = Boolean(state.room.code);
  const count = state.room.members.length || (active ? 1 : 0);
  if (els.roomNavBadge) {
    els.roomNavBadge.textContent = active ? `${count}人` : '';
  }
  if (els.roomStatusPill) {
    els.roomStatusPill.hidden = !active;
    if (active) {
      els.roomStatusPill.href = `#/room/${state.room.code}`;
      if (els.roomPillText) els.roomPillText.textContent = `${state.room.code} · ${count}人`;
    }
  }
}

async function apiRoomPost(payload) {
  const res = await fetch('/api/room', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  const data = await res.json().catch(() => null);
  if (!data || !res.ok || data.code !== 0) {
    throw new Error(data?.message || `房间请求失败 (${res.status})`);
  }
  return data;
}

function startRoomPolling() {
  stopRoomPolling();
  roomPollTimer = setInterval(async () => {
    if (!state.room.code) return;
    try {
      const qs = new URLSearchParams({
        code: state.room.code,
        uid: state.room.uid,
        name: state.room.name,
        since: String(state.room.rev || 0),
      });
      const res = await fetch(`/api/room?${qs}`, { cache: 'no-store' });
      if (res.status === 404) {
        stopRoomPolling();
        state.room.code = '';
        state.room.rev = 0;
        state.room.members = [];
        state.room.messages = [];
        updateRoomBadges();
        toast('一起听房间已过期或已关闭');
        if (state.route.name === 'room') renderRoomPage('');
        return;
      }
      const data = await res.json().catch(() => null);
      if (data?.code === 0 && !data.unchanged && data.room) {
        applyRemoteRoom(data.room, data.serverNow);
      }
    } catch {}
  }, 1600);
}

function stopRoomPolling() {
  if (roomPollTimer) clearInterval(roomPollTimer);
  roomPollTimer = null;
}

function pushRoomPlayback(eventText = '') {
  if (!state.room.code || roomApplyingRemote) return;
  clearTimeout(roomSyncTimer);
  roomSyncTimer = setTimeout(async () => {
    if (!state.room.code || roomApplyingRemote) return;
    try {
      const data = await apiRoomPost({
        action: 'sync',
        code: state.room.code,
        uid: state.room.uid,
        name: state.room.name,
        eventText,
        playback: {
          queue: state.queue,
          currentIndex: state.currentIndex,
          position: Number.isFinite(audio.currentTime) ? audio.currentTime : 0,
          playing: Boolean(audio.src && !audio.paused && !audio.ended),
        },
      });
      if (data?.room) {
        state.room.rev = data.room.rev;
        state.room.members = data.room.members || [];
        state.room.messages = data.room.messages || [];
        state.room.playback = data.room.playback;
        updateRoomBadges();
        if (state.route.name === 'room') refreshRoomUIOnly();
      }
    } catch {}
  }, 120);
}

function applyRemoteRoom(room, serverNow = Date.now(), { forcePlayback = false, skipPlayback = false } = {}) {
  state.room.code = room.code;
  state.room.rev = room.rev || 0;
  state.room.members = Array.isArray(room.members) ? room.members : [];
  state.room.messages = Array.isArray(room.messages) ? room.messages : [];
  state.room.playback = room.playback || null;
  updateRoomBadges();

  const pb = room.playback;
  const isRemoteActor = pb && (forcePlayback || pb.updatedBy !== state.room.uid);

  if (!skipPlayback && pb && isRemoteActor) {
    roomApplyingRemote = true;
    try {
      const prevSong = state.queue[state.currentIndex];
      const prevKey = prevSong ? songKey(prevSong) : '';
      const nextQueue = Array.isArray(pb.queue) ? pb.queue : [];
      const nextIndex = typeof pb.currentIndex === 'number' ? pb.currentIndex : -1;
      const nextSong = nextQueue[nextIndex] || null;
      const nextKey = nextSong ? songKey(nextSong) : '';

      const elapsed = pb.playing && pb.updatedAt ? Math.max(0, (serverNow - pb.updatedAt) / 1000) : 0;
      const targetPos = Math.max(0, (Number(pb.position) || 0) + elapsed);

      state.queue = nextQueue.map((s) => ({ ...s }));
      state.currentIndex = nextIndex;
      saveQueue();
      renderSheetQueue();

      if (!nextSong) {
        audio.pause();
        audio.removeAttribute('src');
        updatePlayUI();
        updateNowPlaying(null);
      } else if (nextKey !== prevKey || !audio.src) {
        playCurrent({ fromRoom: true, resumeAt: targetPos, autoPlay: Boolean(pb.playing) });
      } else {
        if (Number.isFinite(audio.duration) && Math.abs((audio.currentTime || 0) - targetPos) > 1.8) {
          audio.currentTime = Math.min(targetPos, Math.max(0, audio.duration - 0.5));
        }
        if (pb.playing && audio.paused) {
          audio.play().then(() => {
            state.room.needsAutoplayUnlock = false;
            updatePlayUI();
          }).catch(() => {
            state.room.needsAutoplayUnlock = true;
            updatePlayUI();
            if (state.route.name === 'room') refreshRoomUIOnly();
          });
        } else if (!pb.playing && !audio.paused) {
          audio.pause();
          updatePlayUI();
        }
      }
    } finally {
      roomApplyingRemote = false;
    }
  }

  if (state.route.name === 'room') refreshRoomUIOnly();
}

async function createRoom() {
  try {
    toast('正在创建一起听房间...', 0);
    const data = await apiRoomPost({
      action: 'create',
      uid: state.room.uid,
      name: state.room.name,
      queue: state.queue,
      currentIndex: state.currentIndex,
      position: Number.isFinite(audio.currentTime) ? audio.currentTime : 0,
      playing: Boolean(audio.src && !audio.paused),
    });
    applyRemoteRoom(data.room, data.serverNow, { skipPlayback: true });
    startRoomPolling();
    toast(`房间 ${data.room.code} 已创建，快邀请好友加入吧`);
    navigate(`#/room/${data.room.code}`);
  } catch (err) {
    toast(err.message || '创建房间失败');
  }
}

async function joinRoomByCode(rawCode) {
  const code = String(rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (code.length < 4) {
    toast('请输入 6 位房间号');
    return;
  }
  try {
    toast(`正在加入房间 ${code}...`, 0);
    const data = await apiRoomPost({
      action: 'join',
      code,
      uid: state.room.uid,
      name: state.room.name,
    });
    applyRemoteRoom(data.room, data.serverNow, { forcePlayback: true });
    startRoomPolling();
    toast(`已加入一起听房间 ${data.room.code}`);
    if (location.hash !== `#/room/${data.room.code}`) navigate(`#/room/${data.room.code}`);
    else renderRoomPage(data.room.code);
  } catch (err) {
    toast(err.message || '加入房间失败');
    if (state.route.name === 'room') renderRoomPage('');
  }
}

async function leaveRoom() {
  const code = state.room.code;
  stopRoomPolling();
  state.room.code = '';
  state.room.rev = 0;
  state.room.members = [];
  state.room.messages = [];
  state.room.playback = null;
  state.room.needsAutoplayUnlock = false;
  updateRoomBadges();
  if (code) {
    apiRoomPost({ action: 'leave', code, uid: state.room.uid, name: state.room.name }).catch(() => {});
  }
  toast('已退出一起听房间');
  navigate('#/room');
}

async function sendRoomChat(text) {
  const clean = cleanText(text).slice(0, 200);
  if (!clean || !state.room.code) return;
  try {
    const data = await apiRoomPost({
      action: 'chat',
      code: state.room.code,
      uid: state.room.uid,
      name: state.room.name,
      text: clean,
    });
    if (data?.room) applyRemoteRoom(data.room, data.serverNow, { skipPlayback: true });
  } catch (err) {
    toast(err.message || '发送失败');
  }
}

function refreshRoomUIOnly() {
  const root = $('#roomActiveRoot');
  if (!root || !state.room.code) {
    if (state.route.name === 'room') renderRoomPage(state.room.code);
    return;
  }
  const membersBox = $('#roomMembersList', root);
  const memberCountEl = $('#roomMemberCount', root);
  if (memberCountEl) memberCountEl.textContent = `${state.room.members.length} ONLINE`;
  if (membersBox) {
    membersBox.innerHTML = state.room.members.map((m) => {
      const initial = (m.name || '听')[0].toUpperCase();
      const isMe = m.uid === state.room.uid;
      return `<div class="member-chip">` +
        `<span class="member-avatar" style="background:${esc(m.color || '#F25A1C')}">${esc(initial)}</span>` +
        `<span>${esc(m.name)}</span>` +
        (isMe ? `<span class="member-me">YOU</span>` : '') +
      `</div>`;
    }).join('');
  }

  const unlockBanner = $('#roomUnlockBanner', root);
  if (unlockBanner) unlockBanner.hidden = !state.room.needsAutoplayUnlock;

  const nowBox = $('#roomNowBox', root);
  const curSong = state.queue[state.currentIndex] || null;
  if (nowBox) {
    const cover = curSong ? hdCoverUrl(curSong.artwork, 400) : PLACEHOLDER_COVER;
    nowBox.innerHTML =
      `<div class="sleeve-unit room-now-sleeve tint-0" id="roomNowSleeve">` +
        `<div class="sleeve-cover"><img src="${esc(cover)}" alt="" /></div>` +
        `<div class="vinyl-disc" aria-hidden="true"><span class="vinyl-label"></span></div>` +
      `</div>` +
      `<div class="room-now-meta">` +
        `<p class="eyebrow">SHARED TURNTABLE · 全员协作</p>` +
        `<h3>${esc(curSong ? curSong.title : '房间暂无正在播放的歌曲')}</h3>` +
        `<p>${esc(curSong ? curSong.artist : '点击右上角“去点歌”或从首页/榜单选歌即可全员同步播放')}</p>` +
        `<div class="room-now-controls">` +
          `<button type="button" class="btn-ink" id="btnRoomPlayToggle" ${curSong ? '' : 'disabled'}>${state.playing ? '暂停播放' : '播放 / 同步'}</button>` +
          `<button type="button" class="btn-paper" id="btnRoomNext" ${state.queue.length ? '' : 'disabled'}>下一首</button>` +
          `<button type="button" class="btn-paper" id="btnRoomOpenDetail" ${curSong ? '' : 'disabled'}>打开黑胶播放页</button>` +
        `</div>` +
      `</div>`;
    if (curSong?.artwork) tintElementFromCover(nowBox.querySelector('#roomNowSleeve'), curSong.artwork);
    nowBox.querySelector('#btnRoomPlayToggle')?.addEventListener('click', togglePlay);
    nowBox.querySelector('#btnRoomNext')?.addEventListener('click', playNext);
    nowBox.querySelector('#btnRoomOpenDetail')?.addEventListener('click', () => openNowPlayingSheet());
  }

  const queueBox = $('#roomQueueMount', root);
  if (queueBox) {
    queueBox.innerHTML = '';
    queueBox.appendChild(renderTrackTable(state.queue, {
      mode: 'queue',
      emptyTitle: '房间共享队列为空',
      emptyDesc: '去首页、排行榜或顶部搜索栏点歌，全员会自动同步收听',
    }));
  }

  const msgBox = $('#roomMessages', root);
  if (msgBox) {
    const nearBottom = msgBox.scrollHeight - msgBox.scrollTop - msgBox.clientHeight < 80;
    msgBox.innerHTML = '';
    if (!state.room.messages.length) {
      msgBox.innerHTML = '<div class="msg-sys">房间已就绪，发条消息打个招呼吧</div>';
    } else {
      state.room.messages.forEach((m) => {
        if (m.type === 'system') {
          const div = document.createElement('div');
          div.className = 'msg-sys';
          div.textContent = m.text;
          msgBox.appendChild(div);
        } else {
          const isMe = m.uid === state.room.uid;
          const wrap = document.createElement('div');
          wrap.className = 'msg-chat' + (isMe ? ' is-me' : '');
          wrap.innerHTML =
            `<div class="msg-author"><span class="msg-dot" style="background:${esc(m.color || '#F25A1C')}"></span><span>${esc(m.name)}</span></div>` +
            `<div class="msg-bubble">${esc(m.text)}</div>`;
          msgBox.appendChild(wrap);
        }
      });
    }
    if (nearBottom) msgBox.scrollTop = msgBox.scrollHeight;
  }
}

function renderRoomPage(codeParam) {
  const v = els.view;
  const targetCode = String(codeParam || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (targetCode && targetCode !== state.room.code) {
    v.innerHTML = `<div class="page-header"><div><p class="eyebrow">LISTEN TOGETHER</p><h1 class="page-title">正在进入房间 ${esc(targetCode)}</h1></div></div>`;
    joinRoomByCode(targetCode);
    return;
  }

  if (!state.room.code) {
    v.innerHTML =
      `<div class="page-header"><div><p class="eyebrow">LISTEN TOGETHER · COLLABORATIVE</p><h1 class="page-title">一起听</h1><p class="page-sub">创建或加入 6 位房间号，与好友实时同步进度、共享队列、边听边聊</p></div></div>` +
      `<div class="room-nick-bar">` +
        `<span class="room-nick-label">我的昵称</span>` +
        `<input type="text" class="room-input" id="roomNickInput" maxlength="24" value="${esc(state.room.name)}" placeholder="输入你的昵称" />` +
      `</div>` +
      `<div class="room-lobby">` +
        `<section class="room-lobby-col">` +
          `<p class="eyebrow">HOST A SESSION</p>` +
          `<h2>创建房间</h2>` +
          `<p>一键生成 6 位房间号与邀请链接。如果你当前正在听歌，会自动把当前唱片与队列带入房间，全员可共同切歌与点歌。</p>` +
          `<div><button type="button" class="btn-ink" id="btnCreateRoom">创建一起听房间</button></div>` +
        `</section>` +
        `<section class="room-lobby-col">` +
          `<p class="eyebrow">JOIN WITH CODE</p>` +
          `<h2>加入房间</h2>` +
          `<p>输入好友分享的 6 位房间号，或直接打开好友发来的房间邀请链接即可加入共听。</p>` +
          `<form class="room-join-form" id="roomJoinForm">` +
            `<input type="text" class="room-input is-code" id="roomCodeInput" maxlength="6" placeholder="A7K9M2" autocomplete="off" />` +
            `<button type="submit" class="btn-paper">加入房间</button>` +
          `</form>` +
        `</section>` +
      `</div>`;

    const nickInput = $('#roomNickInput', v);
    nickInput?.addEventListener('change', () => setRoomNickname(nickInput.value));
    $('#btnCreateRoom', v)?.addEventListener('click', () => {
      if (nickInput) setRoomNickname(nickInput.value);
      createRoom();
    });
    $('#roomJoinForm', v)?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (nickInput) setRoomNickname(nickInput.value);
      joinRoomByCode($('#roomCodeInput', v)?.value || '');
    });
    return;
  }

  v.innerHTML =
    `<div id="roomActiveRoot" style="display:flex;flex-direction:column;gap:26px">` +
      `<div class="room-header">` +
        `<div>` +
          `<p class="eyebrow">LISTEN TOGETHER · ROOM CODE</p>` +
          `<div class="room-code-row">` +
            `<h1 class="room-code-display">${esc(state.room.code)}</h1>` +
            `<span class="room-sync-tag"><span class="room-live-dot"></span>全员协作同步</span>` +
          `</div>` +
        `</div>` +
        `<div class="room-actions">` +
          `<button type="button" class="btn-ink" id="btnCopyInvite">复制邀请链接</button>` +
          `<button type="button" class="btn-paper" id="btnRoomGoPick">去点歌</button>` +
          `<button type="button" class="btn-paper" id="btnLeaveRoom">退出房间</button>` +
        `</div>` +
      `</div>` +
      `<div class="room-autoplay-banner" id="roomUnlockBanner" hidden>` +
        `<span>房间正在播放，点击按钮解锁浏览器音频以同步收听</span>` +
        `<button type="button" class="btn-ink" id="btnUnlockSync" style="height:36px;padding:0 16px">同步播放</button>` +
      `</div>` +
      `<div class="room-grid">` +
        `<div class="room-main-col">` +
          `<div class="room-now-strip" id="roomNowBox"></div>` +
          `<section class="sec">` +
            `<div class="sec-head"><h2>在线成员</h2><span class="sec-more" id="roomMemberCount">1 ONLINE</span></div>` +
            `<div class="room-members" id="roomMembersList"></div>` +
          `</section>` +
          `<section class="sec">` +
            `<div class="sec-head"><h2>共享队列</h2><a class="sec-more" href="#/search">搜索加歌 →</a></div>` +
            `<div id="roomQueueMount"></div>` +
          `</section>` +
        `</div>` +
        `<aside class="room-chat-col">` +
          `<div class="room-chat-head"><h3>房间聊天与动态</h3><span>REAL-TIME</span></div>` +
          `<div class="room-messages" id="roomMessages"></div>` +
          `<form class="room-chat-form" id="roomChatForm">` +
            `<input type="text" class="room-chat-input" id="roomChatInput" maxlength="200" placeholder="说点什么，按 Enter 发送..." autocomplete="off" />` +
            `<button type="submit" class="room-chat-send">发送</button>` +
          `</form>` +
        `</aside>` +
      `</div>` +
    `</div>`;

  $('#btnCopyInvite', v)?.addEventListener('click', async () => {
    const inviteUrl = `${location.origin}${location.pathname}#/room/${state.room.code}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      toast(`已复制邀请链接（房间号 ${state.room.code}）`);
    } catch {
      toast(`房间号：${state.room.code}（可手动复制地址栏链接）`, 3200);
    }
  });
  $('#btnRoomGoPick', v)?.addEventListener('click', () => navigate('#/home'));
  $('#btnLeaveRoom', v)?.addEventListener('click', leaveRoom);
  $('#btnUnlockSync', v)?.addEventListener('click', () => {
    state.room.needsAutoplayUnlock = false;
    audio.play().then(() => updatePlayUI()).catch(() => {});
    refreshRoomUIOnly();
  });
  $('#roomChatForm', v)?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#roomChatInput', v);
    if (!input || !input.value.trim()) return;
    const text = input.value;
    input.value = '';
    sendRoomChat(text);
  });

  refreshRoomUIOnly();
}

/* =========================================================
   HASH ROUTER
   ========================================================= */
function parseHash() {
  const raw = (location.hash || '#/home').replace(/^#\/?/, '');
  const [pathPart, qsPart] = raw.split('?');
  const segs = pathPart.split('/').filter(Boolean);
  const name = segs[0] || 'home';
  const param = segs[1] ? decodeURIComponent(segs[1]) : (qsPart ? new URLSearchParams(qsPart).get('q') || '' : '');
  return { name, param };
}

function navigate(hash) {
  if (location.hash === hash) renderCurrentRoute();
  else location.hash = hash;
}

function triggerSearch(keyword) {
  const q = keyword.trim();
  if (!q) {
    navigate('#/search');
    return;
  }
  state.searchQuery = q;
  navigate(`#/search?q=${encodeURIComponent(q)}`);
}

function renderCurrentRoute() {
  const route = parseHash();
  state.route = route;
  const seq = ++renderSeq;

  // Update active nav item
  const activeNav = ['home', 'search', 'charts', 'room', 'favorites', 'recent', 'queue'].includes(route.name)
    ? route.name
    : (route.name === 'playlist' ? 'charts' : 'home');
  $$('.nav-item, .mobile-nav a').forEach((a) => a.classList.toggle('active', a.dataset.route === activeNav));

  if (els.mainScroll) els.mainScroll.scrollTop = 0;

  if (route.name === 'home') renderHome(seq);
  else if (route.name === 'charts') renderCharts(seq);
  else if (route.name === 'room') renderRoomPage(route.param);
  else if (route.name === 'playlist') renderPlaylistPage(route.param, seq);
  else if (route.name === 'artist') renderArtistPage(route.param, seq);
  else if (route.name === 'search') renderSearchPage(route.param, seq);
  else if (route.name === 'favorites') renderFavoritesPage();
  else if (route.name === 'recent') renderRecentPage();
  else if (route.name === 'queue') renderQueuePage();
  else renderHome(seq);
}

/* =========================================================
   PLATFORMS & QUALITY
   ========================================================= */
function applySourceUI(source) {
  const idx = Math.max(0, SOURCES.indexOf(source));
  if (els.tabs) {
    els.tabs.dataset.idx = String(idx);
    $$('.source-tab', els.tabs).forEach((t) => {
      const on = t.dataset.source === source;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
}

function renderQualityOptions(source) {
  if (!els.qualitySelect) return;
  const list = PLATFORM_QUALITY[source] || ['128k', '320k', 'flac'];
  const prev = state.quality || '320k';
  els.qualitySelect.innerHTML = list
    .map((q) => `<option value="${q}">${QUALITY_LABELS[q] || q} · ${q}</option>`)
    .join('');
  const keep = list.includes(prev) ? prev : (list.includes('320k') ? '320k' : list[list.length - 1]);
  state.quality = keep;
  els.qualitySelect.value = keep;
  localStorage.setItem(QUALITY_KEY, keep);
  syncQualityBadge(keep);
}

async function loadPlatforms() {
  try {
    const res = await fetch('/api/platforms?v=sonify-ui1', { cache: 'no-store' });
    const data = await res.json();
    if (data?.code === 0 && Array.isArray(data.platforms)) {
      const map = {};
      for (const p of data.platforms) {
        if (p.id && Array.isArray(p.qualities)) map[p.id] = p.qualities.map((q) => q.id || q);
      }
      if (Object.keys(map).length) PLATFORM_QUALITY = map;
      if (data.qualityLabels) Object.assign(QUALITY_LABELS, data.qualityLabels);
    }
  } catch {}
  renderQualityOptions(state.source);
}

/* =========================================================
   EVENTS & INIT
   ========================================================= */
function bindEvents() {
  window.addEventListener('hashchange', renderCurrentRoute);

  els.btnBackHist?.addEventListener('click', () => window.history.back());
  els.btnFwdHist?.addEventListener('click', () => window.history.forward());
  els.btnTheme?.addEventListener('click', () => {
    haptic(6);
    const cur = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  });
  els.sidebarNow?.addEventListener('click', () => openNowPlayingSheet());

  els.form?.addEventListener('submit', (e) => {
    e.preventDefault();
    triggerSearch(els.input.value);
  });

  els.tabs?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-source]');
    if (!btn) return;
    const next = btn.dataset.source;
    if (next === state.source) return;
    state.source = next;
    applySourceUI(next);
    renderQualityOptions(next);
    toast(`已切换搜索平台：${SOURCE_LABELS[next]}`, 1300);
    if (state.route.name === 'search' && (els.input.value.trim() || state.searchQuery)) {
      renderSearchPage(els.input.value.trim() || state.searchQuery, ++renderSeq);
    }
  });

  els.btnPlay?.addEventListener('click', togglePlay);
  els.btnPrev?.addEventListener('click', playPrev);
  els.btnNext?.addEventListener('click', playNext);
  els.btnMode?.addEventListener('click', cycleMode);
  els.btnFav?.addEventListener('click', () => toggleFavoriteSong(state.queue[state.currentIndex]));
  els.btnOpenDetail?.addEventListener('click', () => openNowPlayingSheet());
  els.btnLyrics?.addEventListener('click', () => openNowPlayingSheet('lyrics'));
  els.btnQueue?.addEventListener('click', () => {
    if (state.route.name === 'queue') window.history.back();
    else navigate('#/queue');
  });
  els.btnMute?.addEventListener('click', toggleMute);

  els.seekBar?.addEventListener('input', () => {
    state.seeking = true;
    setRangeProgress(els.seekBar, Number(els.seekBar.value) / 1000);
  });
  els.seekBar?.addEventListener('change', () => {
    if (audio.duration) audio.currentTime = (Number(els.seekBar.value) / 1000) * audio.duration;
    state.seeking = false;
    if (state.room.code && !roomApplyingRemote) pushRoomPlayback();
  });

  els.volBar?.addEventListener('input', () => applyVolume(Number(els.volBar.value), { persist: true }));
  els.npVolBar?.addEventListener('input', () => applyVolume(Number(els.npVolBar.value), { persist: true }));
  els.npVolMin?.addEventListener('click', () => {
    const cur = Math.round((audio.volume || 0) * 100);
    applyVolume(cur <= 10 ? 0 : cur - 10, { persist: true });
  });
  els.npVolMax?.addEventListener('click', () => {
    const cur = Math.round((audio.volume || 0) * 100);
    applyVolume(cur >= 90 ? 100 : cur + 10, { persist: true });
  });
  if (els.npVolBar && els.npVolumeRow) {
    els.npVolBar.addEventListener('pointerdown', () => els.npVolumeRow.classList.add('is-dragging'));
    const endDrag = () => els.npVolumeRow.classList.remove('is-dragging');
    els.npVolBar.addEventListener('pointerup', endDrag);
    els.npVolBar.addEventListener('pointercancel', endDrag);
  }

  els.qualitySelect?.addEventListener('change', () => {
    state.quality = els.qualitySelect.value;
    localStorage.setItem(QUALITY_KEY, state.quality);
    syncQualityBadge(state.quality);
    const label = QUALITY_LABELS[state.quality] || state.quality;
    const currentSong = state.queue[state.currentIndex];
    if (currentSong && audio.src) {
      toast(`正在切换到 ${label}`, 0);
      playCurrent({ resumeAt: audio.currentTime || 0, preserveCurrentAudio: true });
    } else {
      toast(`默认音质已设为 ${label}`);
    }
  });

  audio.addEventListener('timeupdate', () => {
    if (!state.seeking && audio.duration) {
      const ratio = audio.currentTime / audio.duration;
      const v = String(Math.floor(ratio * 1000));
      if (els.seekBar) { els.seekBar.value = v; setRangeProgress(els.seekBar, ratio); }
      if (els.npSeekBar) els.npSeekBar.value = v;
      if (els.npScrubFill) setRangeProgress(els.npScrubFill, ratio);
    }
    const cur = formatTime(audio.currentTime);
    if (els.curTime) els.curTime.textContent = cur;
    if (els.npCurTime) els.npCurTime.textContent = cur;
    updateDurTimeLabel();
    if (!state.sheetOpen) lyricsEngine?.syncNow(audio.currentTime, false);
  });
  audio.addEventListener('loadedmetadata', updateDurTimeLabel);
  audio.addEventListener('ended', playNext);
  audio.addEventListener('play', updatePlayUI);
  audio.addEventListener('pause', updatePlayUI);
  audio.addEventListener('error', () => {
    if (!qualityFallbackActive) toast('音频加载失败，请切换音质或重试');
  });

  // Detail Sheet Events
  els.btnCloseDetail?.addEventListener('click', closeNowPlayingSheet);
  els.btnGrabberClose?.addEventListener('click', closeNowPlayingSheet);
  els.npBtnBackCover?.addEventListener('click', () => setSheetPane('album'));
  els.npBtnLyricsPane?.addEventListener('click', () => setSheetPane(state.sheetPane === 'lyrics' ? 'album' : 'lyrics'));
  els.btnSheetQueue?.addEventListener('click', () => setSheetPane(state.sheetPane === 'queue' ? 'lyrics' : 'queue'));
  els.npQueueClear?.addEventListener('click', clearAllQueue);
  els.npBtnFav?.addEventListener('click', () => toggleFavoriteSong(state.queue[state.currentIndex]));
  els.npBtnPlay?.addEventListener('click', togglePlay);
  els.npBtnPrev?.addEventListener('click', playPrev);
  els.npBtnNext?.addEventListener('click', playNext);

  els.npBtnMore?.addEventListener('click', (e) => {
    e.stopPropagation();
    setMoreMenuOpen(!state.moreMenuOpen);
  });
  els.npMenuQuality?.addEventListener('click', () => els.npQualityBadge?.click());
  els.npMenuTrans?.addEventListener('click', () => els.npBtnTrans?.click());
  document.addEventListener('click', (e) => {
    if (state.moreMenuOpen && !els.npMoreWrap?.contains(e.target)) setMoreMenuOpen(false);
  });

  els.npBtnTrans?.addEventListener('click', () => {
    if (!lyricsEngine) return;
    const on = lyricsEngine.toggleTranslation();
    els.npBtnTrans.classList.toggle('is-on', on);
    els.npBtnTrans.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (els.npMenuTransVal) els.npMenuTransVal.textContent = on ? '开启' : '关闭';
  });

  els.npQualityBadge?.addEventListener('click', () => {
    const currentSong = state.queue[state.currentIndex];
    const src = currentSong?.source || state.source || 'wy';
    const list = PLATFORM_QUALITY[src] || ['128k', '320k', 'flac'];
    const nextQ = list[(list.indexOf(state.quality) + 1) % list.length];
    if (!nextQ) return;
    state.quality = nextQ;
    if (els.qualitySelect) els.qualitySelect.value = nextQ;
    localStorage.setItem(QUALITY_KEY, nextQ);
    syncQualityBadge(nextQ);
    const label = QUALITY_LABELS[nextQ] || nextQ;
    if (currentSong && audio.src) {
      toast(`正在切换到 ${label}`, 0);
      playCurrent({ resumeAt: audio.currentTime || 0, preserveCurrentAudio: true });
    } else {
      toast(`音质已切换为 ${label}`);
    }
  });

  els.npDurTime?.addEventListener('click', () => {
    state.showRemaining = !state.showRemaining;
    updateDurTimeLabel();
  });

  if (els.npSeekBar) {
    els.npSeekBar.addEventListener('pointerdown', () => els.npTimeline?.classList.add('is-scrubbing'));
    const endScrub = () => els.npTimeline?.classList.remove('is-scrubbing');
    els.npSeekBar.addEventListener('pointerup', endScrub);
    els.npSeekBar.addEventListener('pointercancel', endScrub);
    els.npSeekBar.addEventListener('input', () => {
      state.seeking = true;
      const ratio = Number(els.npSeekBar.value) / 1000;
      if (els.npScrubFill) setRangeProgress(els.npScrubFill, ratio);
      if (els.seekBar) { els.seekBar.value = els.npSeekBar.value; setRangeProgress(els.seekBar, ratio); }
      if (audio.duration) {
        const sec = ratio * audio.duration;
        if (els.npCurTime) els.npCurTime.textContent = formatTime(sec);
        if (els.npDurTime && state.showRemaining) {
          els.npDurTime.textContent = '-' + formatTime(Math.max(0, audio.duration - sec));
        }
      }
    });
    els.npSeekBar.addEventListener('change', () => {
      if (!audio.duration) { state.seeking = false; return; }
      const target = (Number(els.npSeekBar.value) / 1000) * audio.duration;
      audio.currentTime = target;
      state.seeking = false;
      lyricsEngine?.syncNow(target, false);
      if (state.room.code && !roomApplyingRemote) pushRoomPlayback();
    });
  }

  // Global keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (e.key === 'Escape' && state.sheetOpen) {
      e.preventDefault();
      if (state.moreMenuOpen) setMoreMenuOpen(false);
      else closeNowPlayingSheet();
    } else if (e.key === '/' && !typing) {
      e.preventDefault();
      els.input?.focus();
      els.input?.select();
    } else if (e.code === 'Space' && !typing) {
      e.preventDefault();
      togglePlay();
    }
  });

  window.addEventListener('beforeunload', () => {
    if (!state.room.code || !navigator.sendBeacon) return;
    try {
      const payload = JSON.stringify({
        action: 'leave',
        code: state.room.code,
        uid: state.room.uid,
        name: state.room.name,
      });
      navigator.sendBeacon('/api/room', new Blob([payload], { type: 'application/json' }));
    } catch { /* ignore */ }
  });

  if ('mediaSession' in navigator) {
    audio.addEventListener('play', () => {
      const song = state.queue[state.currentIndex];
      if (!song) return;
      navigator.mediaSession.metadata = new MediaMetadata({
        title: song.title,
        artist: song.artist,
        album: song.album || '',
        artwork: song.artwork ? [{ src: hdCoverUrl(song.artwork, 800), sizes: '800x800', type: 'image/jpeg' }] : [],
      });
    });
    navigator.mediaSession.setActionHandler('play', () => audio.play());
    navigator.mediaSession.setActionHandler('pause', () => audio.pause());
    navigator.mediaSession.setActionHandler('previoustrack', playPrev);
    navigator.mediaSession.setActionHandler('nexttrack', playNext);
  }
}

function init() {
  applyTheme(localStorage.getItem(THEME_KEY) || 'light');
  initRoomIdentity();
  loadQueue();
  loadFavorites();
  loadRecent();
  applySourceUI(state.source);
  renderQualityOptions(state.source);
  loadPlatforms();

  const vol = Number(localStorage.getItem(VOLUME_KEY) || 80);
  applyVolume(Number.isFinite(vol) ? vol : 80, { persist: false });
  updateModeButton();
  updateNavCounts();
  updateRoomBadges();

  if (els.lyricsBox && els.lyricsInner) {
    lyricsEngine = createAppleLyricsEngine({
      container: els.lyricsBox,
      inner: els.lyricsInner,
      audio,
      onSeek: (targetSec) => {
        if (!audio.duration) return;
        audio.currentTime = Math.min(targetSec, Math.max(0, audio.duration - 0.05));
        if (state.room.code && !roomApplyingRemote) pushRoomPlayback();
      },
      onMetaChange: ({ hasLyrics, isWordTimed, hasTranslation, showTranslation }) => {
        if (els.npBtnTrans) {
          els.npBtnTrans.hidden = !hasTranslation;
          els.npBtnTrans.classList.toggle('is-on', showTranslation);
          els.npBtnTrans.setAttribute('aria-pressed', showTranslation ? 'true' : 'false');
        }
        if (els.npMenuTrans) els.npMenuTrans.hidden = !hasTranslation;
        if (els.npMenuTransVal) els.npMenuTransVal.textContent = showTranslation ? '开启' : '关闭';
        if (els.npLyricsHint) {
          els.npLyricsHint.textContent = !hasLyrics ? '' : (isWordTimed ? '逐字歌词' : '同步歌词');
        }
      },
    });
  }

  updateNowPlaying(state.queue[state.currentIndex] || null);
  renderSheetQueue();
  bindEvents();
  updatePlayUI();
  renderCurrentRoute();
}

init();
