/**
 * Cloudflare Pages Function: /api/room
 * Listen Together (一起听) collaborative room backend powered by Cloudflare KV (`ROOMS_KV`)
 * with an automatic in-memory fallback for local dev.
 *
 * GET  /api/room?code=XXXXXX&uid=...&name=...&since=<rev>
 * POST /api/room { action: 'create'|'join'|'leave'|'sync'|'chat'|'rename', ... }
 */

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MEMBER_COLORS = ['#F25A1C', '#0F8577', '#8E2F6B', '#C99B00', '#2D55C9'];
const ROOM_TTL_SEC = 86400; // 24h rolling TTL
const MEMBER_STALE_MS = 45000;
const HEARTBEAT_WRITE_MS = 14000;
const MAX_MESSAGES = 80;
const MAX_QUEUE = 200;

// In-memory fallback when running locally without a KV binding
const memoryStore = new Map();

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Cache-Control': 'no-store',
    },
  });
}

function cleanStr(v, max = 60) {
  return String(v ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function normalizeCode(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

function generateCode() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

function pickColor(uid) {
  let h = 0;
  const s = String(uid || '');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return MEMBER_COLORS[h % MEMBER_COLORS.length];
}

function sanitizeSong(s) {
  if (!s || typeof s !== 'object') return null;
  const source = cleanStr(s.source, 10).toLowerCase();
  if (!['wy', 'tx', 'kw', 'kg'].includes(source)) return null;
  const id = cleanStr(s.id || s.songmid || s.hash, 120);
  if (!id) return null;
  return {
    id,
    songmid: cleanStr(s.songmid || id, 120),
    hash: s.hash ? cleanStr(s.hash, 120) : null,
    title: cleanStr(s.title, 120) || '未知歌曲',
    artist: cleanStr(s.artist, 120) || '未知歌手',
    album: cleanStr(s.album, 120),
    duration: Number.isFinite(Number(s.duration)) ? Math.max(0, Math.floor(Number(s.duration))) : 0,
    artwork: cleanStr(s.artwork, 500),
    source,
    sourceLabel: cleanStr(s.sourceLabel, 30),
  };
}

function sanitizeQueue(arr) {
  if (!Array.isArray(arr)) return [];
  const out = [];
  for (const item of arr) {
    if (out.length >= MAX_QUEUE) break;
    const s = sanitizeSong(item);
    if (s) out.push(s);
  }
  return out;
}

async function loadRoom(env, code) {
  const key = `room:${code}`;
  if (env?.ROOMS_KV) {
    const raw = await env.ROOMS_KV.get(key);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  }
  return memoryStore.get(key) || null;
}

async function saveRoom(env, room) {
  const key = `room:${room.code}`;
  if (env?.ROOMS_KV) {
    await env.ROOMS_KV.put(key, JSON.stringify(room), { expirationTtl: ROOM_TTL_SEC });
  } else {
    memoryStore.set(key, JSON.parse(JSON.stringify(room)));
  }
}

function pruneMembers(room, now) {
  const before = room.members.length;
  room.members = (room.members || []).filter((m) => now - (m.lastSeen || 0) <= MEMBER_STALE_MS);
  return room.members.length !== before;
}

function upsertMember(room, uid, name, now) {
  if (!uid) return false;
  const cleanName = cleanStr(name, 24) || '黑胶听客';
  const existing = room.members.find((m) => m.uid === uid);
  if (existing) {
    const changed = existing.name !== cleanName || now - (existing.lastSeen || 0) > HEARTBEAT_WRITE_MS;
    existing.name = cleanName;
    existing.lastSeen = now;
    return changed;
  }
  room.members.push({
    uid,
    name: cleanName,
    color: pickColor(uid),
    joinedAt: now,
    lastSeen: now,
  });
  return true;
}

function pushMessage(room, msg) {
  room.messages = Array.isArray(room.messages) ? room.messages : [];
  room.messages.push({
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    type: msg.type === 'chat' ? 'chat' : 'system',
    uid: msg.uid || '',
    name: cleanStr(msg.name, 24),
    color: msg.color || pickColor(msg.uid),
    text: cleanStr(msg.text, 220),
    ts: Date.now(),
  });
  if (room.messages.length > MAX_MESSAGES) {
    room.messages = room.messages.slice(-MAX_MESSAGES);
  }
}

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method === 'OPTIONS') return json({}, 204);

  const now = Date.now();

  if (request.method === 'GET') {
    const url = new URL(request.url);
    const code = normalizeCode(url.searchParams.get('code'));
    const uid = cleanStr(url.searchParams.get('uid'), 64);
    const name = cleanStr(url.searchParams.get('name'), 24);
    const since = Number(url.searchParams.get('since') || 0);

    if (!code || code.length < 4) return json({ code: 400, message: '房间号无效' }, 400);
    const room = await loadRoom(env, code);
    if (!room) return json({ code: 404, message: '房间不存在或已过期' }, 404);

    let dirty = pruneMembers(room, now);
    if (uid && room.members.some((m) => m.uid === uid)) {
      if (upsertMember(room, uid, name, now)) dirty = true;
    }
    if (dirty) {
      room.updatedAt = now;
      await saveRoom(env, room);
    }

    if (since > 0 && since === room.rev && !dirty) {
      return json({ code: 0, unchanged: true, rev: room.rev, serverNow: now });
    }
    return json({ code: 0, room, serverNow: now });
  }

  if (request.method !== 'POST') {
    return json({ code: 405, message: 'Method Not Allowed' }, 405);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ code: 400, message: '请求体 JSON 格式错误' }, 400);
  }

  const action = cleanStr(body?.action, 20).toLowerCase();
  const uid = cleanStr(body?.uid, 64) || `u_${Math.random().toString(36).slice(2, 10)}`;
  const name = cleanStr(body?.name, 24) || '黑胶听客';

  if (action === 'create') {
    let code = generateCode();
    for (let i = 0; i < 4; i++) {
      if (!(await loadRoom(env, code))) break;
      code = generateCode();
    }
    const queue = sanitizeQueue(body?.queue);
    const currentIndex = queue.length
      ? Math.max(0, Math.min(Number(body?.currentIndex) || 0, queue.length - 1))
      : -1;
    const position = Math.max(0, Number(body?.position) || 0);
    const playing = Boolean(body?.playing && currentIndex >= 0);

    const room = {
      code,
      rev: 1,
      createdAt: now,
      updatedAt: now,
      playback: {
        queue,
        currentIndex,
        position,
        playing,
        updatedAt: now,
        updatedBy: uid,
      },
      members: [],
      messages: [],
    };
    upsertMember(room, uid, name, now);
    pushMessage(room, { type: 'system', uid, name, text: `${name} 创建了房间 ${code}` });
    await saveRoom(env, room);
    return json({ code: 0, room, serverNow: now });
  }

  const code = normalizeCode(body?.code);
  if (!code || code.length < 4) return json({ code: 400, message: '请输入 6 位房间号' }, 400);

  const room = await loadRoom(env, code);
  if (!room) return json({ code: 404, message: '房间不存在或已过期' }, 404);

  pruneMembers(room, now);

  if (action === 'join') {
    const alreadyIn = room.members.some((m) => m.uid === uid);
    upsertMember(room, uid, name, now);
    if (!alreadyIn) {
      pushMessage(room, { type: 'system', uid, name, text: `${name} 加入了房间` });
    }
    room.rev += 1;
    room.updatedAt = now;
    await saveRoom(env, room);
    return json({ code: 0, room, serverNow: now });
  }

  if (action === 'leave') {
    const existed = room.members.some((m) => m.uid === uid);
    room.members = room.members.filter((m) => m.uid !== uid);
    if (existed) {
      pushMessage(room, { type: 'system', uid, name, text: `${name} 离开了房间` });
      room.rev += 1;
      room.updatedAt = now;
      await saveRoom(env, room);
    }
    return json({ code: 0, left: true, serverNow: now });
  }

  if (action === 'rename') {
    upsertMember(room, uid, name, now);
    room.rev += 1;
    room.updatedAt = now;
    await saveRoom(env, room);
    return json({ code: 0, room, serverNow: now });
  }

  if (action === 'chat') {
    const text = cleanStr(body?.text, 200);
    if (!text) return json({ code: 400, message: '消息不能为空' }, 400);
    upsertMember(room, uid, name, now);
    pushMessage(room, { type: 'chat', uid, name, text });
    room.rev += 1;
    room.updatedAt = now;
    await saveRoom(env, room);
    return json({ code: 0, room, serverNow: now });
  }

  if (action === 'sync') {
    upsertMember(room, uid, name, now);
    const pb = body?.playback || {};
    const nextQueue = Array.isArray(pb.queue) ? sanitizeQueue(pb.queue) : room.playback.queue;
    const nextIndex = typeof pb.currentIndex === 'number'
      ? (nextQueue.length ? Math.max(-1, Math.min(pb.currentIndex, nextQueue.length - 1)) : -1)
      : room.playback.currentIndex;
    const nextPos = Number.isFinite(Number(pb.position)) ? Math.max(0, Number(pb.position)) : room.playback.position;
    const nextPlaying = typeof pb.playing === 'boolean' ? pb.playing : room.playback.playing;

    room.playback = {
      queue: nextQueue,
      currentIndex: nextIndex,
      position: nextPos,
      playing: nextPlaying && nextIndex >= 0,
      updatedAt: now,
      updatedBy: uid,
    };

    const eventText = cleanStr(body?.eventText, 120);
    if (eventText) {
      pushMessage(room, { type: 'system', uid, name, text: eventText });
    }
    room.rev += 1;
    room.updatedAt = now;
    await saveRoom(env, room);
    return json({ code: 0, room, serverNow: now });
  }

  return json({ code: 400, message: `未知操作: ${action}` }, 400);
}
