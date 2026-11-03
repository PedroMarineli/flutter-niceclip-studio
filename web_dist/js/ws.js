/**
 * =====================================================================
 * NiceClip Studio — Robust WebSocket Event Manager (ES Module)
 * File: web_dist/js/ws.js
 * =====================================================================
 */
import { WS_URL } from './config.js';
import { getState, setState } from './state.js';
import { toast } from './ui/toast.js';
import { esc, fmtClock, shortId } from './utils.js';

let socket = null;
let reconnectAttempts = 0;
let pingInterval = null;
let reconnectTimeout = null;
let isExplicitDisconnect = false;

const eventListeners = new Set();
const statusListeners = new Set();

/**
 * Check if the WebSocket connection is currently active and open.
 * @returns {boolean}
 */
export function isWsConnected() {
  return socket !== null && socket.readyState === WebSocket.OPEN;
}

/**
 * Get current WebSocket readyState as a string.
 * @returns {'CONNECTING'|'OPEN'|'CLOSING'|'CLOSED'|'UNINITIALIZED'}
 */
export function getWsStatus() {
  if (!socket) return 'UNINITIALIZED';
  switch (socket.readyState) {
    case WebSocket.CONNECTING: return 'CONNECTING';
    case WebSocket.OPEN: return 'OPEN';
    case WebSocket.CLOSING: return 'CLOSING';
    case WebSocket.CLOSED: return 'CLOSED';
    default: return 'UNKNOWN';
  }
}

/**
 * Register a listener for parsed incoming WebSocket events.
 *
 * @param {Function} callback - Function receiving the parsed event object.
 * @returns {Function} Unsubscribe function.
 */
export function onWsEvent(callback) {
  eventListeners.add(callback);
  return () => eventListeners.delete(callback);
}

/**
 * Register a listener for WebSocket connection lifecycle changes.
 *
 * @param {Function} callback - Function receiving 'open' | 'close' | 'error'.
 * @returns {Function} Unsubscribe function.
 */
export function onWsStatus(callback) {
  statusListeners.add(callback);
  return () => statusListeners.delete(callback);
}

/**
 * Send an arbitrary message over the WebSocket connection.
 *
 * @param {string|Object} msg - Text or object to send.
 * @returns {boolean} True if sent successfully, false otherwise.
 */
export function sendWsMessage(msg) {
  if (isWsConnected()) {
    try {
      socket.send(typeof msg === 'object' ? JSON.stringify(msg) : String(msg));
      return true;
    } catch (err) {
      console.warn('[ws] Send error:', err);
      return false;
    }
  }
  return false;
}

/**
 * Initialize and open the global WebSocket event connection.
 * Handles auto-reconnect with exponential backoff and keepalive pings.
 */
export function initWebSocket() {
  if (socket && (socket.readyState === WebSocket.CONNECTING || socket.readyState === WebSocket.OPEN)) {
    return;
  }

  isExplicitDisconnect = false;
  clearTimeout(reconnectTimeout);

  try {
    socket = new WebSocket(WS_URL);
  } catch (err) {
    console.warn('[ws] Constructor error, scheduling reconnect:', err);
    scheduleReconnect();
    return;
  }

  socket.onopen = () => {
    reconnectAttempts = 0;
    setState({ wsOk: true });
    updateServiceDots(true);

    pushFeedItem({ kind: 'sys', msg: 'Conectado ao stream de eventos do gateway' });

    // Keepalive ping every 25 seconds
    clearInterval(pingInterval);
    pingInterval = setInterval(() => {
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send('ping');
      }
    }, 25000);

    notifyStatus('open');
  };

  socket.onmessage = (event) => {
    const rawData = event.data;
    if (rawData === 'pong' || rawData === '{"type":"pong"}') {
      return;
    }

    let ev = null;
    try {
      ev = JSON.parse(rawData);
    } catch {
      return;
    }

    if (!ev || typeof ev !== 'object') return;

    // Dispatch internally to state and UI
    handleSystemEvent(ev);

    // Dispatch to external listeners
    eventListeners.forEach((listener) => {
      try {
        listener(ev);
      } catch (err) {
        console.error('[ws] Error in event listener:', err);
      }
    });
  };

  socket.onclose = () => {
    clearInterval(pingInterval);
    const wasOpen = getState().wsOk;
    setState({ wsOk: false });
    updateServiceDots(false);

    notifyStatus('close');

    if (!isExplicitDisconnect) {
      if (wasOpen) {
        pushFeedItem({ kind: 'err', msg: 'Conexão de eventos perdida — reconectando…' });
      }
      scheduleReconnect();
    }
  };

  socket.onerror = () => {
    notifyStatus('error');
    if (socket) {
      try {
        socket.close();
      } catch {}
    }
  };
}

export const connectWS = initWebSocket;

/**
 * Explicitly disconnect WebSocket and cancel any pending reconnection timers.
 */
export function disconnectWebSocket() {
  isExplicitDisconnect = true;
  clearTimeout(reconnectTimeout);
  clearInterval(pingInterval);

  if (socket) {
    try {
      socket.close();
    } catch {}
    socket = null;
  }

  setState({ wsOk: false });
  updateServiceDots(false);
}

/**
 * Schedules reconnection using exponential backoff: min(1000 * 2^attempts, 10000) ms.
 */
function scheduleReconnect() {
  clearTimeout(reconnectTimeout);
  const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 10000);
  reconnectAttempts++;
  reconnectTimeout = setTimeout(initWebSocket, delay);
}

function notifyStatus(status) {
  statusListeners.forEach((fn) => {
    try {
      fn(status);
    } catch (err) {
      console.error('[ws] Error in status listener:', err);
    }
  });
}

function updateServiceDots(isOk) {
  const svcWs = document.getElementById('svcWs');
  if (svcWs) svcWs.className = 'dot ' + (isOk ? 'ok' : 'err');

  const svcWsVal = document.getElementById('svcWsVal');
  if (svcWsVal) {
    svcWsVal.textContent = isOk ? 'Conectado' : 'Offline';
  }
}

export function pushFeedItem(item) {
  item.at = Date.now();
  const state = getState();
  const feed = [...(state.feed || [])];
  feed.unshift(item);
  if (feed.length > 300) feed.pop();
  setState({ feed });

  if (state.feedPaused) return;

  const feedEl = document.getElementById('feed');
  if (feedEl) {
    const row = renderFeedRow(item, true);
    feedEl.prepend(row);
    while (feedEl.children.length > 300) {
      feedEl.lastChild?.remove();
    }
  }
}

const TAG_CONFIG = {
  sys: ['SISTEMA', 'rgb(139 92 246 / .18)', '#c4b5fd'],
  QUEUED: ['NA FILA', 'rgb(167 139 250 / .18)', '#c4b5fd'],
  DOWNLOADING: ['DOWNLOAD', 'rgb(34 211 238 / .15)', '#67e8f9'],
  TRANSCRIBING: ['LEGENDAS', 'rgb(244 114 182 / .15)', '#f9a8d4'],
  ANALYZING: ['ANÁLISE', 'rgb(244 114 182 / .15)', '#f9a8d4'],
  SCORING: ['SELEÇÃO', 'rgb(252 211 77 / .15)', '#fde68a'],
  COMPLETED: ['PRONTO', 'rgb(52 211 153 / .15)', '#6ee7b7'],
  FAILED: ['ERRO', 'rgb(248 113 113 / .15)', '#fca5a5'],
  err: ['ERRO', 'rgb(248 113 113 / .15)', '#fca5a5'],
  render: ['EDIÇÃO', 'rgb(52 211 153 / .15)', '#6ee7b7'],
  upload: ['ENVIO', 'rgb(34 211 238 / .15)', '#67e8f9'],
};

export function renderFeedRow(item, isNew) {
  const [label, bg, c] = TAG_CONFIG[item.kind] || TAG_CONFIG.sys;
  const row = document.createElement('div');
  row.className = 'ev' + (isNew ? ' new' : '');
  const pct = item.pct != null && item.pct > 0 && item.pct < 100
    ? ` <span class="dim">${Math.round(item.pct)}%</span>`
    : '';
  const stage = item.stage ? `<b>${esc(item.stage)}</b> · ` : '';
  const id = item.id ? ` <span class="id">#${esc(shortId(item.id))}</span>` : '';
  row.innerHTML = `<span class="t">${fmtClock(new Date(item.at))}</span><span class="tag" style="--tag-bg:${bg};--tag-c:${c}">${label}</span><span class="m">${stage}${esc(item.msg || '')}${pct}${id}</span>`;
  return row;
}

/**
 * Core event routing and state synchronization logic.
 */
function handleSystemEvent(ev) {
  if (!ev || !ev.job_id) return;
  const state = getState();

  // 1. Faster-Whisper Model Preload Event
  if (String(ev.job_id).startsWith('preload_whisper') || /Onboarding Whisper/i.test(ev.stage || '')) {
    const whisperPreload = { pct: ev.progress || 0, msg: ev.message || '', status: ev.status };
    setState({ whisperPreload });

    const progBox = document.getElementById('whisperPreloadBox');
    if (progBox) {
      progBox.hidden = false;
      progBox.innerHTML = `
        <div style="display:flex;justify-content:space-between;font-size:12px"><b>${esc(ev.message || '')}</b><span>${Math.round(ev.progress || 0)}%</span></div>
        <progress max="100" value="${Math.round(ev.progress || 0)}" class="${ev.status === 'COMPLETED' ? 'ok' : ev.status === 'FAILED' ? 'err' : ''}"></progress>`;
    }
    if (ev.status === 'COMPLETED') toast('ok', 'Faster-Whisper Pronto', ev.message || '');
    if (ev.status === 'FAILED') toast('err', 'Falha no Faster-Whisper', ev.message || '', 8000);
    return;
  }

  // 2. Render Event (Clip 9:16 MP4 Rendering)
  const isRender = /render/i.test(ev.stage || '') || state.clipIndex?.has(ev.job_id) || String(ev.job_id).startsWith('render_') || String(ev.job_id).startsWith('clip');
  if (isRender) {
    const renders = new Map(state.renders);
    const r = renders.get(ev.job_id) || { log: [] };
    r.pct = ev.progress;
    r.msg = ev.message;
    r.status = ev.status;
    r.ts = Date.now();
    if (ev.message && r.log.at(-1) !== ev.message) r.log.push(ev.message);
    if (r.log.length > 60) r.log.shift();
    renders.set(ev.job_id, r);
    setState({ renders });

    const lastFeed = state.feed?.[0];
    if (!(lastFeed && lastFeed.id === ev.job_id && lastFeed.kind === 'render' && Date.now() - lastFeed.at < 1500 && ev.progress < 100)) {
      pushFeedItem({ kind: ev.status === 'FAILED' ? 'err' : 'render', id: ev.job_id, msg: ev.message, pct: ev.progress });
    }
    if (ev.progress >= 100) {
      const entry = state.clipIndex?.get(ev.job_id);
      const title = entry?.clip?.metadata?.title || ev.job_id;
      toast('ok', 'Exportação concluída', title);
      window.dispatchEvent(new CustomEvent('niceclip:exports-changed'));
    }
    if (ev.status === 'FAILED') {
      toast('err', 'Falha na renderização', ev.message || '', 8000);
    }
    window.dispatchEvent(new CustomEvent('niceclip:render-progress', { detail: { clipId: ev.job_id, render: r } }));
    return;
  }

  // 3. Pipeline Ingestion / Transcription / Curation Job Progress
  const jobs = new Map(state.jobs);
  const prev = jobs.get(ev.job_id);

  if (prev?.finishedAt && ev.status !== 'COMPLETED' && ev.status !== 'FAILED') {
    return;
  }

  const isLive = prev?.isLive || /Live Ao Vivo/i.test(ev.stage || '') || /AO VIVO/i.test(ev.message || '');
  let job;
  if (isLive && (ev.status === 'TRANSCRIBING' || ev.status === 'ANALYZING' || ev.status === 'SCORING')) {
    job = { ...prev, isLive, message: ev.message, stage: ev.stage, ts: Date.now() };
  } else {
    job = { ...prev, ...ev, isLive, startedAt: prev?.startedAt || Date.now(), ts: Date.now() };
  }
  jobs.set(ev.job_id, job);
  setState({ jobs });

  const stageKey = ev.status;
  const dup = prev && prev.stage === ev.stage && prev.message === ev.message;
  if (!dup) {
    pushFeedItem({ kind: stageKey, id: ev.job_id, msg: ev.message, stage: ev.stage, pct: ev.progress });
  }

  if (/salvos ao vivo|novos cortes/i.test(ev.message || '')) {
    toast('ok', 'Novos cortes da Live ao Vivo!', ev.message);
    window.dispatchEvent(new CustomEvent('niceclip:lives-changed'));
  }

  if (ev.status === 'COMPLETED' && !prev?.finishedAt) {
    job.finishedAt = Date.now();
    toast('ok', 'Cortes prontos!', job.video_title || ev.message);
    setTimeout(() => window.dispatchEvent(new CustomEvent('niceclip:lives-changed')), 800);
    setTimeout(() => {
      const currentJobs = new Map(getState().jobs);
      currentJobs.delete(ev.job_id);
      setState({ jobs: currentJobs });
      window.dispatchEvent(new CustomEvent('niceclip:jobs-changed'));
    }, 20000);
  }

  if (ev.status === 'FAILED' && !prev?.finishedAt) {
    job.finishedAt = Date.now();
    toast('err', 'Job encerrado / falhou', ev.message || '', 9000);
    setTimeout(() => {
      const currentJobs = new Map(getState().jobs);
      currentJobs.delete(ev.job_id);
      setState({ jobs: currentJobs });
      window.dispatchEvent(new CustomEvent('niceclip:jobs-changed'));
    }, 25000);
  }

  window.dispatchEvent(new CustomEvent('niceclip:jobs-changed'));
}
