/**
 * Cloudflare Pages Function: /api/room
 * Sonify-inspired Listen Together backend backed by Cloudflare KV (env.ROOMS_KV),
 * with an in-memory fallback for local development.
 *
 * Features aligned with XiaoZhi0729/Sonify:
 *  - Public Square & My Rooms index (privacy: 1 = public, 2 = private)
 *  - Room Preview (liveness check before joining)
 *  - Owner / Guest roles (owner controls playback & queue; guests follow & order songs)
 *  - Order Song queue with Owner Approve / Reject
 *  - Hold-to-Dismiss Room (explicit dissolution signal for connected guests)
 *  - Real-time playback state with server timestamp & chat/activity stream
 */

const ROOM_PREFIX = 'room:v2:';
const INDEX_KEY = 'room_index:v2';
const ROOM_TTL_SEC = 86400; // 24h rolling TTL
const MEMBER_TIMEOUT_MS = 45000;
const HEARTBEAT_WRITE_GAP_MS = 14000;
const MAX_MESSAGES = 80;
const MAX_QUEUE = 100;
const MAX_ORDERS = 30;
const MAX_INDEX_ROOMS = 60;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const AVATAR_PALETTE = [
  '#E04F16', '#2A63C9', '#1F8A5B', '#B53876',
  '#7A46C7', '#C97B18', '#0E7C86', '#9E3A2E',
];

const memoryStore = new Map();

function corsHeaders(extra = {}) {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    ...extra,
  };
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: corsHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    }),
  });
}

async function kvGet(env, key) {
  if (env?.ROOMS_KV) {
    const raw = await env.ROOMS_KV.get(key);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  }
  const hit = memoryStore.get(key);
  if (!hit) return null;
  if (hit.expiresAt && hit.expiresAt < Date.now()) {
    memoryStore.delete(key);
    return null;
  }
  return structuredClone(hit.value);
}

async function kvPut(env, key, value, ttlSec = ROOM_TTL_SEC) {
  if (env?.ROOMS_KV) {
    await env.ROOMS_KV.put(key, JSON.stringify(value), { expirationTtl: ttlSec });
    return;
  }
  memoryStore.set(key, {
    value: structuredClone(value),
    expiresAt: Date.now() + ttlSec * 1000,
  });
}

async function getRoom(env, code) {
  return kvGet(env, ROOM_PREFIX + code);
}

async function saveRoom(env, room) {
  await kvPut(env, ROOM_PREFIX + room.code, room, ROOM_TTL_SEC);
}

function generateCode() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < 6; i++) out += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  return out;
}

function pickColor(uid) {
  let h = 0;
  for (let i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) >>> 0;
  return AVATAR_PALETTE[h % AVATAR_PALETTE.length];
}

function sanitizeText(s, maxLen = 200) {
  return String(s || '').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function sanitizeCode(code) {
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

function sanitizeSong(song) {
  if (!song || typeof song !== 'object') return null;
  const id = String(song.id || song.songmid || song.hash || '').trim();
  if (!id) return null;
  return {
    id,
    songmid: String(song.songmid || id),
    hash: song.hash ? String(song.hash) : null,
    title: sanitizeText(song.title || '未知歌曲', 120),
    artist: sanitizeText(song.artist || '未知歌手', 120),
    album: sanitizeText(song.album || '', 120),
    duration: Number(song.duration) || 0,
    artwork: String(song.artwork || '').slice(0, 500),
    types: Array.isArray(song.types) ? song.types.slice(0, 6) : [],
    source: String(song.source || 'wy').slice(0, 12),
    sourceLabel: sanitizeText(song.sourceLabel || '', 30),
  };
}

function songKey(song) {
  if (!song) return '';
  return `${song.source || 'wy'}:${song.id || song.songmid || song.hash || ''}`;
}

function pushMessage(room, msg) {
  room.messages = Array.isArray(room.messages) ? room.messages : [];
  room.messages.push({
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ts: Date.now(),
    ...msg,
  });
  if (room.messages.length > MAX_MESSAGES) {
    room.messages = room.messages.slice(-MAX_MESSAGES);
  }
}

function pruneMembers(room, now) {
  const before = room.members.length;
  room.members = room.members.filter((m) => now - (m.lastSeen || 0) <= MEMBER_TIMEOUT_MS);
  return room.members.length !== before;
}

function canControlRoom(room, uid) {
  if (!room || !uid) return false;
  return room.ownerUid === uid || (room.tempHostUid && room.tempHostUid === uid);
}

function reconcileHost(room, now) {
  if (!room || !Array.isArray(room.members)) return false;
  let changed = false;
  const ownerOnline = room.members.some((m) => m.uid === room.ownerUid);
  if (ownerOnline) {
    if (room.tempHostUid) {
      room.tempHostUid = '';
      room.tempHostName = '';
      changed = true;
    }
  } else if (room.members.length > 0) {
    const tempOnline = room.tempHostUid && room.members.some((m) => m.uid === room.tempHostUid);
    if (!tempOnline) {
      const nextHost = room.members[0];
      room.tempHostUid = nextHost.uid;
      room.tempHostName = nextHost.name;
      pushMessage(room, { type: 'sys', text: `原房主暂离，由 ${nextHost.name} 临时接管播控` });
      changed = true;
    }
  } else if (room.tempHostUid) {
    room.tempHostUid = '';
    room.tempHostName = '';
    changed = true;
  }
  if (room.vote && (room.vote.expiresAt || 0) <= now) {
    room.vote = null;
    changed = true;
  }
  return changed;
}

function sanitizePublicRoom(room) {
  if (!room) return null;
  const { password, ...rest } = room;
  return { ...rest, hasPassword: Boolean(password) };
}

function buildRoomBrief(room) {
  const curSong =
    Array.isArray(room.playback?.queue) && room.playback.currentIndex >= 0
      ? room.playback.queue[room.playback.currentIndex] || null
      : null;
  return {
    code: room.code,
    name: room.name || `${room.ownerName || '听友'}的房间`,
    notice: room.notice || '',
    privacy: room.privacy ?? 1,
    hasPassword: Boolean(room.password),
    capacity: room.capacity || 20,
    ownerUid: room.ownerUid || '',
    ownerName: room.ownerName || '房主',
    tempHostUid: room.tempHostUid || '',
    tempHostName: room.tempHostName || '',
    memberCount: Array.isArray(room.members) ? room.members.length : 0,
    currentSongName: curSong?.title || '',
    currentArtistName: curSong?.artist || '',
    currentCover: curSong?.artwork || '',
    playing: Boolean(room.playback?.playing),
    updatedAt: room.updatedAt || room.createdAt || Date.now(),
  };
}

async function updateRoomIndex(env, room, remove = false) {
  const raw = await kvGet(env, INDEX_KEY);
  let list = Array.isArray(raw) ? raw : [];
  const now = Date.now();
  list = list.filter((item) => {
    if (!item || !item.code) return false;
    if (item.code === room.code) return false;
    // Prune stale index entries (> 2h without activity)
    return now - (item.updatedAt || 0) < 7200000;
  });
  if (!remove && !room.dissolved && room.privacy === 1 && room.members.length > 0) {
    list.unshift(buildRoomBrief(room));
  }
  list.sort((a, b) => (b.memberCount - a.memberCount) || (b.updatedAt - a.updatedAt));
  if (list.length > MAX_INDEX_ROOMS) list = list.slice(0, MAX_INDEX_ROOMS);
  await kvPut(env, INDEX_KEY, list, ROOM_TTL_SEC);
}

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }

  try {
    if (request.method === 'GET') return await handleGet(request, env);
    if (request.method === 'POST') return await handlePost(request, env);
    return json({ code: 405, message: 'Method Not Allowed' }, 405);
  } catch (err) {
    return json({ code: 500, message: err?.message || '房间服务异常' }, 500);
  }
}

async function handleGet(request, env) {
  const { searchParams } = new URL(request.url);
  const action = (searchParams.get('action') || '').trim();
  const now = Date.now();

  // Ultra-fast zero-KV NTP clock calibration endpoint (inspired by Yueby/music-together)
  if (action === 'ping') {
    return json({ code: 0, serverNow: now });
  }

  if (action === 'square') {
    const raw = await kvGet(env, INDEX_KEY);
    const list = (Array.isArray(raw) ? raw : []).filter(
      (r) => r && r.code && r.privacy === 1 && r.memberCount > 0 && now - (r.updatedAt || 0) < 3600000
    );
    return json({ code: 0, rooms: list, serverNow: now });
  }

  if (action === 'preview') {
    const code = sanitizeCode(searchParams.get('code'));
    if (!code) return json({ code: 400, message: '缺少房间号' }, 400);
    const room = await getRoom(env, code);
    if (!room || room.dissolved) {
      return json({ code: 0, alive: false, dissolved: true, serverNow: now });
    }
    pruneMembers(room, now);
    return json({
      code: 0,
      alive: true,
      dissolved: false,
      brief: buildRoomBrief(room),
      members: room.members,
      serverNow: now,
    });
  }

  const code = sanitizeCode(searchParams.get('code'));
  const uid = sanitizeText(searchParams.get('uid'), 48);
  const name = sanitizeText(searchParams.get('name'), 24);
  const since = Number(searchParams.get('since') || 0);

  if (!code) return json({ code: 400, message: '缺少房间号' }, 400);
  const room = await getRoom(env, code);
  if (!room) return json({ code: 404, dissolved: true, message: '房间不存在或已过期' }, 404);
  if (room.dissolved) {
    return json({ code: 410, dissolved: true, message: '房主已解散该房间' }, 410);
  }

  let dirty = pruneMembers(room, now);
  if (reconcileHost(room, now)) dirty = true;
  if (uid) {
    const me = room.members.find((m) => m.uid === uid);
    if (me) {
      if (name && me.name !== name) {
        me.name = name;
        if (room.ownerUid === uid) room.ownerName = name;
        if (room.tempHostUid === uid) room.tempHostName = name;
        dirty = true;
      }
      if (now - (me.lastSeen || 0) > HEARTBEAT_WRITE_GAP_MS) {
        me.lastSeen = now;
        dirty = true;
      }
    }
  }

  if (dirty) {
    room.rev += 1;
    room.updatedAt = now;
    await saveRoom(env, room);
    if (room.privacy === 1) await updateRoomIndex(env, room);
  }

  if (since > 0 && since >= room.rev) {
    return json({ code: 0, unchanged: true, rev: room.rev, serverNow: now });
  }

  return json({ code: 0, room: sanitizePublicRoom(room), brief: buildRoomBrief(room), serverNow: now });
}

async function handlePost(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ code: 400, message: '无效的 JSON 请求体' }, 400);
  }

  const action = String(body?.action || '').trim();
  const uid = sanitizeText(body?.uid, 48);
  const name = sanitizeText(body?.name, 24) || '黑胶听客';
  const now = Date.now();

  if (!uid) return json({ code: 400, message: '缺少用户标识 uid' }, 400);

  if (action === 'create') {
    let code = generateCode();
    for (let i = 0; i < 4; i++) {
      const exists = await getRoom(env, code);
      if (!exists || exists.dissolved) break;
      code = generateCode();
    }

    const roomName = sanitizeText(body?.roomName, 36) || `${name}的一起听`;
    const notice = sanitizeText(body?.notice, 80);
    const password = sanitizeText(body?.password, 24);
    const privacy = Number(body?.privacy) === 2 ? 2 : 1; // 1=公开广场, 2=私密
    const capacity = Math.min(Math.max(parseInt(body?.capacity || '20', 10) || 20, 2), 50);

    const rawQueue = Array.isArray(body?.queue) ? body.queue : [];
    const queue = rawQueue.map(sanitizeSong).filter(Boolean).slice(0, MAX_QUEUE);
    const currentIndex =
      typeof body?.currentIndex === 'number' && body.currentIndex >= 0 && body.currentIndex < queue.length
        ? body.currentIndex
        : queue.length ? 0 : -1;

    const room = {
      code,
      name: roomName,
      notice,
      password,
      privacy,
      capacity,
      ownerUid: uid,
      ownerName: name,
      tempHostUid: '',
      tempHostName: '',
      vote: null,
      createdAt: now,
      updatedAt: now,
      rev: 1,
      dissolved: false,
      members: [{ uid, name, color: pickColor(uid), joinedAt: now, lastSeen: now }],
      playback: {
        queue,
        currentIndex,
        playing: Boolean(body?.playing) && currentIndex >= 0,
        positionMs: Math.max(0, Math.round(Number(body?.positionMs) || 0)),
        playMode: ['order', 'single', 'random'].includes(body?.playMode) ? body.playMode : 'order',
        updatedAtMs: now,
        updatedBy: uid,
        updatedByName: name,
      },
      orders: [],
      messages: [],
    };
    pushMessage(room, {
      type: 'sys',
      text: `${name} 创建了${privacy === 1 ? '公开' : '私密'}${password ? '加密' : ''}房间「${roomName}」`,
    });

    await saveRoom(env, room);
    if (privacy === 1) await updateRoomIndex(env, room);
    return json({ code: 0, room: sanitizePublicRoom(room), brief: buildRoomBrief(room), serverNow: now });
  }

  const code = sanitizeCode(body?.code);
  if (!code) return json({ code: 400, message: '请输入有效的房间号' }, 400);

  const room = await getRoom(env, code);
  if (!room) return json({ code: 404, dissolved: true, message: '房间不存在或已过期' }, 404);
  if (room.dissolved && action !== 'leave') {
    return json({ code: 410, dissolved: true, message: '该房间已被房主解散' }, 410);
  }

  pruneMembers(room, now);
  room.orders = Array.isArray(room.orders) ? room.orders : [];

  if (action === 'join') {
    let me = room.members.find((m) => m.uid === uid);
    if (!me) {
      if (room.password && room.ownerUid !== uid) {
        const inputPwd = sanitizeText(body?.password, 24);
        if (inputPwd !== room.password) {
          return json({ code: 403, needPassword: true, message: inputPwd ? '房间密码不正确' : '该房间需要密码才能加入' }, 403);
        }
      }
      if (room.members.length >= (room.capacity || 20) && room.ownerUid !== uid) {
        return json({ code: 403, message: '房间人数已满' }, 403);
      }
      me = { uid, name, color: pickColor(uid), joinedAt: now, lastSeen: now };
      room.members.push(me);
      pushMessage(room, {
        type: 'sys',
        text: room.ownerUid === uid ? `房主 ${name} 回到了房间` : `${name} 加入了房间`,
      });
    } else {
      me.name = name;
      me.lastSeen = now;
    }
    reconcileHost(room, now);
    room.rev += 1;
    room.updatedAt = now;
    await saveRoom(env, room);
    if (room.privacy === 1) await updateRoomIndex(env, room);
    return json({ code: 0, room: sanitizePublicRoom(room), brief: buildRoomBrief(room), serverNow: now });
  }

  if (action === 'leave') {
    const before = room.members.length;
    room.members = room.members.filter((m) => m.uid !== uid);
    if (room.members.length !== before) {
      pushMessage(room, {
        type: 'sys',
        text: room.ownerUid === uid ? `房主 ${name} 暂时离开了房间` : `${name} 离开了房间`,
      });
      reconcileHost(room, now);
      room.rev += 1;
      room.updatedAt = now;
      await saveRoom(env, room);
      if (room.privacy === 1) await updateRoomIndex(env, room);
    }
    return json({ code: 0, serverNow: now });
  }

  if (action === 'dismiss') {
    if (room.ownerUid !== uid) {
      return json({ code: 403, message: '仅房主可解散房间' }, 403);
    }
    room.dissolved = true;
    room.members = [];
    pushMessage(room, { type: 'sys', text: `房主 ${name} 解散了房间` });
    room.rev += 1;
    room.updatedAt = now;
    await saveRoom(env, room);
    await updateRoomIndex(env, room, true);
    return json({ code: 0, dissolved: true, serverNow: now });
  }

  // Ensure member presence for active actions
  let me = room.members.find((m) => m.uid === uid);
  if (!me) {
    me = { uid, name, color: pickColor(uid), joinedAt: now, lastSeen: now };
    room.members.push(me);
  } else {
    me.name = name;
    me.lastSeen = now;
  }

  if (action === 'sync') {
    if (!canControlRoom(room, uid)) {
      return json({ code: 403, message: '当前为听众身份，仅房主/临时主持可控制房间播放' }, 403);
    }
    const prevIdx = room.playback.currentIndex;
    if (Array.isArray(body.queue)) {
      room.playback.queue = body.queue.map(sanitizeSong).filter(Boolean).slice(0, MAX_QUEUE);
    }
    if (typeof body.currentIndex === 'number') {
      room.playback.currentIndex =
        body.currentIndex >= 0 && body.currentIndex < room.playback.queue.length
          ? body.currentIndex
          : -1;
    }
    if (room.playback.currentIndex !== prevIdx) {
      room.vote = null;
    }
    if (typeof body.playing === 'boolean') room.playback.playing = body.playing;
    if (typeof body.positionMs === 'number' && Number.isFinite(body.positionMs)) {
      room.playback.positionMs = Math.max(0, Math.round(body.positionMs));
    }
    if (['order', 'single', 'random'].includes(body.playMode)) {
      room.playback.playMode = body.playMode;
    }
    room.playback.updatedAtMs = now;
    room.playback.updatedBy = uid;
    room.playback.updatedByName = name;

    const eventText = sanitizeText(body.eventText, 120);
    if (eventText) pushMessage(room, { type: 'sys', text: eventText });

    room.rev += 1;
    room.updatedAt = now;
    await saveRoom(env, room);
    if (room.privacy === 1) await updateRoomIndex(env, room);
    return json({ code: 0, room: sanitizePublicRoom(room), brief: buildRoomBrief(room), serverNow: now });
  }

  if (action === 'vote_skip') {
    if (!room.playback.queue.length || room.playback.currentIndex < 0) {
      return json({ code: 400, message: '当前没有正在播放的歌曲' }, 400);
    }
    if (room.vote && (room.vote.expiresAt <= now || room.vote.trackIndex !== room.playback.currentIndex)) {
      room.vote = null;
    }
    if (!room.vote) {
      room.vote = {
        type: 'skip',
        trackIndex: room.playback.currentIndex,
        startedBy: uid,
        startedByName: name,
        voters: [uid],
        expiresAt: now + 30000,
      };
      pushMessage(room, { type: 'sys', text: `${name} 发起了「投票切歌」` });
    } else if (!room.vote.voters.includes(uid)) {
      room.vote.voters.push(uid);
    }

    const needed = Math.max(1, Math.ceil(room.members.length / 2));
    let passed = false;
    if (room.vote.voters.length >= needed) {
      passed = true;
      const nextIdx = (room.playback.currentIndex + 1) % room.playback.queue.length;
      const nextSong = room.playback.queue[nextIdx];
      room.playback.currentIndex = nextIdx;
      room.playback.positionMs = 0;
      room.playback.playing = true;
      room.playback.updatedAtMs = now;
      room.playback.updatedBy = uid;
      room.playback.updatedByName = name;
      room.vote = null;
      pushMessage(room, {
        type: 'sys',
        text: `投票切歌通过，已切换至《${nextSong?.title || '下一首'}》`,
      });
    }
    room.rev += 1;
    room.updatedAt = now;
    await saveRoom(env, room);
    if (room.privacy === 1) await updateRoomIndex(env, room);
    return json({ code: 0, passed, needed, room: sanitizePublicRoom(room), serverNow: now });
  }

  if (action === 'order_song') {
    const song = sanitizeSong(body.song);
    if (!song) return json({ code: 400, message: '无效的歌曲信息' }, 400);
    const key = songKey(song);
    if (room.orders.some((o) => songKey(o.song) === key)) {
      return json({ code: 0, duplicate: true, room: sanitizePublicRoom(room), serverNow: now });
    }
    if (room.orders.length >= MAX_ORDERS) {
      return json({ code: 400, message: '点歌队列已满，请等待房主处理' }, 400);
    }
    room.orders.push({
      id: `ord_${now}_${Math.random().toString(36).slice(2, 6)}`,
      song,
      orderUid: uid,
      orderName: name,
      createdAt: now,
    });
    pushMessage(room, { type: 'sys', text: `${name} 向房主点播了《${song.title}》` });
    room.rev += 1;
    room.updatedAt = now;
    await saveRoom(env, room);
    return json({ code: 0, room: sanitizePublicRoom(room), serverNow: now });
  }

  if (action === 'approve_order') {
    if (!canControlRoom(room, uid)) {
      return json({ code: 403, message: '仅房主/临时主持可审核点歌' }, 403);
    }
    const orderId = sanitizeText(body.orderId, 64);
    const idx = room.orders.findIndex((o) => o.id === orderId);
    if (idx < 0) return json({ code: 404, message: '该点歌记录已处理' }, 404);
    const [entry] = room.orders.splice(idx, 1);
    const existsIdx = room.playback.queue.findIndex((s) => songKey(s) === songKey(entry.song));
    let targetIndex = existsIdx;
    if (existsIdx < 0) {
      room.playback.queue.push(entry.song);
      targetIndex = room.playback.queue.length - 1;
    }
    const playNow = Boolean(body.playNow) || room.playback.currentIndex < 0;
    if (playNow) {
      room.playback.currentIndex = targetIndex;
      room.playback.playing = true;
      room.playback.positionMs = 0;
      room.playback.updatedAtMs = now;
      room.playback.updatedBy = uid;
      room.playback.updatedByName = name;
    }
    pushMessage(room, {
      type: 'sys',
      text: `房主同意了 ${entry.orderName} 点播的《${entry.song.title}》`,
    });
    room.rev += 1;
    room.updatedAt = now;
    await saveRoom(env, room);
    if (room.privacy === 1) await updateRoomIndex(env, room);
    return json({ code: 0, room: sanitizePublicRoom(room), approvedSong: entry.song, targetIndex, playNow, serverNow: now });
  }

  if (action === 'reject_order') {
    const orderId = sanitizeText(body.orderId, 64);
    const idx = room.orders.findIndex((o) => o.id === orderId);
    if (idx < 0) return json({ code: 0, room: sanitizePublicRoom(room), serverNow: now });
    const entry = room.orders[idx];
    if (room.ownerUid !== uid && entry.orderUid !== uid) {
      return json({ code: 403, message: '无权移除该点歌' }, 403);
    }
    room.orders.splice(idx, 1);
    room.rev += 1;
    room.updatedAt = now;
    await saveRoom(env, room);
    return json({ code: 0, room: sanitizePublicRoom(room), serverNow: now });
  }

  if (action === 'chat') {
    const text = sanitizeText(body.text, 200);
    if (!text) return json({ code: 400, message: '消息不能为空' }, 400);
    pushMessage(room, {
      type: 'chat',
      uid,
      name,
      color: me.color,
      text,
    });
    room.rev += 1;
    room.updatedAt = now;
    await saveRoom(env, room);
    return json({ code: 0, room: sanitizePublicRoom(room), serverNow: now });
  }

  if (action === 'rename') {
    me.name = name;
    if (room.ownerUid === uid) room.ownerName = name;
    room.rev += 1;
    room.updatedAt = now;
    await saveRoom(env, room);
    if (room.privacy === 1) await updateRoomIndex(env, room);
    return json({ code: 0, room: sanitizePublicRoom(room), serverNow: now });
  }

  return json({ code: 400, message: `未知操作: ${action}` }, 400);
}
