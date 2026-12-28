/**
 * Sonify PearMesh–inspired Apple Music dynamic fluid backdrop
 * - Renders actual album artwork through a WebGL multi-layer rotating & warped mesh shader
 * - Ports Sonify `pearmesh/shaders/material.frag` color science:
 *   saturation(1.4) -> clamp -> rebalance(0.70) -> non-linear luminance dark scrim (pow(lum, 1.25)) + dither
 * - Smooth ~900ms crossfade between album covers
 * - Extracts Sonify `LyricCoverTint` (70% white + 30% vibrant cover tint) for sung karaoke lyrics
 * - Graceful CSS fluid fallback if WebGL is unavailable
 */

const DEFAULT_PALETTE = ['#2b5ce6', '#6b3ce8', '#c83b6e', '#26698e', '#1c2b4a'];

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

function rgbToHex(r, g, b) {
  const h = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      default: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return { h, s, l };
}

function hslToRgb(h, s, l) {
  if (s === 0) return { r: l * 255, g: l * 255, b: l * 255 };
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: hue2rgb(p, q, h + 1 / 3) * 255,
    g: hue2rgb(p, q, h) * 255,
    b: hue2rgb(p, q, h - 1 / 3) * 255,
  };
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

/**
 * Sample artwork to produce:
 * 1) A smooth pre-blurred square canvas (for silky WebGL PearMesh sampling without harsh seams)
 * 2) Sonify LyricCoverTint (70% white + 30% light vibrant cover accent)
 * 3) Fallback CSS palette
 */
function analyzeCoverImage(img) {
  const sampleSize = 64;
  const sCanvas = document.createElement('canvas');
  sCanvas.width = sampleSize;
  sCanvas.height = sampleSize;
  const sCtx = sCanvas.getContext('2d', { willReadFrequently: true });
  const iw = img.naturalWidth || img.width || sampleSize;
  const ih = img.naturalHeight || img.height || sampleSize;
  const scale = Math.max(sampleSize / iw, sampleSize / ih);
  const sw = sampleSize / scale;
  const sh = sampleSize / scale;
  sCtx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, sampleSize, sampleSize);
  const data = sCtx.getImageData(0, 0, sampleSize, sampleSize).data;

  // Pick vibrant accent & average color (aligns with Sonify LyricCoverTint)
  let bestVibrant = null;
  let bestScore = -1;
  let ar = 0, ag = 0, ab = 0, an = 0;
  const buckets = new Map();

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    ar += r; ag += g; ab += b; an += 1;
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const cur = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0 };
    cur.n += 1; cur.r += r; cur.g += g; cur.b += b;
    buckets.set(key, cur);
  }

  const ranked = [...buckets.values()]
    .map((c) => {
      const r = c.r / c.n;
      const g = c.g / c.n;
      const b = c.b / c.n;
      const { h, s, l } = rgbToHsl(r, g, b);
      const vibScore = (s * 1.45 + 0.15) * (1 - Math.abs(l - 0.56) * 1.35) * Math.log2(c.n + 2);
      if (vibScore > bestScore && l > 0.16 && l < 0.88) {
        bestScore = vibScore;
        bestVibrant = { r, g, b, h, s, l };
      }
      return { r, g, b, n: c.n, s, l };
    })
    .sort((a, b) => b.n * (1 + b.s * 0.6) - a.n * (1 + a.s * 0.6));

  // Sonify LyricSungCoverMix = 0.30 (70% white + 30% light vibrant cover color)
  let lyricTint = '#ffffff';
  if (bestVibrant) {
    const lifted = hslToRgb(bestVibrant.h, clamp(bestVibrant.s * 1.15, 0.28, 0.92), clamp(Math.max(bestVibrant.l, 0.62), 0.58, 0.82));
    const mix = 0.30;
    lyricTint = rgbToHex(
      255 * (1 - mix) + lifted.r * mix,
      255 * (1 - mix) + lifted.g * mix,
      255 * (1 - mix) + lifted.b * mix
    );
  }

  // Pre-softened texture canvas (256x256 with canvas blur for creamy PearMesh interpolation)
  const texSize = 256;
  const tCanvas = document.createElement('canvas');
  tCanvas.width = texSize;
  tCanvas.height = texSize;
  const tCtx = tCanvas.getContext('2d');
  tCtx.fillStyle = an ? rgbToHex(ar / an, ag / an, ab / an) : '#141a2b';
  tCtx.fillRect(0, 0, texSize, texSize);
  try {
    tCtx.filter = 'blur(16px) saturate(1.25)';
  } catch {}
  tCtx.drawImage(img, -24, -24, texSize + 48, texSize + 48);
  tCtx.filter = 'none';

  const palette = ranked.slice(0, 5).map((c) => rgbToHex(c.r, c.g, c.b));
  while (palette.length < 5) palette.push(DEFAULT_PALETTE[palette.length]);

  return { textureCanvas: tCanvas, lyricTint, palette };
}

function makeFallbackTextureCanvas(palette = DEFAULT_PALETTE) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c101d';
  ctx.fillRect(0, 0, size, size);
  const spots = [
    [0.24, 0.26, 0.65, palette[0]],
    [0.78, 0.30, 0.60, palette[1]],
    [0.48, 0.78, 0.72, palette[2]],
    [0.82, 0.76, 0.56, palette[3]],
  ];
  for (const [x, y, r, color] of spots) {
    const g = ctx.createRadialGradient(x * size, y * size, 0, x * size, y * size, r * size);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  return c;
}

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

// Direct WebGL port of Sonify PearMesh multi-layer rotational warp + material.frag color pipeline
const FRAG_SRC = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTexA;
uniform sampler2D uTexB;
uniform float uMix;
uniform float uTime;
uniform float uAspect;
uniform float uScrimAlpha;

vec3 applySaturation(vec3 color, float saturation) {
  vec3 redCol = vec3(
    0.2126 + 0.7873 * saturation,
    0.2126 - 0.2126 * saturation,
    0.2126 - 0.2126 * saturation
  );
  vec3 greenCol = vec3(
    0.7152 - 0.7152 * saturation,
    0.7152 + 0.2848 * saturation,
    0.7152 - 0.7152 * saturation
  );
  vec3 blueCol = vec3(
    0.0722 - 0.0722 * saturation,
    0.0722 - 0.0722 * saturation,
    0.0722 + 0.9278 * saturation
  );
  return redCol * color.r + greenCol * color.g + blueCol * color.b;
}

vec2 rot2d(vec2 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

vec2 meshWarp(vec2 uv, float t) {
  vec2 p = uv - 0.5;
  p.x *= min(uAspect, 1.45);
  // Organic PearMesh-style low-frequency wave displacement (smooth 6x6 control-point feel)
  vec2 d1 = vec2(
    sin(p.y * 2.3 + t * 0.38) * 0.16 + cos(p.x * 1.9 - t * 0.29) * 0.12,
    cos(p.x * 2.1 + t * 0.33) * 0.16 + sin(p.y * 2.5 + t * 0.24) * 0.12
  );
  return p + d1;
}

vec3 sampleBackdrop(sampler2D tex, vec2 uv, float t) {
  vec2 p = meshWarp(uv, t);

  // Layer 1: primary slow rotating artwork wash
  vec2 uv1 = rot2d(p * 0.62, t * 0.11) + 0.5;
  // Layer 2: counter-rotating deeper lobe
  vec2 uv2 = rot2d(p * 0.78 + vec2(0.14 * sin(t * 0.19), 0.12 * cos(t * 0.16)), -t * 0.085 + 1.8) + 0.5;
  // Layer 3: wide ambient diagonal bloom
  vec2 uv3 = rot2d(p * 0.46 + vec2(-0.12 * cos(t * 0.13), 0.14 * sin(t * 0.15)), t * 0.06 + 3.4) + 0.5;

  // Soft 5-tap blur kernel in UV space for buttery PearMesh gradients
  vec2 off = vec2(0.045);
  vec3 c1 = (
    texture2D(tex, clamp(uv1, 0.05, 0.95)).rgb * 0.4 +
    texture2D(tex, clamp(uv1 + vec2(off.x, 0.0), 0.05, 0.95)).rgb * 0.15 +
    texture2D(tex, clamp(uv1 - vec2(off.x, 0.0), 0.05, 0.95)).rgb * 0.15 +
    texture2D(tex, clamp(uv1 + vec2(0.0, off.y), 0.05, 0.95)).rgb * 0.15 +
    texture2D(tex, clamp(uv1 - vec2(0.0, off.y), 0.05, 0.95)).rgb * 0.15
  );
  vec3 c2 = texture2D(tex, clamp(uv2, 0.05, 0.95)).rgb;
  vec3 c3 = texture2D(tex, clamp(uv3, 0.05, 0.95)).rgb;

  vec3 blended = mix(c1, c2, 0.44);
  blended = mix(blended, c3, 0.28);
  // Subtle Apple Music depth contrast
  float vig = smoothstep(1.25, 0.22, length(uv - vec2(0.45, 0.44)));
  blended *= mix(0.76, 1.08, vig);
  return blended;
}

vec3 treatMaterial(vec3 color) {
  // Exact Sonify material.frag pipeline
  color = applySaturation(color, 1.40);
  color = clamp(color, vec3(-0.2), vec3(1.25));
  color = applySaturation(color, 0.78);
  float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
  float brightnessCurve = pow(max(luminance, 0.0), 1.25);
  float subtraction = uScrimAlpha * brightnessCurve;
  color = max(color - vec3(subtraction), vec3(0.0));
  return color;
}

void main() {
  vec3 colA = sampleBackdrop(uTexA, vUv, uTime);
  vec3 colB = sampleBackdrop(uTexB, vUv, uTime);
  vec3 color = treatMaterial(mix(colA, colB, uMix));

  // Interleaved gradient noise dither (zero banding)
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  color += dither * (1.5 / 255.0);
  gl_FragColor = vec4(clamp(color, 0.045, 0.88), 1.0);
}
`;

export function createFluidBackground({ sheet, bg, layer, base }) {
  let canvas = null;
  let gl = null;
  let program = null;
  let texA = null;
  let texB = null;
  let locs = {};

  let running = false;
  let playing = false;
  let raf = 0;
  let simTime = 0;
  let lastNow = 0;
  let mixProgress = 1;
  let mixStartAt = 0;
  let artworkKey = '';
  let currentTint = '#ffffff';
  let currentPalette = DEFAULT_PALETTE.slice();
  let useWebGL = false;

  function initWebGL() {
    if (!bg) return false;
    try {
      canvas = document.createElement('canvas');
      canvas.className = 'np-mesh-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      bg.prepend(canvas);

      gl = canvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'low-power',
        preserveDrawingBuffer: false,
      });
      if (!gl) {
        canvas.remove();
        canvas = null;
        return false;
      }

      const compile = (type, src) => {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
          gl.deleteShader(sh);
          return null;
        }
        return sh;
      };
      const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
      const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
      if (!vs || !fs) {
        canvas.remove();
        canvas = null;
        gl = null;
        return false;
      }

      program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        canvas.remove();
        canvas = null;
        gl = null;
        return false;
      }

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const aPos = gl.getAttribLocation(program, 'aPos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      const makeTex = () => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        return t;
      };
      texA = makeTex();
      texB = makeTex();

      const fallback = makeFallbackTextureCanvas(DEFAULT_PALETTE);
      uploadTexture(texA, fallback);
      uploadTexture(texB, fallback);

      locs = {
        uTexA: gl.getUniformLocation(program, 'uTexA'),
        uTexB: gl.getUniformLocation(program, 'uTexB'),
        uMix: gl.getUniformLocation(program, 'uMix'),
        uTime: gl.getUniformLocation(program, 'uTime'),
        uAspect: gl.getUniformLocation(program, 'uAspect'),
        uScrimAlpha: gl.getUniformLocation(program, 'uScrimAlpha'),
      };

      if (base) base.style.display = 'none';
      if (layer) layer.style.display = 'none';
      return true;
    } catch {
      if (canvas) canvas.remove();
      canvas = null;
      gl = null;
      return false;
    }
  }

  function uploadTexture(tex, sourceCanvas) {
    if (!gl || !tex) return;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
  }

  function resizeCanvas() {
    if (!canvas || !gl) return;
    // Low-res render target (max 360px) looks even creamier and uses virtually zero GPU
    const rect = bg.getBoundingClientRect();
    const w = Math.max(120, Math.min(360, Math.round(rect.width * 0.35)));
    const h = Math.max(120, Math.min(360, Math.round(rect.height * 0.35)));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function applyCssFallback(palette) {
    if (!base) return;
    const [c0, c1, c2] = palette;
    base.style.background =
      `radial-gradient(110% 85% at 28% 18%, ${c0} 0%, transparent 58%),` +
      `radial-gradient(100% 85% at 78% 28%, ${c1} 0%, transparent 56%),` +
      `radial-gradient(120% 100% at 50% 95%, ${c2} 0%, #07080d 76%)`;
  }

  function applySheetTint(tintHex, palette) {
    currentTint = tintHex || '#ffffff';
    currentPalette = palette || DEFAULT_PALETTE;
    if (sheet) {
      sheet.style.setProperty('--lyric-sung-color', currentTint);
      sheet.style.setProperty('--np-accent', palette?.[0] || '#ffffff');
    }
    if (!useWebGL) applyCssFallback(currentPalette);
  }

  function pushTexture(sourceCanvas) {
    if (!useWebGL || !gl) return;
    // Promote previous target B -> A, upload new cover -> B, crossfade smoothly
    const prev = texA;
    texA = texB;
    texB = prev;
    uploadTexture(texB, sourceCanvas);
    mixProgress = 0;
    mixStartAt = performance.now();
  }

  async function setArtwork(url) {
    const key = url || '';
    if (key === artworkKey) return currentPalette;
    artworkKey = key;

    if (!key || key.startsWith('data:image/svg')) {
      applySheetTint('#ffffff', DEFAULT_PALETTE);
      pushTexture(makeFallbackTextureCanvas(DEFAULT_PALETTE));
      return DEFAULT_PALETTE;
    }

    const candidates = /^https?:/i.test(key) ? [coverProxyUrl(key), key] : [key];
    for (const src of candidates) {
      try {
        const img = await loadImage(src);
        if (artworkKey !== key) return currentPalette;
        const { textureCanvas, lyricTint, palette } = analyzeCoverImage(img);
        applySheetTint(lyricTint, palette);
        pushTexture(textureCanvas);
        if (!running && useWebGL) renderFrame(performance.now());
        return palette;
      } catch {
        // try next candidate
      }
    }
    applySheetTint('#ffffff', DEFAULT_PALETTE);
    pushTexture(makeFallbackTextureCanvas(DEFAULT_PALETTE));
    return DEFAULT_PALETTE;
  }

  function renderFrame(now) {
    if (!useWebGL || !gl || !program) return;
    resizeCanvas();
    const dt = lastNow ? clamp((now - lastNow) / 1000, 0.004, 0.06) : 0.016;
    lastNow = now;
    // Serene drift while paused, silky flowing motion while playing
    const speed = playing ? 0.82 : 0.24;
    simTime += dt * speed;

    if (mixProgress < 1) {
      const p = clamp((now - mixStartAt) / 920, 0, 1);
      // Cubic smoothstep crossfade
      mixProgress = p * p * (3 - 2 * p);
    }

    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texA);
    gl.uniform1i(locs.uTexA, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texB);
    gl.uniform1i(locs.uTexB, 1);

    gl.uniform1f(locs.uMix, mixProgress);
    gl.uniform1f(locs.uTime, simTime);
    gl.uniform1f(locs.uAspect, canvas.width / Math.max(1, canvas.height));
    gl.uniform1f(locs.uScrimAlpha, 0.42);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function tick(now) {
    if (!running) return;
    renderFrame(now);
    raf = requestAnimationFrame(tick);
  }

  useWebGL = initWebGL();
  applySheetTint('#ffffff', DEFAULT_PALETTE);

  return {
    start() {
      if (running) return;
      running = true;
      lastNow = performance.now();
      if (useWebGL) raf = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
    setPlaying(isPlaying) {
      playing = !!isPlaying;
      if (sheet) sheet.classList.toggle('is-playing', playing);
    },
    setArtwork,
    getTint() {
      return currentTint;
    },
  };
}
