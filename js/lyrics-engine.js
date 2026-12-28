/**
 * Sonify / Apple Music–grade Word-by-Word Karaoke Lyrics Engine
 * - Parses YRC (NetEase), KRC (Kugou + embedded base64 translations), Enhanced LRC, and standard LRC
 * - Smooth 60fps GPU-accelerated syllable sweep (--wp) + subtle word float lift (--wl) + glow (--wg)
 * - Apple Music interlude breathing dots (•••) during instrumental gaps >= 4.5s
 * - Sonify critically-damped scroll chain (stiffness=180, damping=28, ζ≈1.04) with staggered wave
 * - Sonify focus blur cascade that cleanly clears on manual browse/scroll and resumes automatically
 * - Drag-safe tap-to-seek (never triggers accidental seeks while scrolling)
 */

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const INTERLUDE_MIN_GAP_SEC = 4.6;
const INTRO_INTERLUDE_MIN_SEC = 4.2;

function decodeBase64Utf8(b64) {
  try {
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return '';
  }
}

function parsePlainLrcMap(raw) {
  if (!raw) return [];
  const out = [];
  const re = /\[(\d{1,3}):(\d{1,2})(?:\.(\d{1,3}))?\]/g;
  for (const line of String(raw).split(/\r?\n/)) {
    const matches = [...line.matchAll(re)];
    if (!matches.length) continue;
    const text = line.replace(re, '').trim();
    if (!text) continue;
    for (const m of matches) {
      const min = parseInt(m[1], 10);
      const sec = parseInt(m[2], 10);
      const ms = m[3] ? parseInt(m[3].padEnd(3, '0').slice(0, 3), 10) : 0;
      out.push({ start: min * 60 + sec + ms / 1000, text });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Split text into natural syllable / word tokens for line-level fallback sweep */
function tokenizeForSweep(text) {
  const tokens = [];
  const re = /[A-Za-z0-9'’-]+\s*|\s+|[^\sA-Za-z0-9]/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const seg = m[0];
    if (!seg) continue;
    if (/^\s+$/.test(seg) && tokens.length) {
      tokens[tokens.length - 1] += seg;
    } else {
      tokens.push(seg);
    }
  }
  return tokens.length ? tokens : [text];
}

function synthesizeWords(text, start, end) {
  const tokens = tokenizeForSweep(text);
  const totalDur = Math.max(0.45, end - start);
  const weights = tokens.map((tok) => {
    const trimmed = tok.trim();
    if (!trimmed) return 0.25;
    if (/^[,.!?;:，。！？；：、…—\-~]+$/.test(trimmed)) return 0.35;
    if (/^[A-Za-z0-9'’-]+$/.test(trimmed)) return Math.max(1.1, Math.min(3.2, trimmed.length * 0.42));
    return 1.0;
  });
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  let cursor = start;
  return tokens.map((tok, i) => {
    const dur = (totalDur * weights[i]) / sum;
    const w = { start: cursor, end: cursor + dur, text: tok };
    cursor += dur;
    return w;
  });
}

function parseYrc(raw) {
  if (!raw) return [];
  const lines = [];
  const lineRe = /^\[(\d+),(\d+)\](.*)$/;
  const wordRe = /\((\d+),(\d+),\d+\)([^(]*)/g;
  for (const row of String(raw).split(/\r?\n/)) {
    const trimmed = row.trim();
    if (!trimmed || trimmed.startsWith('{')) continue;
    const m = lineRe.exec(trimmed);
    if (!m) continue;
    const start = Number(m[1]) / 1000;
    const dur = Number(m[2]) / 1000;
    const body = m[3] || '';
    const words = [];
    let wm;
    while ((wm = wordRe.exec(body)) !== null) {
      const ws = Number(wm[1]) / 1000;
      const wd = Number(wm[2]) / 1000;
      const wt = wm[3] || '';
      if (!wt) continue;
      words.push({ start: ws, end: ws + Math.max(0.05, wd), text: wt });
    }
    const text = words.map((w) => w.text).join('').trim();
    if (!text) continue;
    const end = Math.max(start + dur, words.length ? words[words.length - 1].end : start + 2);
    lines.push({
      start,
      end,
      text,
      words: words.length ? words : synthesizeWords(text, start, end),
      isWordTimed: words.length > 0,
      translation: '',
      romanization: '',
    });
  }
  return lines.sort((a, b) => a.start - b.start);
}

function parseKrc(raw) {
  if (!raw) return { lines: [], embeddedTrans: [] };
  const lines = [];
  let embeddedTrans = [];
  const langMatch = /\[language:([A-Za-z0-9+/=]+)\]/.exec(raw);
  if (langMatch) {
    try {
      const parsed = JSON.parse(decodeBase64Utf8(langMatch[1]));
      const content = Array.isArray(parsed?.content) ? parsed.content : [];
      const transItem = content.find((c) => Number(c?.type) === 1 && Array.isArray(c?.lyricContent));
      if (transItem) {
        embeddedTrans = transItem.lyricContent.map((arr) => (Array.isArray(arr) ? arr.join('').trim() : String(arr || '').trim()));
      }
    } catch {}
  }

  const lineRe = /^\[(\d+),(\d+)\](.*)$/;
  const wordRe = /<(\d+),(\d+),\d+>([^<]*)/g;
  for (const row of String(raw).split(/\r?\n/)) {
    const trimmed = row.trim();
    const m = lineRe.exec(trimmed);
    if (!m) continue;
    const start = Number(m[1]) / 1000;
    const dur = Number(m[2]) / 1000;
    const body = m[3] || '';
    const words = [];
    let wm;
    while ((wm = wordRe.exec(body)) !== null) {
      const wOff = Number(wm[1]) / 1000;
      const wDur = Number(wm[2]) / 1000;
      const wt = wm[3] || '';
      if (!wt) continue;
      const ws = start + wOff;
      words.push({ start: ws, end: ws + Math.max(0.05, wDur), text: wt });
    }
    const text = words.map((w) => w.text).join('').trim();
    if (!text) continue;
    const end = Math.max(start + dur, words.length ? words[words.length - 1].end : start + 2);
    lines.push({
      start,
      end,
      text,
      words: words.length ? words : synthesizeWords(text, start, end),
      isWordTimed: words.length > 0,
      translation: '',
      romanization: '',
    });
  }
  if (embeddedTrans.length && embeddedTrans.length === lines.length) {
    for (let i = 0; i < lines.length; i++) {
      if (embeddedTrans[i]) lines[i].translation = embeddedTrans[i];
    }
  }
  lines.sort((a, b) => a.start - b.start);
  return { lines, embeddedTrans };
}

function parseLrcWithEnhanced(raw) {
  if (!raw) return [];
  const rawLines = [];
  const lineRe = /\[(\d{1,3}):(\d{1,2})(?:\.(\d{1,3}))?\]/g;
  const wordRe = /<(\d{1,3}):(\d{1,2})(?:\.(\d{1,3}))?>([^<]*)/g;

  for (const row of String(raw).split(/\r?\n/)) {
    const matches = [...row.matchAll(lineRe)];
    if (!matches.length) continue;
    const body = row.replace(lineRe, '').trim();
    if (!body) continue;
    for (const m of matches) {
      const min = parseInt(m[1], 10);
      const sec = parseInt(m[2], 10);
      const ms = m[3] ? parseInt(m[3].padEnd(3, '0').slice(0, 3), 10) : 0;
      const start = min * 60 + sec + ms / 1000;
      const enhMatches = [...body.matchAll(wordRe)];
      if (enhMatches.length) {
        const words = enhMatches.map((wm, idx) => {
          const wMin = parseInt(wm[1], 10);
          const wSec = parseInt(wm[2], 10);
          const wMs = wm[3] ? parseInt(wm[3].padEnd(3, '0').slice(0, 3), 10) : 0;
          const ws = wMin * 60 + wSec + wMs / 1000;
          const nextM = enhMatches[idx + 1];
          let we = ws + 0.35;
          if (nextM) {
            we = parseInt(nextM[1], 10) * 60 + parseInt(nextM[2], 10) + (nextM[3] ? parseInt(nextM[3].padEnd(3, '0').slice(0, 3), 10) : 0) / 1000;
          }
          return { start: ws, end: Math.max(ws + 0.05, we), text: wm[4] || '' };
        }).filter((w) => w.text);
        const text = words.map((w) => w.text).join('').trim();
        if (text) rawLines.push({ start, end: words[words.length - 1]?.end || start + 3, text, words, isWordTimed: true, translation: '', romanization: '' });
      } else {
        rawLines.push({ start, end: 0, text: body, words: [], isWordTimed: false, translation: '', romanization: '' });
      }
    }
  }

  rawLines.sort((a, b) => a.start - b.start);
  for (let i = 0; i < rawLines.length; i++) {
    const cur = rawLines[i];
    const next = rawLines[i + 1];
    if (!cur.end || cur.end <= cur.start) {
      const gap = next ? next.start - cur.start : 4.5;
      cur.end = cur.start + clamp(gap * 0.92, 0.8, 7.5);
    }
    if (!cur.words.length) {
      cur.words = synthesizeWords(cur.text, cur.start, cur.end);
    }
  }
  return rawLines;
}

function attachAuxTracks(lines, tlyricRaw, romaRaw) {
  const transList = parsePlainLrcMap(tlyricRaw);
  const romaList = parsePlainLrcMap(romaRaw);
  const attach = (aux, prop) => {
    if (!aux.length || !lines.length) return;
    for (const entry of aux) {
      if (!entry.text || entry.text === '//') continue;
      let bestIdx = -1;
      let bestDiff = 0.65;
      for (let i = 0; i < lines.length; i++) {
        const diff = Math.abs(lines[i].start - entry.start);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0 && !lines[bestIdx][prop]) {
        lines[bestIdx][prop] = entry.text;
      }
    }
  };
  attach(transList, 'translation');
  attach(romaList, 'romanization');
}

function insertInterludes(lines) {
  if (!lines.length) return [];
  const items = [];
  if (lines[0].start >= INTRO_INTERLUDE_MIN_SEC) {
    items.push({
      kind: 'interlude',
      start: 0.2,
      end: Math.max(0.8, lines[0].start - 0.15),
    });
  }
  for (let i = 0; i < lines.length; i++) {
    const cur = lines[i];
    items.push({ kind: 'lyric', ...cur });
    const next = lines[i + 1];
    if (next) {
      const gapStart = cur.end + 0.35;
      const gapEnd = next.start - 0.15;
      if (gapEnd - gapStart >= INTERLUDE_MIN_GAP_SEC) {
        items.push({ kind: 'interlude', start: gapStart, end: gapEnd });
      }
    }
  }
  return items;
}

export function parseLyricsPayload(payload) {
  if (!payload) return { items: [], isWordTimed: false, hasTranslation: false, rawText: '' };
  if (typeof payload === 'string') {
    const lines = parseLrcWithEnhanced(payload);
    return {
      items: insertInterludes(lines),
      isWordTimed: lines.some((l) => l.isWordTimed),
      hasTranslation: false,
      rawText: lines.length ? '' : payload,
    };
  }

  let lines = [];
  let isWordTimed = false;
  if (payload.yrc) {
    lines = parseYrc(payload.yrc);
    if (lines.length) isWordTimed = true;
  }
  if (!lines.length && payload.krc) {
    const parsed = parseKrc(payload.krc);
    lines = parsed.lines;
    if (lines.length) isWordTimed = true;
  }
  if (!lines.length && payload.lyric) {
    lines = parseLrcWithEnhanced(payload.lyric);
    isWordTimed = lines.some((l) => l.isWordTimed);
  }

  if (lines.length) {
    attachAuxTracks(lines, payload.tlyric, payload.romalrc);
  }
  const hasTranslation = lines.some((l) => Boolean(l.translation));
  const rawText = !lines.length ? (payload.lyric || '') : '';
  return {
    items: insertInterludes(lines),
    isWordTimed,
    hasTranslation,
    rawText,
  };
}

/**
 * Critically-damped spring integrator matching Sonify's `LyricFollowScrollChain`
 * (stiffness = 180, damping = 28 → ζ ≈ 1.04: snappy start, zero jelly overshoot).
 */
class CriticallyDampedSpring {
  constructor(stiffness = 180, damping = 28) {
    this.k = stiffness;
    this.c = damping;
    this.pos = 0;
    this.vel = 0;
    this.target = 0;
    this.active = false;
  }
  snap(value) {
    this.pos = value;
    this.target = value;
    this.vel = 0;
    this.active = false;
  }
  setTarget(value) {
    this.target = value;
    if (Math.abs(this.target - this.pos) > 0.6) this.active = true;
  }
  step(dt) {
    if (!this.active) return this.pos;
    const clampedDt = Math.min(dt, 0.032);
    const force = -this.k * (this.pos - this.target) - this.c * this.vel;
    this.vel += force * clampedDt;
    this.pos += this.vel * clampedDt;
    if (Math.abs(this.target - this.pos) < 0.35 && Math.abs(this.vel) < 2.5) {
      this.pos = this.target;
      this.vel = 0;
      this.active = false;
    }
    return this.pos;
  }
}

export function createAppleLyricsEngine({ container, inner, audio, onSeek, onMetaChange }) {
  let items = [];
  let rowNodes = [];
  let wordRefs = []; // parallel to items: array of { el, start, end, dur }
  let dotRefs = [];  // parallel to items: array of dot elements for interludes
  let activeIndex = -1;
  let prevActiveIndex = -1;
  let running = false;
  let raf = 0;
  let lastFrameAt = 0;

  let showTranslation = localStorage.getItem('lx-lyric-trans') !== '0';
  let enableBlur = localStorage.getItem('lx-lyric-blur') !== '0';
  let isWordTimed = false;
  let hasTranslation = false;

  // Manual browse state (lifts blur cleanly while user scrolls, resumes auto-follow after 3.8s)
  let userBrowsing = false;
  let browseTimer = null;
  let pointerDownY = 0;
  let pointerDragged = false;

  const scrollSpring = new CriticallyDampedSpring(180, 28);

  function setUserBrowsing(on) {
    userBrowsing = on;
    if (container) container.classList.toggle('is-browsing', on);
    clearTimeout(browseTimer);
    if (on) {
      scrollSpring.active = false;
      browseTimer = setTimeout(() => {
        userBrowsing = false;
        if (container) container.classList.remove('is-browsing');
        scrollToActive(false);
      }, 3800);
    }
  }

  function applyBlurAndCascade(idx, prevIdx) {
    const n = rowNodes.length;
    const goingDown = idx >= prevIdx;
    const isDesktop = window.innerWidth >= 900;
    const blurStep = isDesktop ? 1.85 : 1.35;
    const blurMax = isDesktop ? 7.2 : 5.2;

    for (let i = 0; i < n; i++) {
      const el = rowNodes[i];
      const item = items[i];
      const dist = idx < 0 ? i + 1 : i - idx;
      const abs = Math.abs(dist);

      el.classList.toggle('is-active', dist === 0);
      el.classList.toggle('is-past', dist < 0);
      el.classList.toggle('is-future', idx < 0 || dist > 0);

      if (item.kind === 'interlude') {
        el.classList.toggle('is-interlude-visible', dist === 0);
      }

      let opacity;
      let blur;
      let scale;
      let y;

      if (dist === 0) {
        opacity = 1;
        blur = 0;
        scale = 1;
        y = 0;
      } else if (dist < 0) {
        const t = Math.min(abs, 6) / 6;
        opacity = 0.44 - t * 0.24;
        blur = Math.min(blurMax, abs * blurStep * 0.92);
        scale = 1 - Math.min(0.045, abs * 0.01);
        y = -Math.min(4, abs * 0.8);
      } else {
        const t = Math.min(abs, 7) / 7;
        opacity = 0.52 - t * 0.30;
        blur = Math.min(blurMax, abs * blurStep);
        scale = 1 - Math.min(0.055, abs * 0.011);
        y = Math.min(6, abs * 0.9);
      }

      // Sonify-inspired wave stagger from active line outward (tight, snappy, never sluggish)
      const waveDist = idx < 0 ? i : Math.abs(i - idx);
      let stagger = Math.min(waveDist * 26, 210);
      if (dist === 0) stagger = 0;
      if (!goingDown && dist < 0) stagger = Math.min(abs * 22, 180);

      el.style.setProperty('--lo', clamp(opacity, 0.16, 1).toFixed(3));
      el.style.setProperty('--lb', (enableBlur ? blur : 0).toFixed(2) + 'px');
      el.style.setProperty('--ls', clamp(scale, 0.94, 1).toFixed(3));
      el.style.setProperty('--ly', y.toFixed(2) + 'px');
      el.style.setProperty('--ld', `${stagger}ms`);
    }
  }

  function computeTargetScrollTop(idx) {
    if (!container || idx < 0 || !rowNodes[idx]) return 0;
    const boxRect = container.getBoundingClientRect();
    const rowRect = rowNodes[idx].getBoundingClientRect();
    // Anchor active line at ~29% of viewport (Apple Music / Sonify sweet spot)
    const anchor = window.innerWidth >= 900 ? 0.29 : 0.26;
    const target = rowRect.top - boxRect.top - boxRect.height * anchor + container.scrollTop;
    const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
    return clamp(target, 0, maxScroll);
  }

  function scrollToActive(instant = false) {
    if (!container || activeIndex < 0 || userBrowsing) return;
    const target = computeTargetScrollTop(activeIndex);
    if (instant) {
      scrollSpring.snap(target);
      container.scrollTop = target;
    } else {
      scrollSpring.pos = container.scrollTop;
      scrollSpring.setTarget(target);
    }
  }

  function updateWordsAtTime(t) {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'interlude') {
        const dots = dotRefs[i];
        if (!dots || !dots.length) continue;
        if (i !== activeIndex) {
          for (const d of dots) {
            d.style.setProperty('--dp', '0');
          }
          continue;
        }
        const total = Math.max(0.5, item.end - item.start);
        const prog = clamp((t - item.start) / total, 0, 1);
        for (let k = 0; k < dots.length; k++) {
          const segStart = k / dots.length;
          const segEnd = (k + 1) / dots.length;
          const dp = clamp((prog - segStart) / (segEnd - segStart), 0, 1);
          dots[k].style.setProperty('--dp', dp.toFixed(3));
        }
        continue;
      }

      const words = wordRefs[i];
      if (!words || !words.length) continue;

      if (i < activeIndex) {
        if (rowNodes[i].dataset.fillState !== 'done') {
          for (const w of words) {
            w.el.style.setProperty('--wp', '100%');
            w.el.style.setProperty('--wl', '0px');
            w.el.style.setProperty('--wg', '0');
          }
          rowNodes[i].dataset.fillState = 'done';
        }
        continue;
      }

      if (i > activeIndex) {
        if (rowNodes[i].dataset.fillState !== 'idle') {
          for (const w of words) {
            w.el.style.setProperty('--wp', '0%');
            w.el.style.setProperty('--wl', '0px');
            w.el.style.setProperty('--wg', '0');
          }
          rowNodes[i].dataset.fillState = 'idle';
        }
        continue;
      }

      // Active line: precise 60fps per-syllable sweep + Apple Music lift & long-note glow
      rowNodes[i].dataset.fillState = 'active';
      for (let k = 0; k < words.length; k++) {
        const w = words[k];
        const dur = Math.max(0.06, w.end - w.start);
        const p = clamp((t - w.start) / dur, 0, 1);
        // Smooth ease inside long syllables while keeping crisp attack
        const pct = (p * 100).toFixed(2) + '%';
        // Subtle Apple Music float lift while syllable is singing (peaks mid-syllable, holds gentle float while active)
        const liftCurve = p > 0 && p < 1 ? Math.sin(p * Math.PI) : 0;
        const longBoost = dur >= 0.65 ? 1.35 : 1.0;
        const liftPx = -(liftCurve * 2.1 * longBoost + (p >= 1 ? 0.8 : 0));
        // Glow flares gently on singing syllable, especially sustained notes
        const glow = p > 0 && p < 1 ? clamp(liftCurve * (dur >= 0.6 ? 1.0 : 0.65), 0, 1) : (p >= 1 ? 0.18 : 0);

        w.el.style.setProperty('--wp', pct);
        w.el.style.setProperty('--wl', liftPx.toFixed(2) + 'px');
        w.el.style.setProperty('--wg', glow.toFixed(3));
      }
    }
  }

  function findActiveIndex(t) {
    if (!items.length) return -1;
    // Small 90ms look-ahead makes syllable attack feel locked to vocals
    const probe = t + 0.09;
    let idx = -1;
    for (let i = 0; i < items.length; i++) {
      if (items[i].start <= probe) idx = i;
      else break;
    }
    return idx;
  }

  function syncAtTime(t, { instantScroll = false } = {}) {
    if (!items.length) return;
    const idx = findActiveIndex(t);
    if (idx !== activeIndex) {
      prevActiveIndex = activeIndex;
      activeIndex = idx;
      applyBlurAndCascade(activeIndex, prevActiveIndex < 0 ? activeIndex : prevActiveIndex);
      scrollToActive(instantScroll);
    }
    updateWordsAtTime(t);
  }

  function tick(now) {
    if (!running) return;
    const dt = lastFrameAt ? clamp((now - lastFrameAt) / 1000, 0.004, 0.05) : 0.016;
    lastFrameAt = now;

    if (audio) {
      syncAtTime(audio.currentTime || 0, { instantScroll: false });
    }
    if (scrollSpring.active && container && !userBrowsing) {
      container.scrollTop = scrollSpring.step(dt);
    }
    raf = requestAnimationFrame(tick);
  }

  function render(payload) {
    const parsed = parseLyricsPayload(payload);
    items = parsed.items;
    isWordTimed = parsed.isWordTimed;
    hasTranslation = parsed.hasTranslation;
    activeIndex = -1;
    prevActiveIndex = -1;
    rowNodes = [];
    wordRefs = [];
    dotRefs = [];
    userBrowsing = false;
    clearTimeout(browseTimer);
    if (container) {
      container.classList.remove('is-browsing');
      container.scrollTop = 0;
    }
    scrollSpring.snap(0);

    if (typeof onMetaChange === 'function') {
      onMetaChange({
        hasLyrics: items.length > 0 || Boolean(parsed.rawText),
        isWordTimed,
        hasTranslation,
        showTranslation,
        enableBlur,
      });
    }

    if (!inner) return;
    inner.innerHTML = '';
    if (!items.length) {
      if (parsed.rawText) {
        const pre = document.createElement('pre');
        pre.className = 'am-lrc-plain';
        pre.textContent = parsed.rawText;
        inner.appendChild(pre);
      } else {
        const p = document.createElement('p');
        p.className = 'am-lrc-empty';
        p.textContent = '暂无歌词';
        inner.appendChild(p);
      }
      return;
    }

    const frag = document.createDocumentFragment();
    items.forEach((item, idx) => {
      if (item.kind === 'interlude') {
        const row = document.createElement('div');
        row.className = 'am-lrc-row am-lrc-interlude is-future';
        row.dataset.index = String(idx);
        row.setAttribute('aria-hidden', 'true');
        const dots = [];
        for (let k = 0; k < 3; k++) {
          const dot = document.createElement('span');
          dot.className = 'am-interlude-dot';
          row.appendChild(dot);
          dots.push(dot);
        }
        frag.appendChild(row);
        rowNodes.push(row);
        wordRefs.push([]);
        dotRefs.push(dots);
        return;
      }

      const row = document.createElement('div');
      row.className = 'am-lrc-row am-lrc-line is-future';
      row.dataset.index = String(idx);
      row.dataset.start = String(item.start);
      row.dataset.fillState = 'idle';

      const mainWrap = document.createElement('div');
      mainWrap.className = 'am-lrc-main';
      const wList = [];
      for (const w of item.words) {
        const span = document.createElement('span');
        span.className = 'am-lrc-word';
        span.textContent = w.text;
        span.style.setProperty('--wp', '0%');
        span.style.setProperty('--wl', '0px');
        span.style.setProperty('--wg', '0');
        mainWrap.appendChild(span);
        wList.push({ el: span, start: w.start, end: w.end });
      }
      row.appendChild(mainWrap);

      if (item.translation) {
        const trans = document.createElement('div');
        trans.className = 'am-lrc-trans';
        trans.textContent = item.translation;
        trans.hidden = !showTranslation;
        row.appendChild(trans);
      }

      frag.appendChild(row);
      rowNodes.push(row);
      wordRefs.push(wList);
      dotRefs.push([]);
    });

    inner.appendChild(frag);
    applyBlurAndCascade(-1, -1);
    if (audio && audio.currentTime > 0) {
      syncAtTime(audio.currentTime, { instantScroll: true });
    }
  }

  // Bind scroll & drag-safe click-to-seek (Sonify YosLyricView pattern)
  if (container) {
    container.addEventListener('wheel', () => {
      if (items.length) setUserBrowsing(true);
    }, { passive: true });
    container.addEventListener('touchstart', (e) => {
      pointerDownY = e.touches?.[0]?.clientY ?? 0;
      pointerDragged = false;
    }, { passive: true });
    container.addEventListener('touchmove', (e) => {
      const y = e.touches?.[0]?.clientY ?? 0;
      if (Math.abs(y - pointerDownY) > 10) {
        pointerDragged = true;
        if (items.length) setUserBrowsing(true);
      }
    }, { passive: true });
    container.addEventListener('pointerdown', (e) => {
      pointerDownY = e.clientY;
      pointerDragged = false;
    });
    container.addEventListener('pointermove', (e) => {
      if (e.buttons && Math.abs(e.clientY - pointerDownY) > 10) {
        pointerDragged = true;
        if (items.length) setUserBrowsing(true);
      }
    });
  }

  if (inner) {
    inner.addEventListener('click', (e) => {
      if (pointerDragged) return;
      const row = e.target.closest('.am-lrc-line');
      if (!row) return;
      const start = Number(row.dataset.start);
      if (!Number.isFinite(start)) return;
      userBrowsing = false;
      clearTimeout(browseTimer);
      if (container) container.classList.remove('is-browsing');
      if (typeof onSeek === 'function') onSeek(start);
      syncAtTime(start, { instantScroll: false });
    });
  }

  return {
    render,
    start() {
      if (running) return;
      running = true;
      lastFrameAt = performance.now();
      if (audio) syncAtTime(audio.currentTime || 0, { instantScroll: true });
      raf = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
    syncNow(t, instant = false) {
      syncAtTime(t, { instantScroll: instant });
    },
    toggleTranslation() {
      showTranslation = !showTranslation;
      localStorage.setItem('lx-lyric-trans', showTranslation ? '1' : '0');
      if (inner) {
        inner.querySelectorAll('.am-lrc-trans').forEach((el) => {
          el.hidden = !showTranslation;
        });
      }
      if (typeof onMetaChange === 'function') {
        onMetaChange({ hasLyrics: items.length > 0, isWordTimed, hasTranslation, showTranslation, enableBlur });
      }
      requestAnimationFrame(() => scrollToActive(false));
      return showTranslation;
    },
    toggleBlur() {
      enableBlur = !enableBlur;
      localStorage.setItem('lx-lyric-blur', enableBlur ? '1' : '0');
      applyBlurAndCascade(activeIndex, activeIndex);
      if (typeof onMetaChange === 'function') {
        onMetaChange({ hasLyrics: items.length > 0, isWordTimed, hasTranslation, showTranslation, enableBlur });
      }
      return enableBlur;
    },
    getState() {
      return { isWordTimed, hasTranslation, showTranslation, enableBlur, hasLyrics: items.length > 0 };
    },
  };
}
