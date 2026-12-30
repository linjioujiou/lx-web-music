/**
 * Sonify Listen Together Core Engine (ported from XiaoZhi0729/Sonify)
 * - projectRemotePosition & decideSync state machine
 * - EWMA seek latency lead compensation + idempotent seek window
 * - Pre-room playback snapshot capture / restore
 * - Local "My Rooms" & dissolved rooms registry
 */
(function (global) {
  'use strict';

  const PLAYING_SYNC_DRIFT_TOLERANCE_MS = 2200;
  const RATE_NUDGE_MIN_DRIFT_MS = 350;
  const RATE_NUDGE_SETTLE_MS = 150;
  const PAUSED_SYNC_DRIFT_TOLERANCE_MS = 1200;
  const FORCE_SYNC_DRIFT_TOLERANCE_MS = 350;
  const SEEK_IDEMPOTENT_WINDOW_MS = 2500;
  const SEEK_LATENCY_SAMPLE_MIN_MS = 60;
  const SEEK_LATENCY_LEAD_CAP_MS = 1200;

  const MY_ROOMS_KEY = 'lx_lt_my_rooms_v2';
  const DISSOLVED_KEY = 'lx_lt_dissolved_v2';
  const MAX_MY_ROOMS = 24;
  const MAX_DISSOLVED = 100;

  function roomSongKey(song) {
    if (!song) return '';
    return `${song.source || 'wy'}:${song.hash || song.songmid || song.id || ''}`;
  }

  /**
   * NTP-style half-RTT server clock offset EWMA.
   */
  function updateServerClockOffset(currentOffsetMs, hasSample, serverNow, reqStartMs, reqEndMs) {
    if (!Number.isFinite(serverNow)) return currentOffsetMs || 0;
    const rtt = Math.max(0, Math.min(4000, (reqEndMs || Date.now()) - (reqStartMs || Date.now())));
    const midpoint = (reqStartMs || Date.now()) + rtt / 2;
    const sample = Math.round(serverNow - midpoint);
    if (!hasSample) return sample;
    return Math.round(currentOffsetMs * 0.75 + sample * 0.25);
  }

  /**
   * Project remote playback position forward continuously in milliseconds when playing.
   */
  function projectRemotePosition(remote, nowMs) {
    if (!remote) return 0;
    const base = Math.max(0, Number(remote.positionMs) || 0);
    if (!remote.playing) return base;
    const updatedAt = Number(remote.updatedAtMs) || nowMs;
    const elapsedMs = Math.max(0, nowMs - updatedAt);
    return base + elapsedMs;
  }

  function buildSeekKey(roomCode, songKey, updatedAtMs, positionMs) {
    return `${roomCode}:${songKey}:${updatedAtMs}:${Math.round(positionMs)}`;
  }

  function shouldApplyRemoteSeek({
    targetMs,
    playbackReady,
    seekKey,
    lastSeekKey,
    nowMs,
    lastSeekAtMs,
    idempotentWindowMs = SEEK_IDEMPOTENT_WINDOW_MS,
  }) {
    if (targetMs <= 0) return false;
    if (!playbackReady) return false;
    if (seekKey === lastSeekKey && nowMs - lastSeekAtMs < idempotentWindowMs) return false;
    return true;
  }

  function seekLatencyLeadMs(ewmaMs) {
    return Math.max(0, Math.min(SEEK_LATENCY_LEAD_CAP_MS, Math.round(Number(ewmaMs) || 0)));
  }

  function updateSeekLatencyEwma(currentMs, elapsedMs) {
    if (!Number.isFinite(elapsedMs) || elapsedMs < SEEK_LATENCY_SAMPLE_MIN_MS) return currentMs || 0;
    if (!currentMs || currentMs <= 0) return Math.round(elapsedMs);
    return Math.round(currentMs * 0.7 + elapsedMs * 0.3);
  }

  /**
   * Sonify decideSync() state machine.
   * Returns { action: 'NONE' | 'SWITCH_SONG' | 'RESUME' | 'PAUSE' | 'SEEK', targetIndex?, targetPositionMs? }
   */
  function decideSync({
    localSongKey,
    localPlaying,
    localPositionMs,
    remote,
    nowMs,
    guestLocallyPaused = false,
    force = false,
  }) {
    if (!remote || !Array.isArray(remote.queue) || remote.currentIndex < 0) {
      return { action: 'NONE' };
    }
    const remoteSong = remote.queue[remote.currentIndex];
    const remoteKey = roomSongKey(remoteSong);
    if (!remoteKey) return { action: 'NONE' };

    if (!localSongKey || localSongKey !== remoteKey) {
      return {
        action: 'SWITCH_SONG',
        targetIndex: remote.currentIndex,
        targetPositionMs: projectRemotePosition(remote, nowMs),
      };
    }

    // Respect guest's intentional local pause unless force-syncing
    if (!force && guestLocallyPaused && remote.playing && !localPlaying) {
      return { action: 'NONE' };
    }

    if (remote.playing && !localPlaying) {
      return {
        action: 'RESUME',
        targetPositionMs: projectRemotePosition(remote, nowMs),
      };
    }
    if (!remote.playing && localPlaying) {
      return { action: 'PAUSE' };
    }

    if (remote.playing && localPlaying) {
      const projected = projectRemotePosition(remote, nowMs);
      const driftMs = projected - localPositionMs; // >0 means local is behind remote
      const absDrift = Math.abs(driftMs);
      const tolerance = force ? FORCE_SYNC_DRIFT_TOLERANCE_MS : PLAYING_SYNC_DRIFT_TOLERANCE_MS;
      if (absDrift > tolerance) {
        return { action: 'SEEK', targetPositionMs: projected, driftMs };
      }
      if (!force && absDrift > RATE_NUDGE_MIN_DRIFT_MS) {
        const rate = driftMs > 0 ? (absDrift > 1100 ? 1.06 : 1.035) : (absDrift > 1100 ? 0.94 : 0.965);
        return { action: 'RATE_NUDGE', targetPositionMs: projected, driftMs, rate };
      }
      return { action: 'NONE', targetPositionMs: projected, driftMs };
    }

    if (!remote.playing && !localPlaying) {
      const tolerance = force ? FORCE_SYNC_DRIFT_TOLERANCE_MS : PAUSED_SYNC_DRIFT_TOLERANCE_MS;
      const target = Math.max(0, Number(remote.positionMs) || 0);
      if (Math.abs(target - localPositionMs) > tolerance) {
        return { action: 'SEEK', targetPositionMs: target };
      }
    }

    return { action: 'NONE' };
  }

  // ---- Local "My Rooms" & Dissolved Room Registry ----
  function loadDissolvedSet() {
    try {
      const raw = JSON.parse(localStorage.getItem(DISSOLVED_KEY) || '[]');
      return new Set(Array.isArray(raw) ? raw : []);
    } catch {
      return new Set();
    }
  }

  function markRoomDissolved(code) {
    if (!code) return;
    const set = loadDissolvedSet();
    set.add(code);
    const arr = Array.from(set).slice(-MAX_DISSOLVED);
    try { localStorage.setItem(DISSOLVED_KEY, JSON.stringify(arr)); } catch { /* ignore */ }
    removeMyRoom(code);
  }

  function loadMyRooms() {
    try {
      const raw = JSON.parse(localStorage.getItem(MY_ROOMS_KEY) || '[]');
      const dissolved = loadDissolvedSet();
      return (Array.isArray(raw) ? raw : []).filter((r) => r && r.code && !dissolved.has(r.code));
    } catch {
      return [];
    }
  }

  function saveMyRoomBrief(brief, isOwner) {
    if (!brief || !brief.code) return;
    const list = loadMyRooms().filter((r) => r.code !== brief.code);
    list.unshift({
      ...brief,
      isOwner: Boolean(isOwner),
      visitedAt: Date.now(),
    });
    try {
      localStorage.setItem(MY_ROOMS_KEY, JSON.stringify(list.slice(0, MAX_MY_ROOMS)));
    } catch { /* ignore */ }
  }

  function removeMyRoom(code) {
    if (!code) return;
    const list = loadMyRooms().filter((r) => r.code !== code);
    try {
      localStorage.setItem(MY_ROOMS_KEY, JSON.stringify(list));
    } catch { /* ignore */ }
  }

  global.SonifyListenTogether = {
    PLAYING_SYNC_DRIFT_TOLERANCE_MS,
    RATE_NUDGE_MIN_DRIFT_MS,
    RATE_NUDGE_SETTLE_MS,
    PAUSED_SYNC_DRIFT_TOLERANCE_MS,
    FORCE_SYNC_DRIFT_TOLERANCE_MS,
    SEEK_IDEMPOTENT_WINDOW_MS,
    roomSongKey,
    updateServerClockOffset,
    projectRemotePosition,
    buildSeekKey,
    shouldApplyRemoteSeek,
    seekLatencyLeadMs,
    updateSeekLatencyEwma,
    decideSync,
    loadDissolvedSet,
    markRoomDissolved,
    loadMyRooms,
    saveMyRoomBrief,
    removeMyRoom,
  };
})(window);
