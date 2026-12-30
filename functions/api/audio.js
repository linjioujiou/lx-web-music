/**
 * Cloudflare Pages Function: /api/audio
 * Same-origin HTTP Range audio proxy fallback for whitelisted music CDNs
 * when direct browser playback fails due to HTTP-only CDNs, TLS, or Referer restrictions.
 */

const ALLOWED_HOST_RE =
  /(?:^|\.)(?:tc\.qq\.com|qqmusic\.qq\.com|y\.qq\.com|music\.126\.net|kuwo\.cn|kugou\.com|migu\.cn|gtimg\.cn)$/i;

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

function corsHeaders(extra = {}) {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Range',
    'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges, Content-Type',
    ...extra,
  };
}

export async function onRequest(context) {
  const { request } = context;
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405, headers: corsHeaders() });
  }

  const { searchParams } = new URL(request.url);
  const rawUrl = (searchParams.get('url') || '').trim();
  if (!rawUrl) {
    return new Response('Missing url', { status: 400, headers: corsHeaders() });
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return new Response('Invalid url', { status: 400, headers: corsHeaders() });
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return new Response('Unsupported protocol', { status: 400, headers: corsHeaders() });
  }
  if (!ALLOWED_HOST_RE.test(parsed.hostname)) {
    return new Response('Host not allowed', { status: 403, headers: corsHeaders() });
  }

  const reqHeaders = new Headers({
    'User-Agent': UA,
    Accept: '*/*',
  });
  const range = request.headers.get('Range');
  if (range) reqHeaders.set('Range', range);

  if (/qq\.com$/i.test(parsed.hostname)) reqHeaders.set('Referer', 'https://y.qq.com/');
  else if (/126\.net$/i.test(parsed.hostname)) reqHeaders.set('Referer', 'https://music.163.com/');
  else if (/kuwo\.cn$/i.test(parsed.hostname)) reqHeaders.set('Referer', 'https://www.kuwo.cn/');
  else if (/kugou\.com$/i.test(parsed.hostname)) reqHeaders.set('Referer', 'https://www.kugou.com/');

  try {
    const upstream = await fetch(parsed.toString(), {
      method: request.method,
      headers: reqHeaders,
      redirect: 'follow',
    });

    const outHeaders = new Headers(corsHeaders({
      'Content-Type': upstream.headers.get('Content-Type') || 'audio/mpeg',
      'Accept-Ranges': upstream.headers.get('Accept-Ranges') || 'bytes',
      'Cache-Control': 'private, max-age=300',
    }));
    const contentLength = upstream.headers.get('Content-Length');
    const contentRange = upstream.headers.get('Content-Range');
    if (contentLength) outHeaders.set('Content-Length', contentLength);
    if (contentRange) outHeaders.set('Content-Range', contentRange);

    return new Response(request.method === 'HEAD' ? null : upstream.body, {
      status: upstream.status,
      headers: outHeaders,
    });
  } catch (err) {
    return new Response(err?.message || 'Upstream audio fetch failed', {
      status: 502,
      headers: corsHeaders(),
    });
  }
}
