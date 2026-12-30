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
    roomName: '',
    notice: '',
    privacy: 1,
    capacity: 20,
    ownerUid: '',
    ownerName: '',
    tempHostUid: '',
    tempHostName: '',
    hasPassword: false,
    isOwner: false,
    isTempHost: false,
    vote: null,
    rev: 0,
    members: [],
    orders: [],
    messages: [],
    playback: null,
    needsAutoplayUnlock: false,
    guestLocallyPaused: false,
    seekLatencyEwmaMs: 0,
    lastSeekKey: '',
    lastSeekAtMs: 0,
    serverOffsetMs: 0,
    hasClockSample: false,
    lastRttMs: 0,
    lastDriftMs: 0,
    driftSamples: [],
    syncModeLabel: '',
    lastHostAnchorAt: 0,
    failedSongKey: '',
    failedRetryAfterMs: 0,
    preRoomSnapshot: null,
    squareRooms: [],
    squareLoading: false,
    squareFilter: '',
    pageTab: 'square',
    hubTab: 'queue',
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
  ltModalRoot: $('#ltModalRoot'),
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

const PROXY_PREFERRED_HOSTS = new Set();
const RESOLVED_URL_CACHE = new Map(); // key: `${songKey}|${quality}` -> { data, exp }
const RESOLVED_URL_TTL_MS = 5 * 60 * 1000;

function extractHost(u) {
  try { return new URL(u).hostname.toLowerCase(); } catch { return ''; }
}

function getCachedApiUrl(song, quality) {
  const k = `${songKey(song)}|${quality}`;
  const hit = RESOLVED_URL_CACHE.get(k);
  if (!hit) return null;
  if (Date.now() > hit.exp) {
    RESOLVED_URL_CACHE.delete(k);
    return null;
  }
  return hit.data;
}

function setCachedApiUrl(song, quality, data) {
  if (!song || !data?.url) return;
  const k = `${songKey(song)}|${quality}`;
  RESOLVED_URL_CACHE.set(k, { data, exp: Date.now() + RESOLVED_URL_TTL_MS });
  if (RESOLVED_URL_CACHE.size > 60) {
    const firstKey = RESOLVED_URL_CACHE.keys().next().value;
    if (firstKey) RESOLVED_URL_CACHE.delete(firstKey);
  }
}

function prefetchNextRoomSong() {
  if (!state.room.code || !state.queue.length || state.currentIndex < 0) return;
  const nextIdx = (state.currentIndex + 1) % state.queue.length;
  if (nextIdx === state.currentIndex) return;
  const nextSong = state.queue[nextIdx];
  const q = state.quality || '320k';
  if (!nextSong || getCachedApiUrl(nextSong, q)) return;
  apiUrl(nextSong, q).then((d) => setCachedApiUrl(nextSong, q, d)).catch(() => {});
}

function seekAudioReliably(targetSec) {
  const sec = Number(targetSec);
  if (!Number.isFinite(sec) || sec < 0) return false;
  const applySeek = () => {
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) return false;
    const clamped = Math.min(sec, Math.max(0, audio.duration - 0.5));
    try {
      audio.currentTime = clamped;
      if (els.curTime) els.curTime.textContent = formatTime(clamped);
      if (els.npCurTime) els.npCurTime.textContent = formatTime(clamped);
      if (els.seekBar) {
        const ratio = clamped / audio.duration;
        els.seekBar.value = String(Math.round(ratio * 1000));
        setRangeProgress(els.seekBar, ratio);
      }
      lyricsEngine?.syncNow?.(clamped, true);
      if (clamped > 2) {
        setTimeout(() => {
          if (audio.src && Number.isFinite(audio.duration) && audio.duration > 0 && Math.abs((audio.currentTime || 0) - clamped) > 3 && (audio.currentTime || 0) < 1.5) {
            try { audio.currentTime = clamped; } catch {}
          }
        }, 220);
      }
      return true;
    } catch {
      return false;
    }
  };
  if (Number.isFinite(audio.duration) && audio.duration > 0) {
    return applySeek();
  }
  audio.addEventListener('loadedmetadata', applySeek, { once: true });
  return true;
}

function playResolvedUrl(url, { timeoutMs = 15000, autoPlay = true, initialSeekSec = 0, allowProxyFallback = true } = {}) {
  const host = extractHost(url);
  const preferProxy = Boolean(allowProxyFallback && host && PROXY_PREFERRED_HOSTS.has(host) && !url.startsWith('/api/audio'));
  const directUrl = location.protocol === 'https:' && url.startsWith('http:')
    ? 'https:' + url.slice(5)
    : url;
  const proxyUrl = `/api/audio?url=${encodeURIComponent(url)}`;

  const tryPlay = (playbackUrl) => new Promise((resolve, reject) => {
    let settled = false;
    let playStarted = false;
    const cancel = () => finish(new DOMException('Playback superseded', 'AbortError'));
    const finish = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      audio.removeEventListener('playing', onReady);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('error', onError);
      if (cancelActivePlayback === cancel) cancelActivePlayback = null;
      if (err) reject(err);
      else resolve();
    };
    const startIfNeeded = () => {
      if (!autoPlay || playStarted) return;
      playStarted = true;
      audio.play().catch(finish);
    };
    const onReady = () => finish();
    const onMeta = () => {
      if (initialSeekSec > 0.5 && Number.isFinite(audio.duration) && audio.duration > 0) {
        try {
          audio.currentTime = Math.min(initialSeekSec, Math.max(0, audio.duration - 0.5));
        } catch {}
      }
      if (!autoPlay) finish();
      else startIfNeeded();
    };
    const onCanPlay = () => {
      if (!autoPlay) finish();
      else startIfNeeded();
    };
    const onError = () => finish(new Error('音频链接加载失败'));
    const timer = setTimeout(() => finish(new Error('音频加载超时')), timeoutMs);

    audio.playbackRate = 1.0;
    if (autoPlay) {
      audio.addEventListener('playing', onReady, { once: true });
    }
    audio.addEventListener('loadedmetadata', onMeta, { once: true });
    audio.addEventListener('canplay', onCanPlay, { once: true });
    audio.addEventListener('error', onError, { once: true });
    cancelActivePlayback = cancel;
    audio.src = playbackUrl;
    audio.load();
    if (autoPlay && initialSeekSec <= 0.5) {
      startIfNeeded();
    }
  });

  if (preferProxy) {
    return tryPlay(proxyUrl);
  }

  return tryPlay(directUrl).catch((err) => {
    if (!allowProxyFallback || err?.name === 'AbortError' || err?.name === 'NotAllowedError') {
      throw err;
    }
    if (url.startsWith('/api/audio')) throw err;
    if (host) PROXY_PREFERRED_HOSTS.add(host);
    return tryPlay(proxyUrl);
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
        const cachedData = getCachedApiUrl(song, quality);
        const data = cachedData || await apiUrl(song, quality);
        if (requestId !== playbackRequestId) return false;
        if (!cachedData && data?.url) setCachedApiUrl(song, quality, data);
        const actualQuality = data.quality || quality;
        const actualIdx = qualityCandidates.indexOf(actualQuality);
        if (actualIdx > i) i = actualIdx;
        if (!data.url || attemptedUrls.has(data.url)) continue;
        attemptedUrls.add(data.url);
        candidateLoaded = true;
        const preSeekSec = options.fromRoom && state.room.playback
          ? computeLiveRoomTargetSec(state.room.playback)
          : resumeAt;
        await playResolvedUrl(data.url, {
          autoPlay: options.autoPlay !== false,
          initialSeekSec: preSeekSec,
        });
        if (requestId !== playbackRequestId) return false;
        const liveTargetSec = options.fromRoom && state.room.playback
          ? computeLiveRoomTargetSec(state.room.playback)
          : resumeAt;
        if (liveTargetSec > 0 && Math.abs((audio.currentTime || 0) - liveTargetSec) > 0.6) {
          seekAudioReliably(liveTargetSec);
        }
        if (options.autoPlay === false) {
          audio.pause();
        }
        state.playing = !audio.paused;
        state.room.failedSongKey = '';
        state.room.failedRetryAfterMs = 0;
        pushRecent(song);
        syncQualityBadge(actualQuality);
        updatePlayUI();
        if (!options.fromRoom && !roomApplyingRemote && isRoomOwner()) {
          pushRoomPlayback(`房主切换到了《${song.title}》`, { immediate: true });
        }
        prefetchNextRoomSong();
        const downgraded = actualQuality !== selectedQuality;
        if (!options.fromRoom) {
          toast(
            downgraded
              ? `已自动降级至 ${QUALITY_LABELS[actualQuality] || actualQuality}`
              : `正在播放 · ${QUALITY_LABELS[actualQuality] || actualQuality}`,
            2200
          );
        }
        return true;
      } catch (err) {
        if (err?.name === 'AbortError' || requestId !== playbackRequestId) return false;
        if (err?.name === 'NotAllowedError' && options.fromRoom) {
          state.room.needsAutoplayUnlock = true;
          const liveTargetSec = state.room.playback ? computeLiveRoomTargetSec(state.room.playback) : resumeAt;
          if (liveTargetSec > 0) seekAudioReliably(liveTargetSec);
          updatePlayUI();
          if (state.route.name === 'room') refreshRoomUIOnly();
          toast('浏览器限制了自动播放，请点击“同步播放”', 3600);
          return false;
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
  if (isRoomGuest() && playNow) {
    openGuestPlayConfirmSheet(song, () => {
      leaveRoom({ restoreSnapshot: false, silentNav: true }).then(() => {
        addToQueue(song, true);
      });
    });
    return;
  }
  if (isRoomGuest() && !playNow) {
    orderSongToRoom(song);
    return;
  }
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
    if (isRoomOwner() && !roomApplyingRemote) {
      pushRoomPlayback(`房主加入了《${song.title}》`);
    }
  }
}

function playList(songs, startIndex = 0) {
  if (!Array.isArray(songs) || !songs.length) return;
  if (isRoomGuest()) {
    const target = songs[clamp(startIndex, 0, songs.length - 1)];
    openGuestPlayConfirmSheet(target, () => {
      leaveRoom({ restoreSnapshot: false, silentNav: true }).then(() => {
        playList(songs, startIndex);
      });
    });
    return;
  }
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
  if (isRoomGuest()) {
    if (!audio.src || audio.paused) {
      state.room.guestLocallyPaused = false;
      state.room.needsAutoplayUnlock = false;
      await forceSyncRoom();
      if (audio.src && audio.paused && state.room.playback?.playing) {
        audio.play().then(() => updatePlayUI()).catch(() => {});
      }
    } else {
      state.room.guestLocallyPaused = true;
      audio.pause();
      updatePlayUI();
      toast('已本地暂停，点击“立即同步”可恢复跟听');
    }
    if (state.route.name === 'room') refreshRoomUIOnly();
    return;
  }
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
      if (isRoomOwner() && !roomApplyingRemote) {
        pushRoomPlayback(`房主继续播放`);
      }
    } catch (err) {
      toast(err.message || '播放失败');
    }
  } else {
    audio.pause();
    updatePlayUI();
    if (isRoomOwner() && !roomApplyingRemote) {
      pushRoomPlayback(`房主暂停了播放`);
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
   LISTEN TOGETHER ROOM (Sonify 一起听架构移植版)
   - 广场 / 我的房间 / 房间存活预览
   - 房主控场 & 听众跟听 / 点歌审批
   - Sonify decideSync + EWMA 延迟前瞻补偿 + 幂等 Seek 窗口
   - 入房前播放快照 & 退房自动恢复 / 长按解散 / 听众房外切歌确认
   ========================================================= */
const LT = () => window.SonifyListenTogether;

function isRoomOwner() {
  return Boolean(state.room.code && (state.room.isOwner || state.room.isTempHost));
}

function isTrueRoomOwner() {
  return Boolean(state.room.code && state.room.isOwner);
}

function isRoomGuest() {
  return Boolean(state.room.code && !state.room.isOwner && !state.room.isTempHost);
}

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
      const roleText = state.room.isOwner ? '房主' : (state.room.isTempHost ? '临时主持' : '听众');
      if (els.roomPillText) {
        els.roomPillText.textContent = `${state.room.roomName || state.room.code} · ${roleText} · ${count}人`;
      }
    }
  }
}

function capturePreRoomSnapshot() {
  if (state.room.preRoomSnapshot) return;
  state.room.preRoomSnapshot = {
    queue: state.queue.map((s) => ({ ...s })),
    currentIndex: state.currentIndex,
    positionSec: Number.isFinite(audio.currentTime) ? audio.currentTime : 0,
    playing: Boolean(audio.src && !audio.paused && !audio.ended),
    mode: state.mode,
  };
}

function restorePreRoomSnapshot() {
  const snap = state.room.preRoomSnapshot;
  state.room.preRoomSnapshot = null;
  if (!snap) return;
  roomApplyingRemote = true;
  try {
    state.queue = Array.isArray(snap.queue) ? snap.queue.map((s) => ({ ...s })) : [];
    state.currentIndex = typeof snap.currentIndex === 'number' ? snap.currentIndex : -1;
    state.mode = snap.mode || 'order';
    saveQueue();
    updateModeButton();
    renderSheetQueue();
    if (state.currentIndex >= 0 && state.queue[state.currentIndex]) {
      playCurrent({
        fromRoom: true,
        resumeAt: snap.positionSec || 0,
        autoPlay: Boolean(snap.playing),
      });
    } else {
      audio.pause();
      audio.removeAttribute('src');
      updatePlayUI();
      updateNowPlaying(null);
    }
  } finally {
    roomApplyingRemote = false;
  }
}

function recordServerClock(serverNow, perfStart, perfEnd, localDateStart) {
  if (!Number.isFinite(serverNow)) return;
  const lt = LT();
  if (lt?.recordClockSample) {
    const rtt = lt.recordClockSample(serverNow, perfStart, perfEnd, localDateStart);
    if (rtt != null) state.room.lastRttMs = lt.getMedianRTT() || rtt;
    state.room.hasClockSample = true;
    return;
  }
  const rtt = Math.max(0, Math.min(4000, perfEnd - perfStart));
  state.room.lastRttMs = Math.round(rtt);
  state.room.serverOffsetMs = Math.round(serverNow - (localDateStart + rtt / 2));
  state.room.hasClockSample = true;
}

async function runInitialClockCalibration() {
  const lt = LT();
  if (!lt?.recordClockSample) return;
  for (let i = 0; i < 4; i++) {
    if (!state.room.code) return;
    try {
      const perfStart = performance.now();
      const localDateStart = Date.now();
      const res = await fetch('/api/room?action=ping', { cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (data?.serverNow) {
        recordServerClock(data.serverNow, perfStart, performance.now(), localDateStart);
      }
    } catch {}
    if (i < 3) await new Promise((r) => setTimeout(r, 60));
  }
  updateRoomTelemetryText();
}

async function apiRoomGet(params) {
  const qs = new URLSearchParams(params);
  const perfStart = performance.now();
  const localDateStart = Date.now();
  const res = await fetch(`/api/room?${qs}`, { cache: 'no-store' });
  const data = await res.json().catch(() => null);
  if (data?.serverNow) recordServerClock(data.serverNow, perfStart, performance.now(), localDateStart);
  return { status: res.status, ok: res.ok, data };
}

async function apiRoomPost(payload) {
  const perfStart = performance.now();
  const localDateStart = Date.now();
  const res = await fetch('/api/room', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  const data = await res.json().catch(() => null);
  if (data?.serverNow) recordServerClock(data.serverNow, perfStart, performance.now(), localDateStart);
  if (!data || !res.ok || data.code !== 0) {
    const err = new Error(data?.message || `房间请求失败 (${res.status})`);
    err.status = res.status;
    err.dissolved = Boolean(data?.dissolved || res.status === 410);
    err.needPassword = Boolean(data?.needPassword);
    throw err;
  }
  return data;
}

async function loadSquareRooms({ silent = false } = {}) {
  state.room.squareLoading = !silent;
  if (!silent && state.route.name === 'room' && !state.route.param) renderRoomSquareList();
  try {
    const { ok, data } = await apiRoomGet({ action: 'square' });
    if (ok && data?.code === 0 && Array.isArray(data.rooms)) {
      const dissolved = LT()?.loadDissolvedSet() || new Set();
      state.room.squareRooms = data.rooms.filter((r) => r && r.code && !dissolved.has(r.code));
    }
  } catch {}
  state.room.squareLoading = false;
  if (state.route.name === 'room' && !state.route.param) renderRoomSquareList();
}

function handleRoomDissolved(message = '房主已解散该房间') {
  const code = state.room.code;
  stopRoomPolling();
  if (code) LT()?.markRoomDissolved(code);
  const wasGuest = !state.room.isOwner;
  resetActiveRoomState();
  if (wasGuest) restorePreRoomSnapshot();
  else state.room.preRoomSnapshot = null;
  toast(message, 3200);
  if (state.route.name === 'room') {
    if (location.hash !== '#/room') navigate('#/room');
    else renderRoomPage('');
  }
}

function resetActiveRoomState() {
  state.room.code = '';
  state.room.roomName = '';
  state.room.notice = '';
  state.room.ownerUid = '';
  state.room.ownerName = '';
  state.room.tempHostUid = '';
  state.room.tempHostName = '';
  state.room.hasPassword = false;
  state.room.isOwner = false;
  state.room.isTempHost = false;
  state.room.vote = null;
  state.room.rev = 0;
  state.room.members = [];
  state.room.orders = [];
  state.room.messages = [];
  state.room.playback = null;
  state.room.needsAutoplayUnlock = false;
  state.room.guestLocallyPaused = false;
  state.room.lastSeekKey = '';
  state.room.lastSeekAtMs = 0;
  state.room.driftSamples = [];
  LT()?.resetClockSync?.();
  updateRoomBadges();
}

function computeLiveRoomTargetSec(pb) {
  if (!pb) return 0;
  const lt = LT();
  const estServerNow = lt?.getServerTime ? lt.getServerTime() : (Date.now() + (state.room.serverOffsetMs || 0));
  const projectedMs = lt?.projectRemotePosition
    ? lt.projectRemotePosition(pb, estServerNow)
    : Math.max(0, Number(pb.positionMs) || 0) + (pb.playing ? Math.max(0, estServerNow - (pb.updatedAtMs || estServerNow)) : 0);
  const leadMs = pb.playing && lt?.seekLatencyLeadMs ? lt.seekLatencyLeadMs(state.room.seekLatencyEwmaMs) : 0;
  return Math.max(0, (projectedMs + leadMs) / 1000);
}

function maybeAnchorHostPlayback(serverNow) {
  if (!isRoomOwner() || roomApplyingRemote || playbackBusy) return;
  const pb = state.room.playback;
  const curSong = state.queue[state.currentIndex] || null;
  if (!curSong || !audio.src) return;
  const localPlaying = Boolean(!audio.paused && !audio.ended);
  const localPosMs = Math.round((Number.isFinite(audio.currentTime) ? audio.currentTime : 0) * 1000);
  const now = Date.now();
  if (!pb) {
    pushRoomPlayback('');
    return;
  }
  const pbSong = pb.queue?.[pb.currentIndex] || null;
  const songChanged = !pbSong || songKey(pbSong) !== songKey(curSong);
  const playChanged = Boolean(pb.playing) !== localPlaying;
  const projectedMs = LT()?.projectRemotePosition ? LT().projectRemotePosition(pb, serverNow) : (pb.positionMs || 0);
  const drifted = Math.abs(localPosMs - projectedMs) > 1600;
  const staleAnchor = localPlaying && (now - (state.room.lastHostAnchorAt || 0) > 10000);
  if (songChanged || playChanged || drifted || staleAnchor) {
    pushRoomPlayback('');
  }
}

function syncGuestToPlayback(pb, serverNow = Date.now(), { forceSync = false } = {}) {
  if (!pb) return { targetSec: 0, action: 'NONE' };
  roomApplyingRemote = true;
  try {
    const nextQueue = Array.isArray(pb.queue) ? pb.queue : [];
    const nextIndex = typeof pb.currentIndex === 'number' ? pb.currentIndex : -1;
    const prevSong = state.queue[state.currentIndex] || null;
    const hasLoadedAudio = Boolean(audio.src);
    const localSongKey = hasLoadedAudio && prevSong ? songKey(prevSong) : '';
    const localPlaying = Boolean(audio.src && !audio.paused && !audio.ended);
    const localPositionMs = Math.round((Number.isFinite(audio.currentTime) ? audio.currentTime : 0) * 1000);

    state.queue = nextQueue.map((s) => ({ ...s }));
    state.currentIndex = nextIndex;
    saveQueue();
    renderSheetQueue();

    if (nextIndex < 0 || !nextQueue[nextIndex]) {
      audio.pause();
      audio.removeAttribute('src');
      updatePlayUI();
      updateNowPlaying(null);
      return { targetSec: 0, action: 'EMPTY' };
    }

    const remoteSong = nextQueue[nextIndex];
    const remoteKey = songKey(remoteSong);
    if (!forceSync && state.room.failedSongKey === remoteKey && Date.now() < (state.room.failedRetryAfterMs || 0)) {
      return { targetSec: 0, action: 'COOLDOWN' };
    }
    if (forceSync) {
      state.room.failedSongKey = '';
      state.room.failedRetryAfterMs = 0;
    }

    const lt = LT();
    const estNow = lt?.getServerTime ? lt.getServerTime() : serverNow;
    const projectedMs = lt?.projectRemotePosition
      ? lt.projectRemotePosition(pb, estNow)
      : Math.max(0, Number(pb.positionMs) || 0) + (pb.playing ? Math.max(0, estNow - (pb.updatedAtMs || estNow)) : 0);
    const leadMs = pb.playing && lt?.seekLatencyLeadMs ? lt.seekLatencyLeadMs(state.room.seekLatencyEwmaMs) : 0;
    const targetMs = Math.max(0, projectedMs + leadMs);
    const durationReady = Number.isFinite(audio.duration) && audio.duration > 0;
    const safeTargetSec = (ms) => {
      const sec = Math.max(0, (Number(ms) || 0) / 1000);
      return durationReady ? Math.min(sec, Math.max(0, audio.duration - 0.5)) : sec;
    };

    // 3-sample sliding median drift filter (from Yueby/music-together playbackSync.ts)
    let smoothedDriftMs = null;
    if (!forceSync && pb.playing && localPlaying && localSongKey === remoteKey) {
      const rawDrift = projectedMs - localPositionMs;
      state.room.driftSamples.push(rawDrift);
      if (state.room.driftSamples.length > 3) state.room.driftSamples.shift();
      smoothedDriftMs = lt?.medianDrift ? lt.medianDrift(state.room.driftSamples) : rawDrift;
    } else {
      state.room.driftSamples = [];
    }

    const decision = lt?.decideSync
      ? lt.decideSync({
          localSongKey,
          localPlaying,
          localPositionMs,
          remote: pb,
          nowMs: estNow,
          guestLocallyPaused: state.room.guestLocallyPaused,
          force: forceSync,
          smoothedDriftMs,
        })
      : {
          action: localSongKey === remoteKey ? (pb.playing ? 'RESUME' : 'PAUSE') : 'SWITCH_SONG',
          targetPositionMs: projectedMs,
        };

    if (decision.action === 'SWITCH_SONG' || !hasLoadedAudio) {
      const startedAt = performance.now();
      const pending = Promise.resolve(playCurrent({
        fromRoom: true,
        resumeAt: targetMs / 1000,
        autoPlay: Boolean(pb.playing),
      })).then((ok) => {
        if (ok) {
          if (lt?.updateSeekLatencyEwma) {
            state.room.seekLatencyEwmaMs = lt.updateSeekLatencyEwma(
              state.room.seekLatencyEwmaMs,
              performance.now() - startedAt
            );
          }
        } else if (!state.room.needsAutoplayUnlock) {
          state.room.failedSongKey = remoteKey;
          state.room.failedRetryAfterMs = Date.now() + 15000;
        }
        return Boolean(ok);
      }).catch(() => {
        state.room.failedSongKey = remoteKey;
        state.room.failedRetryAfterMs = Date.now() + 15000;
        return false;
      });
      return { targetSec: targetMs / 1000, action: 'SWITCH_SONG', pending };
    }

    const driftMs = Math.abs(targetMs - localPositionMs);
    const seekThreshold = forceSync ? 350 : 1200;

    if (decision.action === 'RESUME') {
      if (durationReady && driftMs > seekThreshold) {
        seekAudioReliably(safeTargetSec(targetMs));
      }
      const pending = audio.play().then(() => {
        state.room.needsAutoplayUnlock = false;
        updatePlayUI();
        return true;
      }).catch(() => {
        state.room.needsAutoplayUnlock = true;
        updatePlayUI();
        if (state.route.name === 'room') refreshRoomUIOnly();
        return false;
      });
      return { targetSec: safeTargetSec(targetMs), action: 'RESUME', pending };
    }

    if (decision.action === 'PAUSE') {
      audio.playbackRate = 1.0;
      if (durationReady && driftMs > seekThreshold) {
        seekAudioReliably(safeTargetSec(targetMs));
      }
      audio.pause();
      updatePlayUI();
      state.room.lastDriftMs = 0;
      state.room.syncModeLabel = '房主已暂停';
      updateRoomTelemetryText();
      return { targetSec: safeTargetSec(targetMs), action: 'PAUSE' };
    }

    if (decision.action === 'RATE_NUDGE' && !forceSync) {
      const rate = decision.rate || 1.0;
      if (Math.abs((audio.playbackRate || 1.0) - rate) > 0.005) {
        audio.playbackRate = rate;
      }
      const signed = Math.round(decision.driftMs || 0);
      state.room.lastDriftMs = signed;
      state.room.syncModeLabel = `平滑追齐中 (${signed >= 0 ? '+' : ''}${(signed / 1000).toFixed(1)}s)`;
      updateRoomTelemetryText();
      return { targetSec: safeTargetSec(targetMs), action: 'RATE_NUDGE' };
    }

    if (decision.action === 'SEEK' || (forceSync && driftMs > 350)) {
      audio.playbackRate = 1.0;
      if (!durationReady) {
        const pending = Promise.resolve(playCurrent({
          fromRoom: true,
          resumeAt: targetMs / 1000,
          autoPlay: Boolean(pb.playing),
        })).then((ok) => Boolean(ok)).catch(() => false);
        return { targetSec: targetMs / 1000, action: 'SEEK', pending };
      } else {
        const seekKey = lt?.buildSeekKey
          ? lt.buildSeekKey(state.room.code, remoteKey, pb.updatedAtMs || 0, targetMs)
          : `${state.room.code}:${Math.round(targetMs)}`;
        const canSeek = forceSync || (lt?.shouldApplyRemoteSeek
          ? lt.shouldApplyRemoteSeek({
              targetMs,
              playbackReady: durationReady,
              seekKey,
              lastSeekKey: state.room.lastSeekKey,
              nowMs: Date.now(),
              lastSeekAtMs: state.room.lastSeekAtMs,
            })
          : true);
        if (canSeek) {
          const t0 = performance.now();
          seekAudioReliably(safeTargetSec(targetMs));
          state.room.lastSeekKey = seekKey;
          state.room.lastSeekAtMs = Date.now();
          if (lt?.updateSeekLatencyEwma) {
            state.room.seekLatencyEwmaMs = lt.updateSeekLatencyEwma(
              state.room.seekLatencyEwmaMs,
              performance.now() - t0
            );
          }
        }
      }
      state.room.lastDriftMs = 0;
      state.room.syncModeLabel = '已校准';
      updateRoomTelemetryText();
      return { targetSec: safeTargetSec(targetMs), action: 'SEEK' };
    }

    // Settled within tolerance: restore normal 1.0x speed
    const settledDrift = Math.round(decision.driftMs || 0);
    if (audio.playbackRate !== 1.0 && Math.abs(settledDrift) <= (lt?.RATE_NUDGE_SETTLE_MS || 150)) {
      audio.playbackRate = 1.0;
    }
    state.room.lastDriftMs = settledDrift;
    state.room.syncModeLabel = pb.playing
      ? `已同步 · 误差 ${(Math.abs(settledDrift) / 1000).toFixed(1)}s`
      : '已同步 · 暂停中';
    updateRoomTelemetryText();
    return { targetSec: safeTargetSec(targetMs), action: 'NONE' };
  } finally {
    roomApplyingRemote = false;
  }
}

function updateRoomTelemetryText() {
  const statusEl = $('#roomSyncTelemetry');
  const rttEl = $('#roomSyncRtt');
  if (!state.room.code) return;
  if (statusEl) {
    if (isRoomOwner()) {
      statusEl.textContent = '房主控场 · 实时广播';
    } else {
      statusEl.textContent = state.room.guestLocallyPaused
        ? '本地已暂停'
        : (state.room.syncModeLabel || '跟听同步中');
    }
  }
  if (rttEl) {
    rttEl.textContent = state.room.lastRttMs ? `RTT ${state.room.lastRttMs}ms` : '';
  }
}

let roomPollInFlight = false;

async function pollRoomOnce() {
  if (!state.room.code || roomPollInFlight) return;
  roomPollInFlight = true;
  try {
    const { status, data } = await apiRoomGet({
      code: state.room.code,
      uid: state.room.uid,
      name: state.room.name,
      since: String(state.room.rev || 0),
    });
    if (status === 410 || data?.dissolved) {
      handleRoomDissolved(data?.message || '房主已解散该房间');
      return;
    }
    if (status === 404) {
      handleRoomDissolved('一起听房间已过期或已关闭');
      return;
    }
    if (data?.code === 0 && !data.unchanged && data.room) {
      if ((data.room.rev || 0) >= (state.room.rev || 0)) {
        applyRemoteRoom(data.room, data.serverNow);
      }
    } else if (data?.code === 0 && data.unchanged) {
      if (isRoomOwner()) {
        maybeAnchorHostPlayback(data.serverNow || Date.now());
        updateRoomTelemetryText();
      } else if (state.room.playback && !playbackBusy) {
        syncGuestToPlayback(state.room.playback, data.serverNow || Date.now(), { forceSync: false });
      }
    }
  } catch {} finally {
    roomPollInFlight = false;
  }
}

function scheduleNextRoomPoll() {
  if (roomPollTimer) clearTimeout(roomPollTimer);
  if (!state.room.code) return;
  const delayMs = document.hidden ? 5000 : 1400;
  roomPollTimer = setTimeout(async () => {
    await pollRoomOnce();
    if (state.room.code) scheduleNextRoomPoll();
  }, delayMs);
}

function startRoomPolling() {
  stopRoomPolling();
  scheduleNextRoomPoll();
}

function stopRoomPolling() {
  if (roomPollTimer) clearTimeout(roomPollTimer);
  roomPollTimer = null;
  audio.playbackRate = 1.0;
}

function pushRoomPlayback(eventText = '', { immediate = false } = {}) {
  if (!isRoomOwner() || roomApplyingRemote) return;
  clearTimeout(roomSyncTimer);
  const runSync = async () => {
    if (!isRoomOwner() || roomApplyingRemote) return;
    try {
      const data = await apiRoomPost({
        action: 'sync',
        code: state.room.code,
        uid: state.room.uid,
        name: state.room.name,
        eventText,
        queue: state.queue,
        currentIndex: state.currentIndex,
        positionMs: Math.round((Number.isFinite(audio.currentTime) ? audio.currentTime : 0) * 1000),
        playing: Boolean(audio.src && !audio.paused && !audio.ended),
        playMode: state.mode,
      });
      if (data?.room) {
        state.room.lastHostAnchorAt = Date.now();
        state.room.rev = data.room.rev;
        state.room.members = data.room.members || [];
        state.room.orders = data.room.orders || [];
        state.room.messages = data.room.messages || [];
        state.room.playback = data.room.playback;
        if (data.brief) LT()?.saveMyRoomBrief(data.brief, true);
        updateRoomBadges();
        if (state.route.name === 'room' && state.route.param === state.room.code) refreshRoomUIOnly();
      }
    } catch {}
  };
  if (immediate) runSync();
  else roomSyncTimer = setTimeout(runSync, 90);
}

async function forceSyncRoom() {
  if (!state.room.code) return;
  try {
    const { status, data } = await apiRoomGet({
      code: state.room.code,
      uid: state.room.uid,
      name: state.room.name,
      since: '0',
    });
    if (status === 410 || data?.dissolved) {
      handleRoomDissolved(data?.message || '房主已解散该房间');
      return;
    }
    if (status === 404) {
      handleRoomDissolved('一起听房间已过期或已关闭');
      return;
    }
    if (data?.code === 0 && data.room) {
      state.room.guestLocallyPaused = false;
      const res = applyRemoteRoom(data.room, data.serverNow, { forceSync: true });
      const hasTrack =
        Array.isArray(data.room.playback?.queue) &&
        data.room.playback.currentIndex >= 0 &&
        Boolean(data.room.playback.queue[data.room.playback.currentIndex]);
      if (!hasTrack) {
        toast('已连接房间，等待房主放歌', 1800);
        return;
      }
      if (res?.pending) {
        const ok = await res.pending;
        if (ok) {
          const liveSec = Number.isFinite(audio.currentTime) ? audio.currentTime : (res.targetSec || 0);
          toast(`已校准至房主进度 ${formatTime(liveSec)}`, 2000);
        }
      } else {
        const liveSec = Number.isFinite(audio.currentTime) && audio.src ? audio.currentTime : (res?.targetSec || 0);
        toast(`已校准至房主进度 ${formatTime(liveSec)}`, 2000);
      }
      return;
    }
    toast(data?.message || '同步失败，请稍后重试');
  } catch (err) {
    console.error('[ListenTogether] forceSyncRoom failed:', err);
    toast(`同步失败：${err?.message || '请稍后重试'}`);
  }
}

function applyRemoteRoom(room, serverNow = Date.now(), { forceSync = false, skipPlayback = false } = {}) {
  state.room.code = room.code;
  state.room.roomName = room.name || `${room.ownerName || '听友'}的房间`;
  state.room.notice = room.notice || '';
  state.room.privacy = room.privacy ?? 1;
  state.room.hasPassword = Boolean(room.hasPassword);
  state.room.capacity = room.capacity || 20;
  state.room.ownerUid = room.ownerUid || '';
  state.room.ownerName = room.ownerName || '房主';
  state.room.tempHostUid = room.tempHostUid || '';
  state.room.tempHostName = room.tempHostName || '';
  state.room.isOwner = room.ownerUid === state.room.uid;
  state.room.isTempHost = !state.room.isOwner && Boolean(room.tempHostUid && room.tempHostUid === state.room.uid);
  state.room.vote = room.vote || null;
  state.room.rev = room.rev || 0;
  state.room.members = Array.isArray(room.members) ? room.members : [];
  state.room.orders = Array.isArray(room.orders) ? room.orders : [];
  state.room.messages = Array.isArray(room.messages) ? room.messages : [];
  state.room.playback = room.playback || null;
  updateRoomBadges();

  const curSong = room.playback?.queue?.[room.playback?.currentIndex] || null;
  LT()?.saveMyRoomBrief({
    code: room.code,
    name: state.room.roomName,
    notice: state.room.notice,
    privacy: state.room.privacy,
    hasPassword: state.room.hasPassword,
    capacity: state.room.capacity,
    ownerUid: state.room.ownerUid,
    ownerName: state.room.ownerName,
    memberCount: state.room.members.length,
    currentSongName: curSong?.title || '',
    currentArtistName: curSong?.artist || '',
    currentCover: curSong?.artwork || '',
    playing: Boolean(room.playback?.playing),
    updatedAt: room.updatedAt || serverNow,
  }, state.room.isOwner);

  let syncResult = null;
  const pb = room.playback;
  const shouldFollow = !skipPlayback && pb && (!isRoomOwner() || forceSync);
  if (shouldFollow) {
    syncResult = syncGuestToPlayback(pb, serverNow, { forceSync });
  }

  if (state.route.name === 'room') {
    if (state.route.param === state.room.code) refreshRoomUIOnly();
    else renderRoomPage('');
  }
  return syncResult;
}

async function createRoomWithOptions({ roomName, notice, password = '', privacy, capacity }) {
  try {
    toast('正在创建一起听房间...', 0);
    const data = await apiRoomPost({
      action: 'create',
      uid: state.room.uid,
      name: state.room.name,
      roomName,
      notice,
      password,
      privacy,
      capacity,
      queue: state.queue,
      currentIndex: state.currentIndex,
      positionMs: Math.round((Number.isFinite(audio.currentTime) ? audio.currentTime : 0) * 1000),
      playing: Boolean(audio.src && !audio.paused),
      playMode: state.mode,
    });
    closeLtModal();
    applyRemoteRoom(data.room, data.serverNow, { skipPlayback: true });
    runInitialClockCalibration();
    startRoomPolling();
    toast(`房间「${data.room.name}」已创建（房号 ${data.room.code}）`);
    navigate(`#/room/${data.room.code}`);
  } catch (err) {
    toast(err.message || '创建房间失败');
  }
}

async function joinRoomByCode(rawCode, password = '') {
  const code = String(rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (code.length < 4) {
    toast('请输入 6 位房间号');
    return;
  }
  try {
    toast(`正在加入房间 ${code}...`, 0);
    if (!state.room.code) capturePreRoomSnapshot();
    const data = await apiRoomPost({
      action: 'join',
      code,
      uid: state.room.uid,
      name: state.room.name,
      password,
    });
    closeLtModal();
    const isOwnerRejoin = data.room.ownerUid === state.room.uid;
    if (isOwnerRejoin) state.room.preRoomSnapshot = null;
    applyRemoteRoom(data.room, data.serverNow, { forceSync: !isOwnerRejoin || !audio.src });
    runInitialClockCalibration();
    startRoomPolling();
    toast(isOwnerRejoin ? `已回到你的房间「${data.room.name}」` : `已加入「${data.room.name}」`);
    if (location.hash !== `#/room/${data.room.code}`) navigate(`#/room/${data.room.code}`);
    else renderRoomPage(data.room.code);
  } catch (err) {
    if (err.needPassword) {
      state.room.preRoomSnapshot = null;
      toast(err.message || '该房间需要密码');
      if (state.route.name === 'room' && state.route.param) navigate('#/room');
      openRoomPreviewSheet(code);
      return;
    }
    if (err.dissolved) LT()?.markRoomDissolved(code);
    state.room.preRoomSnapshot = null;
    toast(err.message || '加入房间失败');
    if (state.route.name === 'room') renderRoomPage('');
  }
}

async function voteSkipRoom() {
  if (!state.room.code) return;
  try {
    const data = await apiRoomPost({
      action: 'vote_skip',
      code: state.room.code,
      uid: state.room.uid,
      name: state.room.name,
    });
    if (data?.room) {
      applyRemoteRoom(data.room, data.serverNow, { forceSync: Boolean(data.passed) });
      toast(data.passed ? '投票通过，正在切换下一首' : '已投赞成票，等待其他成员表态');
    }
  } catch (err) {
    toast(err.message || '投票失败');
  }
}

function openAudioLatencySheet() {
  const lt = LT();
  const cur = lt?.getAudioLatencyOffsetMs ? lt.getAudioLatencyOffsetMs() : 0;
  const sheet = openLtModal(
    `<div class="lt-sheet-head"><h3>音频输出延迟微调</h3><button type="button" class="lt-sheet-close" aria-label="关闭">✕</button></div>` +
    `<div class="lt-sheet-body">` +
      `<p style="margin:0;font-size:0.88rem;color:var(--ink-secondary)">使用蓝牙耳机 / AirPods 收听时，可适当增加前瞻补偿（正值提前播放），让鼓点与房主严格对齐。</p>` +
      `<div class="lt-field">` +
        `<label>当前补偿：<strong id="ltLatVal" style="color:var(--ink)">${cur >= 0 ? '+' : ''}${cur} ms</strong></label>` +
        `<input type="range" id="ltLatRange" min="-300" max="500" step="10" value="${cur}" style="padding:0;height:auto;border:0;background:transparent" />` +
      `</div>` +
      `<div class="lt-choice-row">` +
        `<button type="button" class="lt-choice-btn ${cur === 0 ? 'is-active' : ''}" data-lat="0">有线 0ms</button>` +
        `<button type="button" class="lt-choice-btn ${cur === 150 ? 'is-active' : ''}" data-lat="150">蓝牙 +150ms</button>` +
        `<button type="button" class="lt-choice-btn ${cur === 250 ? 'is-active' : ''}" data-lat="250">AirPods +250ms</button>` +
      `</div>` +
      `<div class="lt-sheet-actions-row">` +
        `<button type="button" class="btn-ink" id="ltLatDone">保存并校准</button>` +
      `</div>` +
    `</div>`
  );
  if (!sheet) return;
  const range = sheet.querySelector('#ltLatRange');
  const valEl = sheet.querySelector('#ltLatVal');
  const setVal = (v) => {
    const n = lt?.setAudioLatencyOffsetMs ? lt.setAudioLatencyOffsetMs(v) : Number(v);
    if (range) range.value = String(n);
    if (valEl) valEl.textContent = `${n >= 0 ? '+' : ''}${n} ms`;
    sheet.querySelectorAll('[data-lat]').forEach((b) => b.classList.toggle('is-active', Number(b.dataset.lat) === n));
  };
  range?.addEventListener('input', () => setVal(range.value));
  sheet.querySelectorAll('[data-lat]').forEach((b) => b.addEventListener('click', () => setVal(b.dataset.lat)));
  sheet.querySelector('#ltLatDone')?.addEventListener('click', () => {
    closeLtModal();
    if (isRoomGuest()) forceSyncRoom();
    else toast('音频延迟补偿已保存');
  });
}

async function leaveRoom({ restoreSnapshot = true, silentNav = false } = {}) {
  const code = state.room.code;
  const wasGuest = !state.room.isOwner;
  stopRoomPolling();
  resetActiveRoomState();
  if (code) {
    apiRoomPost({ action: 'leave', code, uid: state.room.uid, name: state.room.name }).catch(() => {});
  }
  if (wasGuest && restoreSnapshot) {
    restorePreRoomSnapshot();
    toast('已退出房间，并恢复入房前播放');
  } else {
    state.room.preRoomSnapshot = null;
    if (!silentNav) toast('已退出一起听房间');
  }
  if (!silentNav) {
    if (location.hash !== '#/room') navigate('#/room');
    else renderRoomPage('');
  }
}

async function dismissRoom() {
  const code = state.room.code;
  if (!code || !state.room.isOwner) return;
  try {
    await apiRoomPost({ action: 'dismiss', code, uid: state.room.uid, name: state.room.name });
  } catch {}
  stopRoomPolling();
  LT()?.markRoomDissolved(code);
  resetActiveRoomState();
  state.room.preRoomSnapshot = null;
  toast('已解散房间');
  navigate('#/room');
}

async function orderSongToRoom(song) {
  if (!state.room.code || !song) return;
  try {
    const data = await apiRoomPost({
      action: 'order_song',
      code: state.room.code,
      uid: state.room.uid,
      name: state.room.name,
      song,
    });
    if (data.duplicate) {
      toast(`《${song.title}》已在点歌队列中`);
    } else {
      toast(`已向房主点播《${song.title}》`);
    }
    if (data.room) applyRemoteRoom(data.room, data.serverNow, { skipPlayback: true });
  } catch (err) {
    toast(err.message || '点歌失败');
  }
}

async function approveOrderSong(orderId, playNow = false) {
  if (!isRoomOwner()) return;
  try {
    const data = await apiRoomPost({
      action: 'approve_order',
      code: state.room.code,
      uid: state.room.uid,
      name: state.room.name,
      orderId,
      playNow,
    });
    if (data.room) {
      state.queue = (data.room.playback?.queue || []).map((s) => ({ ...s }));
      saveQueue();
      renderSheetQueue();
      applyRemoteRoom(data.room, data.serverNow, { skipPlayback: true });
      if (data.playNow && typeof data.targetIndex === 'number' && data.targetIndex >= 0) {
        state.currentIndex = data.targetIndex;
        saveQueue();
        playCurrent();
      }
      toast(`已将《${data.approvedSong?.title || '歌曲'}》加入房间歌单`);
    }
  } catch (err) {
    toast(err.message || '操作失败');
  }
}

async function rejectOrderSong(orderId) {
  if (!state.room.code) return;
  try {
    const data = await apiRoomPost({
      action: 'reject_order',
      code: state.room.code,
      uid: state.room.uid,
      name: state.room.name,
      orderId,
    });
    if (data.room) applyRemoteRoom(data.room, data.serverNow, { skipPlayback: true });
  } catch (err) {
    toast(err.message || '移除失败');
  }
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

/* ---------- Sonify Modal Sheets ---------- */
function closeLtModal() {
  if (!els.ltModalRoot) return;
  els.ltModalRoot.hidden = true;
  els.ltModalRoot.innerHTML = '';
}

function openLtModal(innerHtml, { wide = false } = {}) {
  if (!els.ltModalRoot) return null;
  els.ltModalRoot.innerHTML = `<div class="lt-sheet ${wide ? 'is-wide' : ''}" role="dialog" aria-modal="true">${innerHtml}</div>`;
  els.ltModalRoot.hidden = false;
  els.ltModalRoot.onclick = (e) => {
    if (e.target === els.ltModalRoot) closeLtModal();
  };
  els.ltModalRoot.querySelector('.lt-sheet-close')?.addEventListener('click', closeLtModal);
  return els.ltModalRoot.querySelector('.lt-sheet');
}

function openCreateRoomSheet() {
  const sheet = openLtModal(
    `<div class="lt-sheet-head"><h3>创建一起听房间</h3><button type="button" class="lt-sheet-close" aria-label="关闭">✕</button></div>` +
    `<form class="lt-sheet-body" id="ltCreateForm">` +
      `<div class="lt-field"><label>房间名称</label><input type="text" id="ltCreateName" maxlength="36" value="${esc(state.room.name)}的一起听" placeholder="给房间起个名字" required /></div>` +
      `<div class="lt-field"><label>房间公告（选填）</label><input type="text" id="ltCreateNotice" maxlength="80" placeholder="例如：深夜黑胶循环，欢迎点歌" /></div>` +
      `<div class="lt-field"><label>房间密码（选填，留空则公开自由进入）</label><input type="password" id="ltCreatePwd" maxlength="24" placeholder="留空表示不设密码" autocomplete="new-password" /></div>` +
      `<div class="lt-field"><label>可见性</label>` +
        `<div class="lt-choice-row" id="ltPrivacyGroup">` +
          `<button type="button" class="lt-choice-btn is-active" data-val="1">公开（展示在广场）</button>` +
          `<button type="button" class="lt-choice-btn" data-val="2">私密（仅房号/链接进入）</button>` +
        `</div>` +
      `</div>` +
      `<div class="lt-field"><label>人数上限</label>` +
        `<div class="lt-choice-row" id="ltCapGroup">` +
          `<button type="button" class="lt-choice-btn" data-val="5">5 人</button>` +
          `<button type="button" class="lt-choice-btn is-active" data-val="20">20 人</button>` +
          `<button type="button" class="lt-choice-btn" data-val="50">50 人</button>` +
        `</div>` +
      `</div>` +
      `<div class="lt-sheet-actions-row">` +
        `<button type="button" class="btn-paper" id="ltCreateCancel">取消</button>` +
        `<button type="submit" class="btn-ink">立即创建</button>` +
      `</div>` +
    `</form>`
  );
  if (!sheet) return;
  let privacy = 1;
  let capacity = 20;
  sheet.querySelectorAll('#ltPrivacyGroup .lt-choice-btn').forEach((b) => {
    b.addEventListener('click', () => {
      privacy = Number(b.dataset.val);
      sheet.querySelectorAll('#ltPrivacyGroup .lt-choice-btn').forEach((x) => x.classList.toggle('is-active', x === b));
    });
  });
  sheet.querySelectorAll('#ltCapGroup .lt-choice-btn').forEach((b) => {
    b.addEventListener('click', () => {
      capacity = Number(b.dataset.val);
      sheet.querySelectorAll('#ltCapGroup .lt-choice-btn').forEach((x) => x.classList.toggle('is-active', x === b));
    });
  });
  sheet.querySelector('#ltCreateCancel')?.addEventListener('click', closeLtModal);
  sheet.querySelector('#ltCreateForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    createRoomWithOptions({
      roomName: sheet.querySelector('#ltCreateName')?.value || '',
      notice: sheet.querySelector('#ltCreateNotice')?.value || '',
      password: sheet.querySelector('#ltCreatePwd')?.value || '',
      privacy,
      capacity,
    });
  });
}

function openJoinRoomSheet() {
  const sheet = openLtModal(
    `<div class="lt-sheet-head"><h3>输入房号加入</h3><button type="button" class="lt-sheet-close" aria-label="关闭">✕</button></div>` +
    `<form class="lt-sheet-body" id="ltJoinForm">` +
      `<div class="lt-field"><label>6 位房间号</label>` +
        `<div style="display:flex;gap:8px">` +
          `<input type="text" id="ltJoinCode" maxlength="8" placeholder="例如 A7K9M2" style="flex:1;font-family:var(--font-mono);letter-spacing:0.16em;text-transform:uppercase" autocomplete="off" required />` +
          `<button type="button" class="btn-paper" id="ltPasteCode">粘贴</button>` +
        `</div>` +
      `</div>` +
      `<div class="lt-sheet-actions-row">` +
        `<button type="button" class="btn-paper" id="ltJoinCancel">取消</button>` +
        `<button type="submit" class="btn-ink">预览并加入</button>` +
      `</div>` +
    `</form>`
  );
  if (!sheet) return;
  const input = sheet.querySelector('#ltJoinCode');
  input?.focus();
  sheet.querySelector('#ltJoinCancel')?.addEventListener('click', closeLtModal);
  sheet.querySelector('#ltPasteCode')?.addEventListener('click', async () => {
    try {
      const txt = await navigator.clipboard.readText();
      const m = txt.match(/room\/([A-Za-z0-9]{4,8})/i) || txt.match(/([A-Za-z0-9]{6})/);
      if (m && input) input.value = m[1].toUpperCase();
    } catch {
      toast('无法读取剪贴板，请手动输入');
    }
  });
  sheet.querySelector('#ltJoinForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = (input?.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (code.length < 4) { toast('请输入有效的房间号'); return; }
    openRoomPreviewSheet(code);
  });
}

async function openRoomPreviewSheet(code) {
  const sheet = openLtModal(
    `<div class="lt-sheet-head"><h3>房间预览 · ${esc(code)}</h3><button type="button" class="lt-sheet-close" aria-label="关闭">✕</button></div>` +
    `<div class="lt-sheet-body" id="ltPreviewBody"><p style="color:var(--ink-secondary);margin:8px 0">正在校验房间状态...</p></div>`
  );
  if (!sheet) return;
  const body = sheet.querySelector('#ltPreviewBody');
  try {
    const { ok, data } = await apiRoomGet({ action: 'preview', code });
    if (!ok || !data || data.dissolved || !data.alive) {
      LT()?.markRoomDissolved(code);
      body.innerHTML =
        `<p style="margin:4px 0;color:var(--ink-secondary)">该房间不存在或已被房主解散。</p>` +
        `<div class="lt-sheet-actions-row"><button type="button" class="btn-paper" id="ltPreviewClose">知道了</button></div>`;
      body.querySelector('#ltPreviewClose')?.addEventListener('click', () => {
        closeLtModal();
        if (state.route.name === 'room' && !state.route.param) renderRoomPage('');
      });
      return;
    }
    const b = data.brief;
    const members = Array.isArray(data.members) ? data.members : [];
    const cover = b.currentCover ? hdCoverUrl(b.currentCover, 300) : PLACEHOLDER_COVER;
    const needPwd = Boolean(b.hasPassword && b.ownerUid !== state.room.uid && state.room.code !== b.code);
    body.innerHTML =
      `<div class="lt-room-card-top">` +
        `<img class="lt-room-cover" src="${esc(cover)}" alt="" />` +
        `<div class="lt-room-info">` +
          `<h3>${esc(b.name)}${b.hasPassword ? ' · 加密' : ''}</h3>` +
          `<p>房主：${esc(b.ownerName)} · 房号 ${esc(b.code)} · ${b.memberCount}/${b.capacity} 人</p>` +
          `<p>${esc(b.currentSongName ? `正在播放：${b.currentSongName} — ${b.currentArtistName}` : '暂无正在播放的歌曲')}</p>` +
        `</div>` +
      `</div>` +
      (b.notice ? `<p style="margin:0;font-size:0.86rem;color:var(--ink-secondary);padding:10px 12px;border-radius:10px;background:var(--canvas)">公告：${esc(b.notice)}</p>` : '') +
      (needPwd ? `<div class="lt-field"><label>房间密码</label><input type="password" id="ltPreviewPwd" maxlength="24" placeholder="输入房间密码后加入" autocomplete="off" /></div>` : '') +
      `<div class="room-members">${members.map((m) =>
        `<div class="member-chip"><span class="member-avatar" style="background:${esc(m.color || '#E04F16')}">${esc((m.name || '听')[0].toUpperCase())}</span><span>${esc(m.name)}</span>${m.uid === b.ownerUid ? '<span class="member-me">房主</span>' : ''}</div>`
      ).join('') || '<span style="font-size:0.82rem;color:var(--ink-tertiary)">当前房间暂时无人在线</span>'}</div>` +
      `<div class="lt-sheet-actions-row">` +
        `<button type="button" class="btn-paper" id="ltPreviewCancel">取消</button>` +
        `<button type="button" class="btn-ink" id="ltPreviewJoin">${state.room.code === b.code ? '回到房间' : '加入一起听'}</button>` +
      `</div>`;
    body.querySelector('#ltPreviewCancel')?.addEventListener('click', closeLtModal);
    body.querySelector('#ltPreviewJoin')?.addEventListener('click', () => {
      if (state.room.code === b.code) {
        closeLtModal();
        navigate(`#/room/${b.code}`);
      } else {
        const pwd = body.querySelector('#ltPreviewPwd')?.value || '';
        joinRoomByCode(b.code, pwd);
      }
    });
  } catch {
    body.innerHTML = `<p style="color:var(--ink-secondary)">获取房间信息失败，请稍后重试。</p>`;
  }
}

function openRoomSongPickerSheet() {
  if (!state.room.code) return;
  const owner = isRoomOwner();
  const sheet = openLtModal(
    `<div class="lt-sheet-head"><h3>${owner ? '房主选歌加入歌单' : '向房主点歌'}</h3><button type="button" class="lt-sheet-close" aria-label="关闭">✕</button></div>` +
    `<div class="lt-sheet-body">` +
      `<form id="ltPickerForm" style="display:flex;gap:8px;flex-wrap:wrap">` +
        `<select id="ltPickerSource" style="height:40px;padding:0 12px;border-radius:var(--r-card-in);background:var(--canvas);border:1px solid var(--hairline);color:var(--ink)">` +
          `<option value="wy">网易云</option><option value="tx">QQ音乐</option><option value="kw">酷我</option><option value="kg">酷狗</option>` +
        `</select>` +
        `<input type="text" id="ltPickerQuery" placeholder="搜索歌名或歌手..." style="flex:1;min-width:160px;height:40px;padding:0 14px;border-radius:var(--r-card-in);background:var(--canvas);border:1px solid var(--hairline);color:var(--ink)" autocomplete="off" />` +
        `<button type="submit" class="btn-ink" style="height:40px;padding:0 18px">搜索</button>` +
      `</form>` +
      `<div class="lt-picker-list" id="ltPickerResults"><p style="color:var(--ink-tertiary);font-size:0.86rem;text-align:center;padding:24px 0">输入关键词搜索全网曲库</p></div>` +
    `</div>`,
    { wide: true }
  );
  if (!sheet) return;
  const srcEl = sheet.querySelector('#ltPickerSource');
  const qEl = sheet.querySelector('#ltPickerQuery');
  const resEl = sheet.querySelector('#ltPickerResults');
  if (srcEl) srcEl.value = state.source || 'wy';
  qEl?.focus();

  sheet.querySelector('#ltPickerForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = (qEl?.value || '').trim();
    if (!q) return;
    resEl.innerHTML = `<p style="color:var(--ink-tertiary);font-size:0.86rem;text-align:center;padding:24px 0">搜索中...</p>`;
    try {
      const data = await apiSearch(q, srcEl?.value || 'wy', 20);
      const songs = Array.isArray(data?.songs) ? data.songs : (Array.isArray(data) ? data : []);
      if (!songs.length) {
        resEl.innerHTML = `<p style="color:var(--ink-tertiary);font-size:0.86rem;text-align:center;padding:24px 0">未找到相关歌曲，试试切换音源</p>`;
        return;
      }
      resEl.innerHTML = '';
      songs.forEach((song) => {
        const row = document.createElement('div');
        row.className = 'lt-picker-row';
        const cov = song.artwork ? hdCoverUrl(song.artwork, 160) : PLACEHOLDER_COVER;
        row.innerHTML =
          `<img class="lt-order-cover" src="${esc(cov)}" alt="" />` +
          `<div class="lt-order-meta"><strong>${esc(song.title)}</strong><span>${esc(song.artist)} · ${esc(song.sourceLabel || song.source)}</span></div>` +
          (owner
            ? `<div class="lt-order-actions"><button type="button" class="btn-paper" data-act="add" style="height:32px;padding:0 12px;font-size:0.78rem">加入</button><button type="button" class="btn-ink" data-act="play" style="height:32px;padding:0 12px;font-size:0.78rem">播放</button></div>`
            : `<button type="button" class="btn-ink" data-act="order" style="height:32px;padding:0 14px;font-size:0.78rem">点歌</button>`);
        row.querySelector('[data-act="add"]')?.addEventListener('click', () => addToQueue(song, false));
        row.querySelector('[data-act="play"]')?.addEventListener('click', () => {
          addToQueue(song, true);
          closeLtModal();
        });
        row.querySelector('[data-act="order"]')?.addEventListener('click', (ev) => {
          orderSongToRoom(song);
          ev.currentTarget.textContent = '已点播';
          ev.currentTarget.disabled = true;
        });
        resEl.appendChild(row);
      });
    } catch (err) {
      resEl.innerHTML = `<p style="color:#c5221f;font-size:0.86rem;text-align:center;padding:24px 0">${esc(err.message || '搜索失败')}</p>`;
    }
  });
}

function openGuestPlayConfirmSheet(song, onConfirmLeaveAndPlay) {
  const title = song?.title || '这首歌';
  const sheet = openLtModal(
    `<div class="lt-sheet-head"><h3>当前正在一起听</h3><button type="button" class="lt-sheet-close" aria-label="关闭">✕</button></div>` +
    `<div class="lt-sheet-body">` +
      `<p style="margin:0;font-size:0.94rem;color:var(--ink)">播放《${esc(title)}》将会离开当前一起听房间「${esc(state.room.roomName || state.room.code)}」。</p>` +
      (song ? `<p style="margin:0;font-size:0.84rem;color:var(--ink-secondary)">不想退出？也可以直接把这首歌点播给房主。</p>` : '') +
      `<div class="lt-sheet-actions">` +
        `<button type="button" class="btn-ink" id="ltGuestLeavePlay">离开房间并播放</button>` +
        (song ? `<button type="button" class="btn-paper" id="ltGuestOrderSong">向房主点播这首歌</button>` : '') +
        `<button type="button" class="btn-paper" id="ltGuestStay" style="border-color:transparent;background:transparent">继续留在房间</button>` +
      `</div>` +
    `</div>`
  );
  if (!sheet) return;
  sheet.querySelector('#ltGuestLeavePlay')?.addEventListener('click', () => {
    closeLtModal();
    onConfirmLeaveAndPlay();
  });
  sheet.querySelector('#ltGuestOrderSong')?.addEventListener('click', () => {
    closeLtModal();
    orderSongToRoom(song);
  });
  sheet.querySelector('#ltGuestStay')?.addEventListener('click', closeLtModal);
}

/** Sonify HoldToDismissRoomButton: 长按 1.1s 填满确认解散，轻触抖动提示 */
function bindHoldToDismiss(btn, onConfirmed) {
  if (!btn) return;
  const fill = btn.querySelector('.lt-hold-fill');
  const label = btn.querySelector('.lt-hold-label');
  const HOLD_MS = 1100;
  let rafId = 0;
  let startAt = 0;
  let holding = false;
  let hintTimer = null;

  const stop = (confirmed = false) => {
    if (!holding) return;
    holding = false;
    cancelAnimationFrame(rafId);
    btn.classList.remove('is-holding');
    if (fill) fill.style.setProperty('--hold', '0%');
    if (!confirmed) {
      btn.classList.remove('is-shake');
      void btn.offsetWidth;
      btn.classList.add('is-shake');
      if (label) label.textContent = '长按解散';
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => {
        if (label && !holding) label.textContent = '解散房间';
      }, 1500);
    }
  };

  const step = () => {
    if (!holding) return;
    const p = Math.min(1, (performance.now() - startAt) / HOLD_MS);
    if (fill) fill.style.setProperty('--hold', `${(p * 100).toFixed(1)}%`);
    if (p >= 1) {
      haptic(20);
      stop(true);
      onConfirmed();
      return;
    }
    rafId = requestAnimationFrame(step);
  };

  btn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    holding = true;
    startAt = performance.now();
    btn.classList.add('is-holding');
    if (label) label.textContent = '按住确认解散...';
    rafId = requestAnimationFrame(step);
  });
  btn.addEventListener('pointerup', () => stop(false));
  btn.addEventListener('pointerleave', () => stop(false));
  btn.addEventListener('pointercancel', () => stop(false));
}

/* ---------- Active Room Hub UI ---------- */
function refreshRoomUIOnly() {
  const root = $('#roomActiveRoot');
  if (!root || !state.room.code) {
    if (state.route.name === 'room') renderRoomPage(state.route.param || '');
    return;
  }

  const unlockBanner = $('#roomUnlockBanner', root);
  if (unlockBanner) unlockBanner.hidden = !state.room.needsAutoplayUnlock;

  const voteBanner = $('#roomVoteBanner', root);
  if (voteBanner) {
    const v = state.room.vote;
    if (v && v.expiresAt > Date.now()) {
      const needed = Math.max(1, Math.ceil((state.room.members.length || 1) / 2));
      const voted = Array.isArray(v.voters) && v.voters.includes(state.room.uid);
      voteBanner.hidden = false;
      voteBanner.innerHTML =
        `<span><strong>${esc(v.startedByName || '听友')}</strong> 发起投票切歌 · 当前 ${v.voters?.length || 0} / ${needed} 票</span>` +
        `<button type="button" class="btn-ink" id="btnCastVoteSkip" style="height:34px;padding:0 16px;font-size:0.82rem" ${voted ? 'disabled' : ''}>${voted ? '已赞成' : '赞成切歌'}</button>`;
      voteBanner.querySelector('#btnCastVoteSkip')?.addEventListener('click', voteSkipRoom);
    } else {
      voteBanner.hidden = true;
      voteBanner.innerHTML = '';
    }
  }

  const orderBadge = $('#ltOrderTabBadge', root);
  if (orderBadge) {
    const n = state.room.orders.length;
    orderBadge.textContent = String(n);
    orderBadge.hidden = n === 0;
  }
  const membersTabBtn = root.querySelector('[data-hub="members"]');
  if (membersTabBtn) {
    membersTabBtn.textContent = `在线成员 (${state.room.members.length})`;
  }

  const nowBox = $('#roomNowBox', root);
  const curSong = state.queue[state.currentIndex] || null;
  if (nowBox) {
    const cover = curSong ? hdCoverUrl(curSong.artwork, 400) : PLACEHOLDER_COVER;
    const owner = isRoomOwner();
    nowBox.innerHTML =
      `<div class="sleeve-unit room-now-sleeve tint-0" id="roomNowSleeve">` +
        `<div class="sleeve-cover"><img src="${esc(cover)}" alt="" /></div>` +
        `<div class="vinyl-disc" aria-hidden="true"><span class="vinyl-label"></span></div>` +
      `</div>` +
      `<div class="room-now-meta">` +
        `<div class="lt-telemetry-row">` +
          `<span class="lt-telemetry-chip"><span class="room-live-dot"></span><span id="roomSyncTelemetry">${owner ? (state.room.isTempHost ? '临时主持 · 实时广播' : '房主控场 · 实时广播') : (state.room.guestLocallyPaused ? '本地已暂停' : (state.room.syncModeLabel || '跟听同步中'))}</span></span>` +
          `<button type="button" class="lt-telemetry-rtt" id="roomSyncRtt" title="点击微调蓝牙/耳机音频输出延迟" style="cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px">${state.room.lastRttMs ? `RTT ${state.room.lastRttMs}ms` : '延迟校准'}${LT()?.getAudioLatencyOffsetMs?.() ? ` · ${LT().getAudioLatencyOffsetMs() > 0 ? '+' : ''}${LT().getAudioLatencyOffsetMs()}ms` : ''}</button>` +
        `</div>` +
        `<h3>${esc(curSong ? curSong.title : '房间暂无正在播放的歌曲')}</h3>` +
        `<p>${esc(curSong ? curSong.artist : (owner ? '点击“房内选歌”或从首页/榜单选歌即可开启全房同步' : '等待房主放歌，你也可以点击“向房主点歌”'))}</p>` +
        `<div class="room-now-controls">` +
          `<button type="button" class="btn-ink" id="btnRoomPlayToggle" ${curSong ? '' : 'disabled'}>${state.playing ? (owner ? '暂停播放' : '本地暂停') : (owner ? '播放 / 同步' : '恢复跟听')}</button>` +
          (owner
            ? `<button type="button" class="btn-paper" id="btnRoomNext" ${state.queue.length ? '' : 'disabled'}>下一首</button>`
            : `<button type="button" class="btn-paper" id="btnRoomForceSync">立即同步</button>` +
              (state.queue.length > 1 ? `<button type="button" class="btn-paper" id="btnRoomVoteSkip">投票切歌</button>` : '')) +
          `<button type="button" class="btn-paper" id="btnRoomOpenDetail" ${curSong ? '' : 'disabled'}>黑胶播放页</button>` +
        `</div>` +
      `</div>`;
    if (curSong?.artwork) tintElementFromCover(nowBox.querySelector('#roomNowSleeve'), curSong.artwork);
    nowBox.querySelector('#btnRoomPlayToggle')?.addEventListener('click', togglePlay);
    nowBox.querySelector('#btnRoomNext')?.addEventListener('click', playNext);
    nowBox.querySelector('#btnRoomForceSync')?.addEventListener('click', forceSyncRoom);
    nowBox.querySelector('#btnRoomVoteSkip')?.addEventListener('click', voteSkipRoom);
    nowBox.querySelector('#roomSyncRtt')?.addEventListener('click', openAudioLatencySheet);
    nowBox.querySelector('#btnRoomOpenDetail')?.addEventListener('click', () => openNowPlayingSheet());
  }

  // Hub tab content (queue / orders / members)
  const hubMount = $('#ltHubTabMount', root);
  if (hubMount) {
    hubMount.innerHTML = '';
    if (state.room.hubTab === 'queue') {
      hubMount.appendChild(renderTrackTable(state.queue, {
        mode: 'queue',
        emptyTitle: '房间歌单为空',
        emptyDesc: isRoomOwner() ? '点击“房内选歌”把喜欢的歌加入房间歌单' : '点击“向房主点歌”推荐你想听的歌',
      }));
    } else if (state.room.hubTab === 'orders') {
      if (!state.room.orders.length) {
        hubMount.innerHTML =
          `<div class="lt-empty"><p style="margin:0">点歌队列暂无待处理歌曲</p>` +
          `<button type="button" class="btn-paper" id="ltEmptyPickBtn">${isRoomOwner() ? '房内选歌' : '向房主点歌'}</button></div>`;
        hubMount.querySelector('#ltEmptyPickBtn')?.addEventListener('click', openRoomSongPickerSheet);
      } else {
        const list = document.createElement('div');
        list.className = 'lt-order-list';
        state.room.orders.forEach((o) => {
          const row = document.createElement('div');
          row.className = 'lt-order-row';
          const cov = o.song?.artwork ? hdCoverUrl(o.song.artwork, 160) : PLACEHOLDER_COVER;
          row.innerHTML =
            `<img class="lt-order-cover" src="${esc(cov)}" alt="" />` +
            `<div class="lt-order-meta"><strong>${esc(o.song?.title || '未知歌曲')}</strong><span>${esc(o.song?.artist || '')} · 由 ${esc(o.orderName)} 点播</span></div>` +
            `<div class="lt-order-actions">` +
              (isRoomOwner()
                ? `<button type="button" class="btn-ink" data-act="approve" style="height:32px;padding:0 12px;font-size:0.78rem">同意加入</button>` +
                  `<button type="button" class="btn-paper" data-act="approve-play" style="height:32px;padding:0 12px;font-size:0.78rem">立即播放</button>` +
                  `<button type="button" class="btn-paper" data-act="reject" style="height:32px;padding:0 10px;font-size:0.78rem">移除</button>`
                : (o.orderUid === state.room.uid
                    ? `<button type="button" class="btn-paper" data-act="reject" style="height:32px;padding:0 12px;font-size:0.78rem">撤销</button>`
                    : `<span class="lt-role-pill">等待房主审核</span>`)) +
            `</div>`;
          row.querySelector('[data-act="approve"]')?.addEventListener('click', () => approveOrderSong(o.id, false));
          row.querySelector('[data-act="approve-play"]')?.addEventListener('click', () => approveOrderSong(o.id, true));
          row.querySelector('[data-act="reject"]')?.addEventListener('click', () => rejectOrderSong(o.id));
          list.appendChild(row);
        });
        hubMount.appendChild(list);
      }
    } else if (state.room.hubTab === 'members') {
      const wrap = document.createElement('div');
      wrap.className = 'room-members';
      wrap.innerHTML = state.room.members.map((m) => {
        const initial = (m.name || '听')[0].toUpperCase();
        const isMe = m.uid === state.room.uid;
        const isHost = m.uid === state.room.ownerUid;
        const isTemp = !isHost && m.uid === state.room.tempHostUid;
        return `<div class="member-chip">` +
          `<span class="member-avatar" style="background:${esc(m.color || '#E04F16')}">${esc(initial)}</span>` +
          `<span>${esc(m.name)}</span>` +
          (isHost ? `<span class="lt-role-pill is-owner" style="padding:1px 7px;font-size:0.62rem">房主</span>` : '') +
          (isTemp ? `<span class="lt-role-pill is-owner" style="padding:1px 7px;font-size:0.62rem">临时主持</span>` : '') +
          (isMe ? `<span class="member-me">YOU</span>` : '') +
        `</div>`;
      }).join('');
      hubMount.appendChild(wrap);
    }
  }

  const msgBox = $('#roomMessages', root);
  if (msgBox) {
    const nearBottom = msgBox.scrollHeight - msgBox.scrollTop - msgBox.clientHeight < 80;
    msgBox.innerHTML = '';
    if (!state.room.messages.length) {
      msgBox.innerHTML = '<div class="msg-sys">房间已就绪，发条消息打个招呼吧</div>';
    } else {
      state.room.messages.forEach((m) => {
        if (m.type === 'sys' || m.type === 'system') {
          const div = document.createElement('div');
          div.className = 'msg-sys';
          div.textContent = m.text;
          msgBox.appendChild(div);
        } else {
          const isMe = m.uid === state.room.uid;
          const wrap = document.createElement('div');
          wrap.className = 'msg-chat' + (isMe ? ' is-me' : '');
          wrap.innerHTML =
            `<div class="msg-author"><span class="msg-dot" style="background:${esc(m.color || '#E04F16')}"></span><span>${esc(m.name)}</span></div>` +
            `<div class="msg-bubble">${esc(m.text)}</div>`;
          msgBox.appendChild(wrap);
        }
      });
    }
    if (nearBottom) msgBox.scrollTop = msgBox.scrollHeight;
  }
}

/* ---------- Square & My Rooms List ---------- */
function renderRoomSquareList() {
  const mount = $('#ltRoomsMount');
  if (!mount) return;
  const tab = state.room.pageTab;
  const q = (state.room.squareFilter || '').trim().toLowerCase();

  let list = [];
  if (tab === 'square') {
    if (state.room.squareLoading && !state.room.squareRooms.length) {
      mount.innerHTML = `<div class="lt-empty"><p style="margin:0">正在加载一起听广场...</p></div>`;
      return;
    }
    list = state.room.squareRooms;
  } else {
    const my = LT()?.loadMyRooms() || [];
    list = my;
  }

  if (q) {
    list = list.filter((r) =>
      (r.name || '').toLowerCase().includes(q) ||
      (r.ownerName || '').toLowerCase().includes(q) ||
      (r.currentSongName || '').toLowerCase().includes(q) ||
      (r.currentArtistName || '').toLowerCase().includes(q) ||
      (r.code || '').toLowerCase().includes(q)
    );
  }

  if (!list.length) {
    mount.innerHTML =
      `<div class="lt-empty">` +
        `<p style="margin:0">${tab === 'square' ? '广场暂时还没有公开房间，来创建第一个吧' : '还没有创建或加入过的房间'}</p>` +
        `<div style="display:flex;gap:10px">` +
          `<button type="button" class="btn-ink" id="ltEmptyCreate">创建房间</button>` +
          `<button type="button" class="btn-paper" id="ltEmptyJoin">输入房号加入</button>` +
        `</div>` +
      `</div>`;
    mount.querySelector('#ltEmptyCreate')?.addEventListener('click', openCreateRoomSheet);
    mount.querySelector('#ltEmptyJoin')?.addEventListener('click', openJoinRoomSheet);
    return;
  }

  const listEl = document.createElement('div');
  listEl.className = 'lt-room-list';
  list.forEach((r) => {
    const isCurrent = state.room.code === r.code;
    const isHost = r.ownerUid === state.room.uid || r.isOwner;
    const cover = r.currentCover ? hdCoverUrl(r.currentCover, 300) : PLACEHOLDER_COVER;
    const tintCls = `tint-${hashTintIndex(r.code)}`;
    const row = document.createElement('article');
    row.className = 'lt-room-row';
    row.innerHTML =
      `<div class="lt-mini-sleeve ${tintCls}">` +
        `<div class="sleeve-cover"><img src="${esc(cover)}" alt="" loading="lazy" /></div>` +
        `<div class="vinyl-disc" aria-hidden="true"><span class="vinyl-label"></span></div>` +
      `</div>` +
      `<div class="lt-room-info">` +
        `<h3>${esc(r.name || `房间 ${r.code}`)}</h3>` +
        `<p>${esc(r.currentSongName ? `${r.currentSongName} · ${r.currentArtistName}` : `房主 ${r.ownerName || '听友'} · 等待点歌`)}</p>` +
      `</div>` +
      `<span class="lt-wave ${r.playing ? 'is-playing' : ''}" aria-hidden="true"><i></i><i></i><i></i></span>` +
      `<div class="lt-room-meta-right">` +
        `<span style="display:inline-flex;align-items:center;gap:6px">` +
          (isCurrent ? `<span class="lt-role-pill is-owner">当前</span>` : (isHost ? `<span class="lt-role-pill">我的</span>` : '')) +
          (r.hasPassword ? `<span class="lt-role-pill">加密</span>` : '') +
          `<span>NO. ${esc(r.code)}</span>` +
        `</span>` +
        `<span>${r.memberCount ?? 0} 人在线 · ${esc(r.ownerName || '听友')}</span>` +
      `</div>`;
    const img = row.querySelector('img');
    img.onerror = function () { this.src = PLACEHOLDER_COVER; };
    if (r.currentCover) tintElementFromCover(row.querySelector('.lt-mini-sleeve'), r.currentCover);
    row.addEventListener('click', () => {
      if (isCurrent) navigate(`#/room/${r.code}`);
      else openRoomPreviewSheet(r.code);
    });
    listEl.appendChild(row);
  });
  mount.innerHTML = '';
  mount.appendChild(listEl);
}

function renderRoomPage(codeParam) {
  const v = els.view;
  const targetCode = String(codeParam || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (targetCode && targetCode !== state.room.code) {
    v.innerHTML = `<div class="page-header"><div><p class="eyebrow">LISTEN TOGETHER</p><h1 class="page-title">正在进入房间 ${esc(targetCode)}</h1></div></div>`;
    joinRoomByCode(targetCode);
    return;
  }

  // View A: Listen Together Square & My Rooms (Sonify ListenTogetherPage)
  if (!targetCode) {
    const curSong = state.queue[state.currentIndex] || null;
    const bannerCover = curSong?.artwork ? hdCoverUrl(curSong.artwork, 200) : PLACEHOLDER_COVER;
    v.innerHTML =
      `<div class="lt-topbar">` +
        `<div class="lt-title-wrap">` +
          `<h1>一起听 <em>· 唱片同频</em></h1>` +
        `</div>` +
        `<div class="lt-toolbar">` +
          `<button type="button" class="btn-ink" id="ltBtnCreate">创建房间</button>` +
          `<button type="button" class="btn-paper" id="ltBtnJoin">输入房号</button>` +
          `<button type="button" class="btn-paper" id="ltBtnRefresh">刷新</button>` +
        `</div>` +
      `</div>` +
      (state.room.code
        ? `<div class="lt-active-banner" id="ltActiveBanner">` +
            `<div class="lt-active-left">` +
              `<div class="lt-mini-sleeve ${`tint-${hashTintIndex(state.room.code)}`}">` +
                `<div class="sleeve-cover"><img src="${esc(bannerCover)}" alt="" /></div>` +
                `<div class="vinyl-disc" aria-hidden="true"><span class="vinyl-label"></span></div>` +
              `</div>` +
              `<div class="lt-active-meta">` +
                `<h3><span class="room-live-dot" style="display:inline-block;margin-right:8px"></span>${esc(state.room.roomName || state.room.code)}</h3>` +
                `<p>${state.room.isOwner ? '房主' : '听众'} · NO. ${esc(state.room.code)} · ${state.room.members.length} 人在线 · ${esc(curSong ? `${curSong.title} — ${curSong.artist}` : '等待放歌')}</p>` +
              `</div>` +
            `</div>` +
            `<div style="display:flex;align-items:center;gap:12px">` +
              `<span class="lt-wave ${state.playing ? 'is-playing' : ''}" aria-hidden="true"><i></i><i></i><i></i></span>` +
              `<span class="btn-ink" style="height:36px;padding:0 16px;display:inline-flex;align-items:center;font-size:0.82rem">进入控制中心</span>` +
            `</div>` +
          `</div>`
        : '') +
      `<div class="room-nick-bar">` +
        `<span class="room-nick-label">我的昵称</span>` +
        `<input type="text" class="room-input" id="roomNickInput" maxlength="24" value="${esc(state.room.name)}" placeholder="输入你的昵称" />` +
        `<div class="lt-seg" role="tablist" style="margin-left:auto">` +
          `<button type="button" class="lt-seg-btn ${state.room.pageTab === 'square' ? 'is-active' : ''}" data-tab="square">一起听广场</button>` +
          `<button type="button" class="lt-seg-btn ${state.room.pageTab === 'mine' ? 'is-active' : ''}" data-tab="mine">我的房间</button>` +
        `</div>` +
      `</div>` +
      `<div class="lt-toolbar">` +
        `<input type="search" class="lt-filter-input" id="ltSquareFilter" value="${esc(state.room.squareFilter)}" placeholder="筛选房名、房主、正在播放曲目或房号..." />` +
      `</div>` +
      `<div id="ltRoomsMount"></div>`;

    const nickInput = $('#roomNickInput', v);
    nickInput?.addEventListener('change', () => setRoomNickname(nickInput.value));
    $('#ltBtnCreate', v)?.addEventListener('click', () => {
      if (nickInput) setRoomNickname(nickInput.value);
      openCreateRoomSheet();
    });
    $('#ltBtnJoin', v)?.addEventListener('click', () => {
      if (nickInput) setRoomNickname(nickInput.value);
      openJoinRoomSheet();
    });
    $('#ltBtnRefresh', v)?.addEventListener('click', () => loadSquareRooms());
    $('#ltActiveBanner', v)?.addEventListener('click', () => navigate(`#/room/${state.room.code}`));
    $('#ltSquareFilter', v)?.addEventListener('input', (e) => {
      state.room.squareFilter = e.target.value;
      renderRoomSquareList();
    });
    v.querySelectorAll('.lt-seg-btn').forEach((b) => {
      b.addEventListener('click', () => {
        state.room.pageTab = b.dataset.tab;
        v.querySelectorAll('.lt-seg-btn').forEach((x) => x.classList.toggle('is-active', x === b));
        renderRoomSquareList();
      });
    });

    renderRoomSquareList();
    loadSquareRooms({ silent: state.room.squareRooms.length > 0 });
    return;
  }

  // View B: Active Room Hub (Sonify RoomHubSheet full-page view)
  const owner = isRoomOwner();
  const trueOwner = isTrueRoomOwner();
  const roleLabel = trueOwner ? '房主' : (state.room.isTempHost ? '临时主持' : '听众');
  v.innerHTML =
    `<div id="roomActiveRoot" style="display:flex;flex-direction:column;gap:24px">` +
      `<div class="room-header">` +
        `<div>` +
          `<div class="room-code-row">` +
            `<h1 class="room-code-display" style="font-family:var(--font-serif);font-weight:400;letter-spacing:-0.02em">${esc(state.room.roomName || state.room.code)}</h1>` +
            `<span class="lt-role-pill ${owner ? 'is-owner' : ''}">${roleLabel}</span>` +
            (state.room.hasPassword ? `<span class="lt-role-pill">加密</span>` : '') +
            `<span class="room-sync-tag"><span class="room-live-dot"></span>NO. ${esc(state.room.code)}</span>` +
          `</div>` +
          (state.room.notice ? `<p style="margin:6px 0 0;font-family:var(--font-serif);font-style:italic;font-size:0.94rem;color:var(--ink-secondary)">${esc(state.room.notice)}</p>` : '') +
        `</div>` +
        `<div class="room-actions">` +
          `<button type="button" class="btn-ink" id="btnRoomSongPicker">${owner ? '房内选歌' : '向房主点歌'}</button>` +
          `<button type="button" class="btn-paper" id="btnCopyInvite">复制邀请链接</button>` +
          `<button type="button" class="btn-paper" id="btnBackSquare">广场</button>` +
          `<button type="button" class="btn-paper" id="btnLeaveRoom">退出房间</button>` +
          (trueOwner
            ? `<button type="button" class="lt-hold-dismiss" id="btnHoldDismiss" title="长按解散房间"><span class="lt-hold-fill"></span><span class="lt-hold-label">解散房间</span></button>`
            : '') +
        `</div>` +
      `</div>` +
      `<div class="room-autoplay-banner" id="roomUnlockBanner" hidden>` +
        `<span>房间正在播放，点击按钮解锁浏览器音频以同步收听</span>` +
        `<button type="button" class="btn-ink" id="btnUnlockSync" style="height:36px;padding:0 16px">同步播放</button>` +
      `</div>` +
      `<div class="room-autoplay-banner" id="roomVoteBanner" hidden></div>` +
      `<div class="room-grid">` +
        `<div class="room-main-col">` +
          `<div class="room-now-strip" id="roomNowBox"></div>` +
          `<div class="lt-seg" role="tablist" style="align-self:flex-start">` +
            `<button type="button" class="lt-seg-btn ${state.room.hubTab === 'queue' ? 'is-active' : ''}" data-hub="queue">房间歌单</button>` +
            `<button type="button" class="lt-seg-btn ${state.room.hubTab === 'orders' ? 'is-active' : ''}" data-hub="orders">点歌队列<span class="lt-seg-badge" id="ltOrderTabBadge" ${state.room.orders.length ? '' : 'hidden'}>${state.room.orders.length}</span></button>` +
            `<button type="button" class="lt-seg-btn ${state.room.hubTab === 'members' ? 'is-active' : ''}" data-hub="members">在线成员 (${state.room.members.length})</button>` +
          `</div>` +
          `<div id="ltHubTabMount"></div>` +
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

  $('#btnRoomSongPicker', v)?.addEventListener('click', openRoomSongPickerSheet);
  $('#btnCopyInvite', v)?.addEventListener('click', async () => {
    const inviteUrl = `${location.origin}${location.pathname}#/room/${state.room.code}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      toast(`已复制邀请链接（房号 ${state.room.code}）`);
    } catch {
      toast(`房间号：${state.room.code}（可手动复制地址栏链接）`, 3200);
    }
  });
  $('#btnBackSquare', v)?.addEventListener('click', () => navigate('#/room'));
  $('#btnLeaveRoom', v)?.addEventListener('click', () => leaveRoom({ restoreSnapshot: true }));
  bindHoldToDismiss($('#btnHoldDismiss', v), dismissRoom);
  $('#btnUnlockSync', v)?.addEventListener('click', () => {
    state.room.needsAutoplayUnlock = false;
    state.room.guestLocallyPaused = false;
    forceSyncRoom();
    audio.play().then(() => updatePlayUI()).catch(() => {});
    refreshRoomUIOnly();
  });
  v.querySelectorAll('[data-hub]').forEach((b) => {
    b.addEventListener('click', () => {
      state.room.hubTab = b.dataset.hub;
      v.querySelectorAll('[data-hub]').forEach((x) => x.classList.toggle('is-active', x === b));
      refreshRoomUIOnly();
    });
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

  audio.addEventListener('seeked', () => {
    if (isRoomOwner() && !roomApplyingRemote && !playbackBusy) {
      pushRoomPlayback('', { immediate: true });
    }
  });
  audio.addEventListener('play', () => {
    if (isRoomOwner() && !roomApplyingRemote && !playbackBusy) {
      pushRoomPlayback('', { immediate: true });
    }
  });
  audio.addEventListener('pause', () => {
    if (isRoomOwner() && !roomApplyingRemote && !playbackBusy && !audio.ended) {
      pushRoomPlayback('', { immediate: true });
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (!state.room.code) return;
    if (!document.hidden) {
      pollRoomOnce().then(() => { if (state.room.code) scheduleNextRoomPoll(); });
    } else {
      scheduleNextRoomPoll();
    }
  });

  // Global keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (e.key === 'Escape' && els.ltModalRoot && !els.ltModalRoot.hidden) {
      e.preventDefault();
      closeLtModal();
    } else if (e.key === 'Escape' && state.sheetOpen) {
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
