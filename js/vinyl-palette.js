/**
 * Sonify-inspired Cover-to-Vinyl Color Extractor
 * Ports `VinylPaletteExtractor.kt` (96px downsample -> 64-cluster quantization ->
 * Material Score hue-neighborhood proportion + chroma scoring -> achromatic tone fallback)
 * and derives balanced translucent vinyl `tint` + high-contrast `deep` tokens for light & dark themes.
 */

const SAMPLE_PX = 96;
const MAX_CACHE = 128;
const cache = new Map();
const inflight = new Map();

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

function coverProxyUrl(url) {
  if (!url || url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/')) return url;
  return '/api/cover?url=' + encodeURIComponent(url);
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('cover load failed'));
    img.src = url;
  });
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      default: h = (r - g) / d + 4; break;
    }
    h *= 60;
  }
  return { h, s, l };
}

function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s = clamp(s, 0, 1);
  l = clamp(l, 0, 1);
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  const toHex = (v) => clamp(Math.round((v + m) * 255), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// Perceptual chroma approximation (0..100 scale aligned with Material HCT Score thresholds)
function perceptualMetrics(r, g, b) {
  const { h, s, l } = rgbToHsl(r, g, b);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  // Chroma peaks near mid-luminance and drops toward black/white like HCT
  const chroma = s * (1 - Math.abs(2 * l - 1)) * 100;
  const tone = lum * 100;
  return { h, s, l, chroma, tone };
}

/**
 * Quantize RGBA pixel buffer following Sonify's `VinylPaletteExtractor.quantizePixels`:
 * - Filter alpha >= 0x80
 * - 5-bit RGB bucketing merged into top 64 clusters
 * - Material `Score.score`: 360° hue histogram (±15° excitedProportion, 70% weight) +
 *   chroma bonus around target 48 (30% weight), with chroma/tone filtering
 * - Achromatic population-weighted average tone fallback
 */
function extractFromImage(img) {
  const iw = img.naturalWidth || img.width || SAMPLE_PX;
  const ih = img.naturalHeight || img.height || SAMPLE_PX;
  const scale = Math.min(1, SAMPLE_PX / Math.max(iw, ih));
  const w = Math.max(1, Math.round(iw * scale));
  const h = Math.max(1, Math.round(ih * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  // 5-bit per channel quantization buckets
  const buckets = new Map();
  let totalOpaque = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 0x80) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    let cur = buckets.get(key);
    if (!cur) {
      cur = { n: 0, r: 0, g: 0, b: 0 };
      buckets.set(key, cur);
    }
    cur.n += 1;
    cur.r += r;
    cur.g += g;
    cur.b += b;
    totalOpaque += 1;
  }
  if (!totalOpaque) return null;

  // Top 64 clusters (MaxColors = 64)
  const clusters = [...buckets.values()]
    .sort((a, b) => b.n - a.n)
    .slice(0, 64)
    .map((c) => {
      const r = c.r / c.n;
      const g = c.g / c.n;
      const b = c.b / c.n;
      return { r, g, b, pop: c.n, ...perceptualMetrics(r, g, b) };
    });

  // 360-degree hue population histogram (Material Score)
  const huePop = new Float64Array(360);
  let clusterPopSum = 0;
  for (const c of clusters) {
    clusterPopSum += c.pop;
    if (c.chroma >= 10) {
      huePop[Math.floor(c.h) % 360] += c.pop;
    }
  }

  let best = null;
  let bestScore = -Infinity;
  const TARGET_CHROMA = 48;
  const WEIGHT_PROPORTION = 0.70;
  const WEIGHT_CHROMA_BELOW = 0.10;
  const WEIGHT_CHROMA_ABOVE = 0.30;

  for (const c of clusters) {
    // Material Score filter: skip near-gray, pitch-black, or blown-out white
    if (c.chroma < 14 || c.tone < 10 || c.tone > 92) continue;
    const hCenter = Math.floor(c.h) % 360;
    let excitedPop = 0;
    for (let d = -15; d <= 15; d++) {
      excitedPop += huePop[(hCenter + d + 360) % 360];
    }
    const excitedProp = clusterPopSum > 0 ? excitedPop / clusterPopSum : 0;
    if (excitedProp <= 0.01) continue;

    const proportionScore = excitedProp * 100 * WEIGHT_PROPORTION;
    const chromaWeight = c.chroma < TARGET_CHROMA ? WEIGHT_CHROMA_BELOW : WEIGHT_CHROMA_ABOVE;
    const chromaScore = (c.chroma - TARGET_CHROMA) * chromaWeight;
    const score = proportionScore + chromaScore;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }

  // Build light & dark vinyl tint + deep tokens
  if (!best) {
    // Achromatic fallback (exact match to VinylPaletteExtractor.kt average tone fallback)
    let toneSum = 0;
    for (const c of clusters) toneSum += c.tone * c.pop;
    const avgTone = clusterPopSum > 0 ? clamp(toneSum / clusterPopSum, 18, 72) : 45;
    const lLight = clamp(avgTone / 100, 0.34, 0.56);
    const lDark = clamp(lLight + 0.14, 0.46, 0.68);
    return {
      light: {
        tint: hslToHex(32, 0.14, lLight),
        deep: hslToHex(32, 0.18, clamp(lLight - 0.16, 0.20, 0.38)),
      },
      dark: {
        tint: hslToHex(32, 0.16, lDark),
        deep: hslToHex(32, 0.18, clamp(lDark - 0.12, 0.34, 0.56)),
      },
    };
  }

  // Calibrate translucent vinyl colour so it stays rich like stained acetate on cream paper & dark espresso
  const hue = best.h;
  const satLight = clamp(best.s * 1.12, 0.48, 0.88);
  const litLight = clamp(best.l, 0.40, 0.56);
  const deepLitLight = clamp(litLight - 0.14, 0.24, 0.38);

  const satDark = clamp(best.s * 1.08, 0.52, 0.90);
  const litDark = clamp(Math.max(best.l, 0.54), 0.52, 0.66);
  const deepLitDark = clamp(litDark - 0.12, 0.38, 0.54);

  return {
    light: {
      tint: hslToHex(hue, satLight, litLight),
      deep: hslToHex(hue, clamp(satLight * 1.06, 0.54, 0.94), deepLitLight),
    },
    dark: {
      tint: hslToHex(hue, satDark, litDark),
      deep: hslToHex(hue, clamp(satDark * 1.04, 0.52, 0.92), deepLitDark),
    },
  };
}

export async function extractVinylPalette(coverUrl) {
  const key = String(coverUrl || '').trim();
  if (!key || key.startsWith('data:image/svg')) return null;
  if (cache.has(key)) return cache.get(key);
  if (inflight.has(key)) return inflight.get(key);

  const task = (async () => {
    const candidates = /^https?:/i.test(key) ? [coverProxyUrl(key), key] : [key];
    for (const src of candidates) {
      try {
        const img = await loadImage(src);
        const result = extractFromImage(img);
        if (result) {
          if (cache.size >= MAX_CACHE) cache.clear();
          cache.set(key, result);
          return result;
        }
      } catch {
        // try next candidate
      }
    }
    return null;
  })().finally(() => {
    inflight.delete(key);
  });

  inflight.set(key, task);
  return task;
}

export function pickThemeColors(palette, theme = 'light') {
  if (!palette) return null;
  return theme === 'dark' ? palette.dark : palette.light;
}
