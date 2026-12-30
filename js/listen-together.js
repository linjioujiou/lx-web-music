/**
 * Listen Together Sync Engine
 * Combines:
 *  - XiaoZhi0729/Sonify: decideSync state machine, EWMA seek latency lead,
 *    idempotent seek window, My Rooms / dissolved room registry
 *  - Yueby/music-together: monotonic performance.now() NTP clock anchor,
 *    lowest-25% RTT time-decayed weighted median, 3-sample median drift filter,
 *    adaptive hard-seek threshold, proportional playbackRate controller,
 *    and Bluetooth/audio output latency offset compensation
 */
(function (global) {
  'use strict';

  const PLAYING_BASE_HARD_SEEK_MS = 2200;
  const HARD_SEEK_RTT_MARGIN_MS = 500;
  const RATE_NUDGE_MIN_DRIFT_MS = 300;
  const RATE_NUDGE_SETTLE_MS = 120;
  const PAUSED_SYNC_DRIFT_TOLERANCE_MS = 1200;
  const FORCE_SYNC_DRIFT_TOLERANCE_MS = 300;
  const SEEK_IDEMPOTENT_WINDOW_MS = 2500;
  const SEEK_LATENCY_SAMPLE_MIN_MS = 60;
  const SEEK_LATENCY_LEAD_CAP_MS = 1200;

  const NTP_MAX_SAMPLES = 20;
  const NTP_DECAY_HALF_LIFE_MS = 30000;

  const MY_ROOMS_KEY = 'lx_lt_my_rooms_v2';
  const DISSOLVED_KEY = 'lx_lt_dissolved_v2';
  const AUDIO_LATENCY_KEY = 'lx_lt_audio_latency_ms_v1';
  const MAX_MY_ROOMS = 24;
  const MAX_DISSOLVED = 100;

  // ---- Monotonic NTP Clock Sync (ported from Yueby/music-together clockSync.ts) ----
  const ntpSamples = [];
  let medianOffsetMs = 0;
  let clockCalibrated = false;
  let anchorPerfNow = performance.now();
  let anchorServerTime = Date.now();

  function computeWeightedMedian(nowMs) {
    if (!ntpSamples.length) return 0;
    if (ntpSamples.length === 1) return ntpSamples[0].offsetMs;
    const count = Math.max(3, Math.ceil(ntpSamples.length / 4));
    const lowestRtt = [...ntpSamples].sort((a, b) => a.rttMs - b.rttMs).slice(0, count);
    const pairs = lowestRtt.map((s) => ({
      offset: s.offsetMs,
      weight: Math.exp((-(nowMs - s.timestamp) * Math.LN2) / NTP_DECAY_HALF_LIFE_MS),
    }));
    pairs.sort((a, b) => a.offset - b.offset);
    let totalWeight = 0;
    for (const p of pairs) totalWeight += p.weight;
    const half = totalWeight / 2;
    let cum = 0;
    for (const p of pairs) {
      cum += p.weight;
      if (cum >= half) return p.offset;
    }
    return pairs[pairs.length - 1].offset;
  }

  function recordClockSample(serverNow, perfStartMs, perfEndMs, localDateAtStartMs) {
    if (!Number.isFinite(serverNow)) return null;
    const rttMs = Math.max(0, perfEndMs - perfStartMs);
    if (rttMs > 10000) return null;
    const offsetMs = serverNow - (localDateAtStartMs + rttMs / 2);
    const now = Date.now();
    ntpSamples.push({ rttMs, offsetMs, timestamp: now });
    if (ntpSamples.length > NTP_MAX_SAMPLES) ntpSamples.shift();
    medianOffsetMs = Math.round(computeWeightedMedian(now));
    anchorPerfNow = performance.now();
    anchorServerTime = Date.now() + medianOffsetMs;
    if (ntpSamples.length >= 3) clockCalibrated = true;
    return Math.round(rttMs);
  }

  function getServerTime() {
    return anchorServerTime + (performance.now() - anchorPerfNow);
  }

  function getMedianRTT() {
    if (!ntpSamples.length) return 0;
    const sorted = ntpSamples.map((s) => s.rttMs).sort((a, b) => a - b);
    return Math.round(sorted[Math.floor(sorted.length / 2)]);
  }

  function isClockCalibrated() {
    return clockCalibrated;
  }

  function resetClockSync() {
    ntpSamples.length = 0;
    medianOffsetMs = 0;
    clockCalibrated = false;
    anchorPerfNow = performance.now();
    anchorServerTime = Date.now();
  }

  // ---- Audio Output Latency Offset (for Bluetooth / AirPods) ----
  function getAudioLatencyOffsetMs() {
    try {
      const v = Number(localStorage.getItem(AUDIO_LATENCY_KEY) || 0);
      return Number.isFinite(v) ? Math.max(-300, Math.min(500, Math.round(v))) : 0;
    } catch {
      return 0;
    }
  }

  function setAudioLatencyOffsetMs(ms) {
    const clamped = Math.max(-300, Math.min(500, Math.round(Number(ms) || 0)));
    try { localStorage.setItem(AUDIO_LATENCY_KEY, String(clamped)); } catch { /* ignore */ }
    return clamped;
  }

  // ---- Drift Median Filter & Adaptive Hard-Seek Threshold ----
  function medianDrift(values) {
    if (!Array.isArray(values) || !values.length) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function getHardSeekThresholdMs(baseMs = PLAYING_BASE_HARD_SEEK_MS, medianRttMs = getMedianRTT(), marginMs = HARD_SEEK_RTT_MARGIN_MS) {
    return Math.max(baseMs, Math.round(medianRttMs / 2 + marginMs));
  }

  function computeProportionalRate(driftMs) {
    // Proportional controller: smoothly tapers toward 1.0 as drift approaches 0
    const delta = Math.max(-0.06, Math.min(0.06, driftMs / 4000));
    return Number((1.0 + delta).toFixed(4));
  }

  function roomSongKey(song) {
    if (!song) return '';
    return `${song.source || 'wy'}:${song.hash || song.songmid || song.id || ''}`;
  }

  function projectRemotePosition(remote, nowMs = getServerTime()) {
    if (!remote) return 0;
    const base = Math.max(0, Number(remote.positionMs) || 0);
    if (!remote.playing) return base;
    const updatedAt = Number(remote.updatedAtMs) || nowMs;
    const elapsedMs = Math.max(0, nowMs - updatedAt);
    return base + elapsedMs + getAudioLatencyOffsetMs();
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
   * Combined Sonify + music-together sync decision engine.
   */
  function decideSync({
    localSongKey,
    localPlaying,
    localPositionMs,
    remote,
    nowMs = getServerTime(),
    guestLocallyPaused = false,
    force = false,
    smoothedDriftMs = null,
  }) {
    if (!remote || !Array.isArray(remote.queue) || remote.currentIndex < 0) {
      return { action: 'NONE', driftMs: 0 };
    }
    const remoteSong = remote.queue[remote.currentIndex];
    const remoteKey = roomSongKey(remoteSong);
    if (!remoteKey) return { action: 'NONE', driftMs: 0 };

    if (!localSongKey || localSongKey !== remoteKey) {
      return {
        action: 'SWITCH_SONG',
        targetIndex: remote.currentIndex,
        targetPositionMs: projectRemotePosition(remote, nowMs),
      };
    }

    if (!force && guestLocallyPaused && remote.playing && !localPlaying) {
      return { action: 'NONE', driftMs: 0 };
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
      const rawDriftMs = projected - localPositionMs;
      const effectiveDrift = smoothedDriftMs != null ? smoothedDriftMs : rawDriftMs;
      const absDrift = Math.abs(effectiveDrift);
      const hardSeekThreshold = force
        ? FORCE_SYNC_DRIFT_TOLERANCE_MS
        : getHardSeekThresholdMs(PLAYING_BASE_HARD_SEEK_MS, getMedianRTT(), HARD_SEEK_RTT_MARGIN_MS);

      if (absDrift > hardSeekThreshold) {
        return { action: 'SEEK', targetPositionMs: projected, driftMs: rawDriftMs };
      }
      if (!force && absDrift > RATE_NUDGE_MIN_DRIFT_MS) {
        return {
          action: 'RATE_NUDGE',
          targetPositionMs: projected,
          driftMs: effectiveDrift,
          rate: computeProportionalRate(effectiveDrift),
        };
      }
      return { action: 'NONE', targetPositionMs: projected, driftMs: effectiveDrift };
    }

    if (!remote.playing && !localPlaying) {
      const tolerance = force ? FORCE_SYNC_DRIFT_TOLERANCE_MS : PAUSED_SYNC_DRIFT_TOLERANCE_MS;
      const target = Math.max(0, Number(remote.positionMs) || 0);
      if (Math.abs(target - localPositionMs) > tolerance) {
        return { action: 'SEEK', targetPositionMs: target, driftMs: target - localPositionMs };
      }
    }

    return { action: 'NONE', driftMs: 0 };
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
    PLAYING_BASE_HARD_SEEK_MS,
    RATE_NUDGE_MIN_DRIFT_MS,
    RATE_NUDGE_SETTLE_MS,
    PAUSED_SYNC_DRIFT_TOLERANCE_MS,
    FORCE_SYNC_DRIFT_TOLERANCE_MS,
    SEEK_IDEMPOTENT_WINDOW_MS,
    recordClockSample,
    getServerTime,
    getMedianRTT,
    isClockCalibrated,
    resetClockSync,
    getAudioLatencyOffsetMs,
    setAudioLatencyOffsetMs,
    medianDrift,
    getHardSeekThresholdMs,
    computeProportionalRate,
    roomSongKey,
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
