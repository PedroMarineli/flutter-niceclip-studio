/* =====================================================================
   NiceClip Studio v4.1 — app.js (vanilla, sem build)
   ===================================================================== */
'use strict';

const API = localStorage.getItem('niceclip.api') || `http://${location.hostname || 'localhost'}:8000`;
const WS_URL = API.replace(/^http/, 'ws') + '/api/ws/events';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = (s) => {
  s = Math.max(0, Number(s) || 0);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0');
};
const fmtClock = (d = new Date()) => d.toLocaleTimeString('pt-BR', { hour12: false });
const fmtDate = (ts) => ts ? new Date(ts * 1000).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
const fmtDur = (s) => { s = Math.round(s); if (s < 60) return s + 's'; const m = Math.floor(s / 60); if (m < 60) return m + 'min ' + (s % 60) + 's'; return Math.floor(m / 60) + 'h ' + (m % 60) + 'min'; };
const shortId = (id) => String(id || '').slice(-8);

async function api(path, opts = {}) {
  const res = await fetch(API + path, {
    ...opts,
    headers: opts.body && !(opts.body instanceof FormData) ? { 'Content-Type': 'application/json', ...(opts.headers || {}) } : opts.headers,
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) throw new Error((data && data.detail) || `HTTP ${res.status}`);
  return data;
}

const ICONS = {
  bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  down: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  brain: '<path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24A2.5 2.5 0 0 1 9.5 2Z"/><path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24A2.5 2.5 0 0 0 14.5 2Z"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  film: '<rect x="2" y="2" width="20" height="20" rx="2.5"/><path d="M7 2v20M17 2v20M2 12h20M2 7h5M2 17h5M17 17h5M17 7h5"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  play: '<path d="M7 4v16l13-8z" fill="currentColor"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  db: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/><path d="M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/>',
  loop: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
  ext: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
};
const icon = (n, size = 16, sw = 2) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* =====================================================================
   Estado global
   ===================================================================== */
const DEFAULT_CONFIG = {
  onboarding_completed: false,
  llm: { provider: 'gemini', ollama_url: 'http://localhost:11434', ollama_model: 'qwen2.5:7b', gemini_api_key: '', groq_api_key: '', openai_api_key: '', temperature: 0.3, default_hashtags: ['#gaming', '#clutch', '#streamer', '#twitch', '#shorts'] },
  whisper: { default_model: 'base', device_preference: 'auto', language: 'pt', vad_filter: true, vad_threshold: 0.35, initial_prompt: 'Transcrição em português do Brasil de gameplay, live stream, jogos e termos gamers: clutch, kill, capa, rusha, dropa, GG.' },
  ingest: { max_resolution: '1080p', concurrent_fragments: 8, live_chunk_duration_sec: 180, fast_ai_mode: false },
  curator: { min_clip_duration: 18, max_clip_duration: 42, max_clips: 10, step_s: 3, min_clip_gap_s: 15, max_overlap_ratio: 0.15, content_mode: 'gaming_action', tier_s_threshold: 76, tier_a_threshold: 55, hook_bonus_enabled: true, rms_bonus_enabled: true },
  studio: { detect_facecam_default: true, use_blur_bg_default: true, default_caption_font: 'Montserrat', default_caption_color: '#FFFFFF', default_highlight_color: '#FFE600', default_stroke_color: '#000000', default_stroke_width: 8, default_facecam_border_color: '#00E5FF', default_facecam_border_thickness: 0, default_facecam_circular: false, default_words_per_block: 2, default_animation_type: 'pop-in', default_caption_position_y: 72, audio_normalize_default: true, preferred_encoder: 'auto' },
};

const CONTENT_PRESETS = {
  gaming_action: { label: '🎮 Gameplay', minDur: 18, maxDur: 42, tierS: 76, tierA: 55, desc: 'Ação rápida, clutches e reações intensas (18s–42s).' },
  just_chatting: { label: '💬 React / IRL', minDur: 25, maxDur: 55, tierS: 72, tierA: 52, desc: 'Bate-papo, reações faciais e humor (25s–55s).' },
  podcast: { label: '🎙️ Podcast', minDur: 35, maxDur: 65, tierS: 70, tierA: 50, desc: 'Diálogos, entrevistas e debates (35s–65s).' },
  fast_shorts: { label: '⚡ Cortes Rápidos', minDur: 12, maxDur: 28, tierS: 78, tierA: 58, desc: 'Punchlines curtas e momentos virais (12s–28s).' },
};

const state = {
  view: 'overview',
  config: structuredClone(DEFAULT_CONFIG),
  lives: [],
  clipIndex: new Map(),   // clipId -> { clip, live }
  exports: [],
  snapshot: null,
  gatewayOk: false,
  wsOk: false,
  jobs: new Map(),        // jobId -> { job_id, status, progress, stage, message, video_title, startedAt, ts }
  renders: new Map(),     // clipId -> { pct, msg, status, ts, log: [] }
  feed: [],
  feedPaused: false,
  energyCache: new Map(), // jobId -> AudioEnergyMap | null
  whisperPreload: null,   // { pct, msg, status }
  wizStep: 1,
};

const NODES = [
  { id: 'gateway', name: 'Recepção', tech: 'Validação do link ou arquivo', queue: null, color: '#a78bfa', icon: 'bolt' },
  { id: 'ingest', name: 'Download', tech: 'Obtenção do vídeo e áudio em alta', queue: 'ingest', color: '#22d3ee', icon: 'down' },
  { id: 'ai', name: 'Transcrição & IA', tech: 'Legendas automáticas e Facecam', queue: 'ai', color: '#f472b6', icon: 'brain' },
  { id: 'curator', name: 'Melhores Momentos', tech: 'Seleção dos trechos virais', queue: 'curate', color: '#fcd34d', icon: 'star' },
  { id: 'render', name: 'Edição 9:16', tech: 'Corte vertical e renderização', queue: 'render', color: '#34d399', icon: 'film' },
];
const STEP_LABELS = ['Recepção', 'Download', 'Transcrição', 'Melhores Momentos', 'Pronto'];
const STATUS_STAGE = { QUEUED: 0, DOWNLOADING: 1, TRANSCRIBING: 2, ANALYZING: 2, SCORING: 3, COMPLETED: 4 };

function stageIndex(job) {
  if (job.status in STATUS_STAGE) return STATUS_STAGE[job.status];
  const p = job.progress || 0;
  if (p < 3) return 0; if (p < 25) return 1; if (p < 72) return 2; if (p < 100) return 3; return 4;
}
const isRenderEvent = (ev) => /render/i.test(ev.stage || '') || state.clipIndex.has(ev.job_id) || String(ev.job_id).startsWith('render_');
const isWhisperPreloadEvent = (ev) => String(ev.job_id || '').startsWith('preload_whisper') || /Onboarding Whisper/i.test(ev.stage || '');

/* =====================================================================
   Navegação (View Transitions + foco)
   ===================================================================== */
const VIEW_META = {
  overview: ['Painel ao vivo', 'Acompanhe cada etapa do pipeline em tempo real'],
  library: ['Biblioteca', 'Todas as lives processadas e seus cortes'],
  studio: ['Estúdio 9:16', 'Enquadre a Facecam, ajuste legendas e exporte em 1080×1920'],
  exports: ['Exportações', 'Vídeos MP4 9:16 prontos para publicar'],
  settings: ['Configurações', 'Gerencie IA Whisper, Provedor LLM, Ingestão yt-dlp, Pesos e Estilo (sem precisar de .env)'],
  system: ['Sistema', 'Saúde dos microsserviços, filas e hardware'],
};

const STEP_MAP = { overview: 1, library: 2, studio: 3, exports: 4 };

function updateStepper(view) {
  const curStep = STEP_MAP[view] || 1;
  $$('.step-btn, .step').forEach((b) => {
    const stepNum = Number(b.dataset.step);
    if (!stepNum) return;
    if (stepNum === curStep) {
      b.classList.add('active');
    } else {
      b.classList.remove('active');
    }
    if (stepNum < curStep) {
      b.classList.add('completed');
    } else {
      b.classList.remove('completed');
    }
  });
}

function navigate(view, after) {
  if (!VIEW_META[view]) return;
  const apply = () => {
    state.view = view;
    $$('.nav-btn').forEach((b) => {
      if (b.dataset.view === view) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    updateStepper(view);
    $$('.view').forEach((v) => (v.hidden = v.id !== 'view-' + view));
    $('#viewTitle').textContent = VIEW_META[view][0];
    $('#viewSub').textContent = VIEW_META[view][1];
    if (view !== 'studio') teardownStudioVideos();
    if (view === 'exports') loadExports();
    if (view === 'system') renderSystem();
    if (view === 'library') renderLibrary();
    if (view === 'settings') renderSettings();
    after?.();
    history.replaceState(null, '', '#' + view);
  };
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    apply();
    $('#view-' + view).focus({ preventScroll: true });
    return;
  }
  document.startViewTransition(apply).finished.finally(() => $('#view-' + view).focus({ preventScroll: true }));
}
$$('.nav-btn').forEach((b) => b.addEventListener('click', () => navigate(b.dataset.view)));


/* =====================================================================
   Toasts
   ===================================================================== */
function toast(kind, title, msg = '', ms = 5000) {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.innerHTML = `<div class="ti">${icon(kind === 'ok' ? 'check' : kind === 'err' ? 'x' : 'info', 16, 2.4)}</div><div><b>${esc(title)}</b>${msg ? `<p>${esc(msg)}</p>` : ''}</div>`;
  $('#toasts').append(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, ms);
}

/* =====================================================================
   Carregamento de dados e Configuração Dinâmica
   ===================================================================== */
async function loadConfig() {
  try {
    const cfg = await api('/api/config');
    if (cfg) {
      state.config = {
        onboarding_completed: Boolean(cfg.onboarding_completed),
        llm: { ...DEFAULT_CONFIG.llm, ...(cfg.llm || {}) },
        whisper: { ...DEFAULT_CONFIG.whisper, ...(cfg.whisper || {}) },
        ingest: { ...DEFAULT_CONFIG.ingest, ...(cfg.ingest || {}) },
        curator: { ...DEFAULT_CONFIG.curator, ...(cfg.curator || {}) },
        studio: { ...DEFAULT_CONFIG.studio, ...(cfg.studio || {}) },
        youtube_cookies_path: cfg.youtube_cookies_path || null,
      };
      const rawRes = String(state.config.ingest?.max_resolution || '1080p');
      state.config.ingest.max_resolution = rawRes.endsWith('p') ? rawRes : rawRes + 'p';
      if (state.config.llm.provider === 'ollama' && !state.config.onboarding_completed && !state.config.llm.gemini_api_key) {
        state.config.llm.provider = 'gemini';
      }
      if (state.config.ingest?.live_chunk_duration_sec && $('#urlLiveChunkSec')) {
        $('#urlLiveChunkSec').value = String(state.config.ingest.live_chunk_duration_sec);
      }
      if (state.config.curator?.content_mode && $('#urlContentMode')) {
        $('#urlContentMode').value = state.config.curator.content_mode;
      }
    }
  } catch (e) { console.warn('config', e); }
}

async function loadLives() {
  try {
    const lives = await api('/api/lives');
    state.lives = Array.isArray(lives) ? lives : [];
    state.clipIndex.clear();
    for (const live of state.lives) for (const clip of live.clips || []) state.clipIndex.set(clip.clipId, { clip, live });
    $('#navClips').textContent = state.clipIndex.size;
    renderStats();
    if (state.view === 'library') renderLibrary();
  } catch (e) { console.warn('lives', e); }
}

async function loadExports() {
  try {
    const list = await api('/api/exports');
    state.exports = Array.isArray(list) ? list : [];
    $('#navExports').textContent = state.exports.length;
    renderStats();
    if (state.view === 'exports') renderExports();
  } catch (e) { console.warn('exports', e); }
}

async function loadSnapshot() {
  try {
    const snap = await api('/api/system/pipeline');
    state.snapshot = snap;
    state.gatewayOk = true;
    const seen = new Set();
    for (const j of snap.jobs?.active || []) {
      if (/render/i.test(j.stage || '') || isWhisperPreloadEvent(j)) continue;
      seen.add(j.job_id);
      const prev = state.jobs.get(j.job_id);
      const title = j.video_title && j.video_title !== 'Processamento de Vídeo' ? j.video_title : prev?.video_title;
      state.jobs.set(j.job_id, { ...prev, ...j, video_title: title, startedAt: prev?.startedAt || (j.updated_at ? j.updated_at * 1000 : Date.now()), ts: Date.now() });
    }
    for (const [id, j] of state.jobs) {
      if (!seen.has(id) && !j.finishedAt && Date.now() - (j.ts || 0) > 15000) state.jobs.delete(id);
    }
  } catch {
    state.gatewayOk = false;
  }
  renderServiceDots();
  renderStats();
  renderPipeline();
  renderJobs();
  if (state.view === 'system') renderSystem(false);
}

/* =====================================================================
   WebSocket global de eventos
   ===================================================================== */
let ws, wsRetry = 0, wsPing;
function connectWS() {
  try { ws = new WebSocket(WS_URL); } catch { scheduleWS(); return; }
  ws.onopen = () => {
    state.wsOk = true; wsRetry = 0;
    pushFeed({ kind: 'sys', msg: 'Conectado ao stream de eventos do gateway' });
    renderServiceDots();
    clearInterval(wsPing);
    wsPing = setInterval(() => ws.readyState === 1 && ws.send('ping'), 25000);
  };
  ws.onmessage = (e) => {
    let ev; try { ev = JSON.parse(e.data); } catch { return; }
    if (!ev || !ev.job_id) return;
    handleEvent(ev);
  };
  ws.onclose = () => {
    if (state.wsOk) pushFeed({ kind: 'err', msg: 'Conexão de eventos perdida — reconectando…' });
    state.wsOk = false; renderServiceDots(); clearInterval(wsPing); scheduleWS();
  };
  ws.onerror = () => ws.close();
}
function scheduleWS() { setTimeout(connectWS, Math.min(15000, 1000 * 2 ** wsRetry++)); }

function handleEvent(ev) {
  if (isWhisperPreloadEvent(ev)) {
    state.whisperPreload = { pct: ev.progress || 0, msg: ev.message || '', status: ev.status };
    const progBox = $('#whisperPreloadBox');
    if (progBox) {
      progBox.hidden = false;
      progBox.innerHTML = `
        <div style="display:flex;justify-content:space-between;font-size:12px"><b>${esc(ev.message)}</b><span>${Math.round(ev.progress || 0)}%</span></div>
        <progress max="100" value="${Math.round(ev.progress || 0)}" class="${ev.status === 'COMPLETED' ? 'ok' : ev.status === 'FAILED' ? 'err' : ''}"></progress>`;
    }
    if (ev.status === 'COMPLETED') toast('ok', 'Faster-Whisper Pronto', ev.message);
    if (ev.status === 'FAILED') toast('err', 'Falha no Faster-Whisper', ev.message, 8000);
    return;
  }

  if (isRenderEvent(ev)) {
    if (!state.clipIndex.has(ev.job_id) && !String(ev.job_id).startsWith('clip')) return;
    const r = state.renders.get(ev.job_id) || { log: [] };
    r.pct = ev.progress; r.msg = ev.message; r.status = ev.status; r.ts = Date.now();
    if (r.log.at(-1) !== ev.message) r.log.push(ev.message);
    if (r.log.length > 60) r.log.shift();
    state.renders.set(ev.job_id, r);
    const lastFeed = state.feed[0];
    if (!(lastFeed && lastFeed.id === ev.job_id && lastFeed.kind === 'render' && Date.now() - lastFeed.at < 1500 && ev.progress < 100)) {
      pushFeed({ kind: ev.status === 'FAILED' ? 'err' : 'render', id: ev.job_id, msg: ev.message, pct: ev.progress });
    }
    if (ev.progress >= 100) { toast('ok', 'Exportação concluída', clipTitle(ev.job_id)); loadExports(); }
    if (ev.status === 'FAILED') toast('err', 'Falha na renderização', ev.message, 8000);
    renderPipeline();
    updateStudioRender(ev.job_id);
    return;
  }

  const prev = state.jobs.get(ev.job_id);
  if (prev?.finishedAt && ev.status !== 'COMPLETED' && ev.status !== 'FAILED') {
    // Se o job já foi encerrado ou cancelado, ignora pacotes atrasados de progresso
    return;
  }
  const isLive = prev?.isLive || /Live Ao Vivo/i.test(ev.stage || '') || /AO VIVO/i.test(ev.message || '');
  let job;
  if (isLive && (ev.status === 'TRANSCRIBING' || ev.status === 'ANALYZING' || ev.status === 'SCORING')) {
    // Em lives, mantém o progresso suave da gravação do ingestão sem sofrer "pulos" de concorrência da IA/Curador
    job = { ...prev, isLive, message: ev.message, stage: ev.stage, ts: Date.now() };
  } else {
    job = { ...prev, ...ev, isLive, startedAt: prev?.startedAt || Date.now(), ts: Date.now() };
  }
  state.jobs.set(ev.job_id, job);
  const stageKey = ev.status;
  const dup = prev && prev.stage === ev.stage && prev.message === ev.message;
  if (!dup) pushFeed({ kind: stageKey, id: ev.job_id, msg: ev.message, stage: ev.stage, pct: ev.progress });

  // Se for um bloco de Live Ao Vivo recém-salvo no banco, atualiza a Biblioteca imediatamente!
  if (/salvos ao vivo|novos cortes/i.test(ev.message || '')) {
    toast('ok', 'Novos cortes da Live ao Vivo!', ev.message);
    loadLives();
  }

  if (ev.status === 'COMPLETED' && !prev?.finishedAt) {
    job.finishedAt = Date.now();
    toast('ok', 'Cortes prontos!', job.video_title || ev.message);
    setTimeout(loadLives, 800);
    setTimeout(() => { state.jobs.delete(ev.job_id); renderJobs(); renderPipeline(); }, 20000);
  }
  if (ev.status === 'FAILED' && !prev?.finishedAt) {
    job.finishedAt = Date.now();
    toast('err', 'Job encerrado / falhou', ev.message, 9000);
    setTimeout(() => { state.jobs.delete(ev.job_id); renderJobs(); renderPipeline(); }, 25000);
  }
  renderJobs();
  renderPipeline();
}

/* =====================================================================
   Feed de eventos
   ===================================================================== */
const TAGS = {
  sys: ['SISTEMA', 'rgb(139 92 246 / .18)', '#c4b5fd'],
  QUEUED: ['GATEWAY', 'rgb(167 139 250 / .18)', '#c4b5fd'],
  DOWNLOADING: ['INGEST', 'rgb(34 211 238 / .15)', '#67e8f9'],
  TRANSCRIBING: ['IA', 'rgb(244 114 182 / .15)', '#f9a8d4'],
  ANALYZING: ['IA', 'rgb(244 114 182 / .15)', '#f9a8d4'],
  SCORING: ['CURADOR', 'rgb(252 211 77 / .15)', '#fde68a'],
  COMPLETED: ['PRONTO', 'rgb(52 211 153 / .15)', '#6ee7b7'],
  FAILED: ['ERRO', 'rgb(248 113 113 / .15)', '#fca5a5'],
  err: ['ERRO', 'rgb(248 113 113 / .15)', '#fca5a5'],
  render: ['RENDER', 'rgb(52 211 153 / .15)', '#6ee7b7'],
  upload: ['UPLOAD', 'rgb(34 211 238 / .15)', '#67e8f9'],
};
function pushFeed(item) {
  item.at = Date.now();
  state.feed.unshift(item);
  if (state.feed.length > 300) state.feed.pop();
  if (state.feedPaused) return;
  const feed = $('#feed');
  feed.prepend(feedRow(item, true));
  while (feed.children.length > 300) feed.lastChild.remove();
}
function feedRow(item, isNew) {
  const [label, bg, c] = TAGS[item.kind] || TAGS.sys;
  const row = document.createElement('div');
  row.className = 'ev' + (isNew ? ' new' : '');
  const pct = item.pct != null && item.pct > 0 && item.pct < 100 ? ` <span class="dim">${Math.round(item.pct)}%</span>` : '';
  const stage = item.stage ? `<b>${esc(item.stage)}</b> · ` : '';
  const id = item.id ? ` <span class="id">#${esc(shortId(item.id))}</span>` : '';
  row.innerHTML = `<span class="t">${fmtClock(new Date(item.at))}</span><span class="tag" style="--tag-bg:${bg};--tag-c:${c}">${label}</span><span class="m">${stage}${esc(item.msg)}${pct}${id}</span>`;
  return row;
}
$('#feedPause').addEventListener('click', (e) => {
  state.feedPaused = !state.feedPaused;
  e.currentTarget.textContent = state.feedPaused ? 'Retomar' : 'Pausar';
  e.currentTarget.setAttribute('aria-pressed', state.feedPaused);
  if (!state.feedPaused) {
    const feed = $('#feed'); feed.replaceChildren(...state.feed.slice(0, 300).map((i) => feedRow(i, false)));
  }
});
$('#feedClear').addEventListener('click', () => { state.feed = []; $('#feed').replaceChildren(); });

/* =====================================================================
   Painel: status, stats, pipeline, jobs + Controles de Cancelamento / Live
   ===================================================================== */
function renderServiceDots() {
  const s = state.snapshot;
  const set = (id, cls) => { $(id).className = 'dot ' + cls; };
  set('#svcGateway', state.gatewayOk ? 'ok' : 'err');
  set('#svcPg', !state.gatewayOk ? '' : s?.postgres ? 'ok' : 'err');
  set('#svcRedis', !state.gatewayOk ? '' : s?.redis ? 'ok' : 'warn');
  set('#svcWs', state.wsOk ? 'ok' : 'err');
  $('#svcWsVal').textContent = state.wsOk ? `${s?.ws_clients ?? 1} cliente(s)` : 'offline';
}

function activeJobs() { return [...state.jobs.values()].filter((j) => !j.finishedAt); }
function activeRenders() { return [...state.renders.entries()].filter(([, r]) => r.status !== 'FAILED' && (r.pct ?? 0) < 100 && Date.now() - r.ts < 120000); }

function renderStats() {
  const clips = [...state.clipIndex.values()].map((x) => x.clip);
  const tierS = clips.filter((c) => c.tier === 'S').length;
  const totalDur = clips.reduce((a, c) => a + (c.durationSec || 0), 0);
  const act = activeJobs().length;
  const up = state.snapshot?.uptime_sec;
  const items = [
    ['Lives', state.lives.length, 'processadas', 'layers', 'rgb(139 92 246 / .18)'],
    ['Cortes', clips.length, fmtDur(totalDur) + ' de conteúdo', 'film', 'rgb(34 211 238 / .16)'],
    ['Tier S', tierS, clips.length ? Math.round((tierS / clips.length) * 100) + '% virais' : '—', 'star', 'rgb(252 211 77 / .18)'],
    ['Exportados', state.exports.length, 'MP4 9:16', 'down', 'rgb(52 211 153 / .16)'],
    ['Em andamento', act + activeRenders().length, `${act} jobs · ${activeRenders().length} renders`, 'bolt', 'rgb(244 114 182 / .16)'],
    ['Uptime', up != null ? fmtDur(up) : '—', state.gatewayOk ? 'gateway online' : 'gateway offline', 'clock', 'rgb(99 102 241 / .18)'],
  ];
  $('#stats').innerHTML = items.map(([k, v, s, ic, glow]) => `
    <div class="card stat" style="--glow:${glow}">
      <div class="k">${icon(ic, 14)}${k}</div>
      <div class="v">${esc(v)}</div>
      <div class="s">${esc(s)}</div>
    </div>`).join('');

  const navA = $('#navActive');
  navA.hidden = act === 0; navA.textContent = act;
  const total = act + activeRenders().length;
  const pDot = $('#pillActiveDot');
  if (pDot) pDot.className = 'dot ' + (total ? 'busy' : state.gatewayOk ? 'ok' : 'err');
  const pTxt = $('#pillActiveText');
  if (pTxt) pTxt.textContent = total ? `${total} tarefa(s) em execução` : state.gatewayOk ? 'Pipeline ocioso' : 'Gateway offline';
}

function renderPipeline() {
  const jobs = activeJobs();
  const renders = activeRenders();
  const q = state.snapshot?.queues || {};
  const perNode = NODES.map((n, i) => {
    const active = n.id === 'render' ? renders.length : jobs.filter((j) => stageIndex(j) === i).length;
    const queued = n.queue ? q[n.queue] || 0 : 0;
    return { ...n, active, queued, busy: active > 0 || queued > 0 };
  });
  $('#pipeline').innerHTML = perNode.map((n, i) => `
    <div class="node-wrap">
      <div class="node ${n.busy ? 'busy' : ''}" style="--node-c:${n.color}">
        <div class="node-top">
          <div class="node-ico">${icon(n.icon, 17, 2.2)}</div>
          <div style="min-width:0"><div class="node-name">${n.name}</div><div class="node-tech">${n.tech}</div></div>
        </div>
        <div class="node-state"><i class="dot ${n.busy ? 'busy' : state.gatewayOk ? 'ok' : ''}"></i>${n.active ? `Processando ${n.active}` : n.queued ? `${n.queued} na fila` : 'Ocioso'}</div>
        <div class="node-stats"><span>Fila <b>${n.queue ? n.queued : '—'}</b></span><span>Ativos <b>${n.active}</b></span></div>
      </div>
      ${i < perNode.length - 1 ? `<div class="connector ${(n.busy || perNode[i + 1].busy) && (jobs.length || renders.length) ? 'flow' : ''}"></div>` : ''}
    </div>`).join('');
  const busy = jobs.length + renders.length;
  $('#flowDot').className = 'dot ' + (busy ? 'busy' : 'ok');
  $('#flowText').textContent = busy ? 'Fluxo ativo' : 'Aguardando jobs';
}

function renderJobs() {
  const jobs = [...state.jobs.values()].sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
  const act = jobs.filter((j) => !j.finishedAt).length;
  $('#jobsSub').textContent = act ? `${act} em execução` : jobs.length ? 'concluídos recentemente' : 'nenhum job ativo';
  if (!jobs.length) {
    $('#jobs').innerHTML = `<div class="empty"><div class="ico">${icon('bolt', 24)}</div><b>Nenhum job rodando</b><span>Envie uma URL de VOD, uma Live ao Vivo ou um arquivo acima para iniciar o pipeline.</span></div>`;
    return;
  }
  $('#jobs').innerHTML = jobs.map((j) => {
    const idx = stageIndex(j);
    const failed = j.status === 'FAILED';
    const done = j.status === 'COMPLETED';
    const pct = Math.round(done ? 100 : j.progress || 0);
    const elapsed = fmtDur(((j.finishedAt || Date.now()) - (j.startedAt || Date.now())) / 1000);
    const isLive = j.isLive || /Live Ao Vivo/i.test(j.stage || '');
    return `
      <div class="job ${done ? 'done' : ''} ${failed ? 'fail' : ''}">
        <div class="job-head">
          <i class="dot ${failed ? 'err' : done ? 'ok' : 'busy'}"></i>
          <div style="min-width:0;flex:1">
            <div style="display:flex;align-items:center;gap:8px">
              ${isLive && !done && !failed ? '<span class="badge-live">Ao Vivo</span>' : ''}
              <div class="job-title">${esc(j.video_title && j.video_title !== 'Processamento de Vídeo' ? j.video_title : 'Processamento de Vídeo')}</div>
            </div>
            <div class="job-id">${esc(j.job_id)} · ${elapsed}</div>
          </div>
          ${!done && !failed ? `
            <div class="job-actions">
              ${isLive ? `<button class="btn btn-sm" data-job-action="stop_live" data-job-id="${esc(j.job_id)}" title="Finalizar gravação da live e concatenar todos os blocos em um único MP4">${icon('stop', 13)}Parar e Unificar MP4</button>` : ''}
              <button class="btn btn-sm btn-danger" data-job-action="cancel" data-job-id="${esc(j.job_id)}" title="Cancelar este job imediatamente">${icon('x', 13)}Cancelar</button>
            </div>
          ` : ''}
          <div class="job-pct">${pct}%</div>
        </div>
        <progress max="100" value="${pct}" class="${failed ? 'err' : done ? 'ok' : ''}" aria-label="Progresso do job"></progress>
        <div class="steps">${STEP_LABELS.map((l, i) => `<div class="step ${i < idx || done ? 'done' : i === idx && !failed ? 'now' : ''}"><i></i>${l}</div>`).join('')}</div>
        <div class="job-msg"><span class="stage">${esc(j.stage || j.status)}</span><span>${esc(j.message || '')}</span></div>
      </div>`;
  }).join('');
}

$('#jobs').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-job-action]');
  if (!btn) return;
  const jobId = btn.dataset.jobId;
  const action = btn.dataset.jobAction;
  btn.disabled = true;
  try {
    await api(`/api/jobs/${encodeURIComponent(jobId)}/cancel`, { method: 'POST', body: JSON.stringify({ action }) });
    if (action === 'stop_live') {
      toast('info', 'Finalizando Live ao Vivo', 'Encerrando bloco atual e unificando MP4 mestre…');
    } else {
      toast('info', 'Job cancelado', `Job ${jobId} interrompido.`);
      const j = state.jobs.get(jobId);
      if (j) {
        j.status = 'FAILED';
        j.stage = 'Cancelado';
        j.message = 'Processamento cancelado pelo usuário.';
        j.finishedAt = Date.now();
      }
      setTimeout(() => { state.jobs.delete(jobId); renderJobs(); renderPipeline(); }, 3500);
      renderJobs(); renderPipeline(); renderStats();
    }
  } catch (err) {
    toast('err', 'Falha ao controlar job', err.message);
    btn.disabled = false;
  }
});

/* =====================================================================
   Envio de jobs: URL (VOD ou Live ao Vivo) e upload com progresso
   ===================================================================== */
async function startJob(body, label) {
  try {
    const job = await api('/api/jobs/process', { method: 'POST', body: JSON.stringify(body) });
    state.jobs.set(job.job_id, { ...job, isLive: Boolean(body.is_live_stream), video_title: label, startedAt: Date.now(), ts: Date.now() });
    pushFeed({ kind: 'QUEUED', id: job.job_id, stage: body.is_live_stream ? 'Live Ao Vivo' : 'Na fila', msg: `Job criado para ${label}` });
    toast('info', body.is_live_stream ? 'Monitoramento de Live iniciado' : 'Job enviado ao pipeline', label);
    renderJobs(); renderPipeline(); renderStats();
    navigate('overview');
  } catch (e) {
    toast('err', 'Não foi possível iniciar o job', e.message, 8000);
  }
}

$('#urlForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const url = $('#urlInput').value.trim();
  if (!url) return;
  const mode = $('#urlContentMode')?.value || state.config.curator?.content_mode || 'gaming_action';
  const preset = CONTENT_PRESETS[mode] || CONTENT_PRESETS.gaming_action;
  startJob({
    video_url: url,
    is_live_stream: false,
    live_chunk_sec: 180,
    mode,
    min_clip_duration: preset.minDur,
    max_clip_duration: preset.maxDur,
  }, url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60));
  $('#urlInput').value = '';
});

const dz = $('#dropzone');
['dragenter', 'dragover'].forEach((t) => dz.addEventListener(t, (e) => { e.preventDefault(); dz.classList.add('drag'); }));
['dragleave', 'drop'].forEach((t) => dz.addEventListener(t, (e) => { e.preventDefault(); dz.classList.remove('drag'); }));
dz.addEventListener('drop', (e) => { const f = e.dataTransfer?.files?.[0]; if (f) uploadFile(f); });
$('#fileInput').addEventListener('change', (e) => { const f = e.target.files?.[0]; if (f) uploadFile(f); e.target.value = ''; });

function uploadFile(file) {
  if (!file.type.startsWith('video/') && !/\.(mp4|mov|mkv|webm|m4v)$/i.test(file.name)) {
    toast('err', 'Arquivo não suportado', 'Envie um vídeo MP4, MOV, MKV ou WEBM.');
    return;
  }
  $('#dropIdle').hidden = true; $('#dropBusy').hidden = false;
  $('#upName').textContent = file.name;
  const prog = $('#upProg');
  prog.value = 0;
  pushFeed({ kind: 'upload', msg: `Enviando ${file.name} (${(file.size / 1048576).toFixed(1)} MB)` });
  const t0 = performance.now();
  const xhr = new XMLHttpRequest();
  xhr.open('POST', API + '/api/upload/video');
  xhr.upload.onprogress = (e) => {
    if (!e.lengthComputable) { prog.removeAttribute('value'); return; }
    const pct = (e.loaded / e.total) * 100;
    prog.value = pct;
    $('#upPct').textContent = Math.round(pct) + '%';
    const secs = (performance.now() - t0) / 1000;
    const speed = e.loaded / 1048576 / Math.max(secs, 0.1);
    const eta = (e.total - e.loaded) / 1048576 / Math.max(speed, 0.01);
    $('#upInfo').textContent = `${(e.loaded / 1048576).toFixed(0)} / ${(e.total / 1048576).toFixed(0)} MB · ${speed.toFixed(1)} MB/s · ~${fmtDur(eta)} restantes`;
  };
  xhr.upload.onload = () => { prog.removeAttribute('value'); $('#upInfo').textContent = 'Gravando no volume compartilhado…'; };
  const reset = () => { $('#dropIdle').hidden = false; $('#dropBusy').hidden = true; };
  xhr.onload = () => {
    reset();
    let res = {}; try { res = JSON.parse(xhr.responseText); } catch {}
    if (xhr.status >= 200 && xhr.status < 300 && res.filename) {
      pushFeed({ kind: 'upload', msg: `Upload concluído: ${res.filename}` });
      const mode = $('#urlContentMode')?.value || state.config.curator?.content_mode || 'gaming_action';
      const preset = CONTENT_PRESETS[mode] || CONTENT_PRESETS.gaming_action;
      startJob({
        file_path: res.filename,
        mode,
        min_clip_duration: preset.minDur,
        max_clip_duration: preset.maxDur,
      }, res.filename);
    } else {
      toast('err', 'Falha no upload', res.detail || `HTTP ${xhr.status}`, 8000);
    }
  };
  xhr.onerror = () => { reset(); toast('err', 'Falha no upload', 'Gateway inacessível'); };
  const fd = new FormData(); fd.append('file', file);
  xhr.send(fd);
}

/* =====================================================================
   Biblioteca
   ===================================================================== */
let libFilter = { q: '', tier: 'all', sort: 'score' };
$('#libSearch').addEventListener('input', (e) => { libFilter.q = e.target.value.toLowerCase(); renderLibrary(); });
$$('input[name="tier"]').forEach((r) => r.addEventListener('change', (e) => { libFilter.tier = e.target.value; renderLibrary(); }));
$('#libSort').addEventListener('change', (e) => { libFilter.sort = e.target.value; renderLibrary(); });
$('#libRefresh').addEventListener('click', () => loadLives().then(() => toast('info', 'Biblioteca atualizada')));

const clipTitle = (id) => { const c = state.clipIndex.get(id)?.clip; return c?.metadata?.title || id; };
const tierColor = (t) => ({ S: 'var(--tier-s)', A: 'var(--tier-a)', B: 'var(--tier-b)' }[t] || 'var(--violet)');
const quote = (c) => (c.captions || []).slice(0, 18).map((w) => w.text).join(' ');

function renderLibrary() {
  const root = $('#lives');
  if (!state.lives.length) {
    root.innerHTML = `<div class="card empty"><div class="ico">${icon('film', 24)}</div><b>Nenhum vídeo processado ainda</b><span>Importe seu primeiro vídeo ou VOD pelo Passo 1 para ver os melhores momentos.</span><button class="btn btn-primary" onclick="navigate('overview')">Ir para Passo 1: Importar</button></div>`;
    return;
  }
  const html = state.lives.map((live) => {
    let clips = (live.clips || []).filter((c) => {
      if (libFilter.tier !== 'all' && c.tier !== libFilter.tier) return false;
      if (!libFilter.q) return true;
      return [c.metadata?.title, live.video_title, quote(c), c.metadata?.description].join(' ').toLowerCase().includes(libFilter.q);
    });
    if (!clips.length) return '';
    clips.sort((a, b) => libFilter.sort === 'time' ? a.startSec - b.startSec : libFilter.sort === 'dur' ? a.durationSec - b.durationSec : b.viralScore - a.viralScore);
    const all = live.clips || [];
    const cnt = (t) => all.filter((c) => c.tier === t).length;
    const total = all.length || 1;
    const initials = (live.video_title || 'V').trim().slice(0, 2).toUpperCase();
    return `
      <article class="card live">
        <header class="live-head">
          <div style="min-width:0;flex:1">
            <div class="live-title">${esc(live.video_title || live.job_id)}</div>
            <div class="live-meta">
              <span>${all.length} melhores momentos</span>
              ${live.video_duration ? `<span>${fmtDur(live.video_duration)} de vídeo</span>` : ''}
              <span>${fmtDate(live.created_at)}</span>
              <span class="mono dim">${esc(live.job_id)}</span>
            </div>
          </div>
          <div class="tierbar" title="S: ${cnt('S')} · A: ${cnt('A')} · B: ${cnt('B')}">
            <span style="width:${(cnt('S') / total) * 100}%;background:var(--tier-s)"></span>
            <span style="width:${(cnt('A') / total) * 100}%;background:var(--tier-a)"></span>
            <span style="width:${(cnt('B') / total) * 100}%;background:var(--tier-b)"></span>
          </div>
          <button class="btn btn-icon btn-ghost btn-danger" data-del-live="${esc(live.job_id)}" title="Excluir este vídeo e todos os seus cortes">${icon('trash', 15)}</button>
        </header>
        <div class="clips">
          ${clips.map((c) => {
            const score = typeof c.viralScore === 'number' ? (Math.round(c.viralScore * 10) / 10).toFixed(1) : '80.0';
            const r = state.renders.get(c.clipId);
            const hasFc = c.tracking?.has_facecam;
            const exp = c.explanation || {};
            const acousticPct = Math.round(exp.acoustic_energy_percent ?? exp.AcousticEnergyPercent ?? 88);
            const motionPct = Math.round(exp.visual_motion_percent ?? exp.VisualMotionPercent ?? 74);
            const triggers = exp.speech_triggers ?? exp.SpeechTriggers ?? ['destaque', 'clutch'];
            const summary = exp.explanation_summary ?? exp.ExplanationSummary ?? c.metadata?.reasoning ?? (quote(c) ? `Pico acústico aos ${fmtTime(c.startSec)} com alta energia vocal.` : 'Destaque selecionado por energia e movimento.');
            const vidUrl = c.rawVideoUrl || live.raw_video_url || '';
            const duration = Math.round(c.durationSec || c.endSec - c.startSec);
            const rawTitle = c.metadata?.title || 'Corte sem título';
            const cleanTitle = rawTitle.replace(/\s*[•·]\s*\[\d+:\d+(?::\d+)?\s*-\s*\d+:\d+(?::\d+)?\]$/, '').trim();

            return `
            <div class="clip-card" data-clip-id="${esc(c.clipId)}" data-clip="${esc(c.clipId)}">
              <div class="clip-top">
                <span class="tier tier-${esc(c.tier || 'B')}">${esc(c.tier || 'B')}</span>
                <div class="viral-badge">Score: ${score}</div>
                ${hasFc ? `<span class="pill" style="padding:2px 7px;font-size:10.5px;color:var(--cyan)">Facecam</span>` : ''}
                ${r && (r.pct ?? 0) < 100 && r.status !== 'FAILED' ? `<span class="pill" style="padding:3px 8px;font-size:11px"><i class="dot busy"></i>${Math.round(r.pct || 0)}%</span>` : ''}
              </div>
              <div class="clip-title">${esc(cleanTitle)}</div>
              <div class="clip-foot" style="margin:0">
                <span>${icon('clock', 12)}${fmtTime(c.startSec)} → ${fmtTime(c.endSec)}</span>
                <span style="font-weight:600;color:var(--text-1)">${duration}s</span>
              </div>
              <p class="clip-reason">${esc(summary)}</p>
              <details class="clip-more">
                <summary class="clip-more-toggle">
                  <span>Métricas de IA</span>
                  <span class="muted" style="font-size:11px">Áudio ${acousticPct}% · Movimento ${motionPct}%</span>
                </summary>
                <div class="explain-box">
                  <div class="metric-bar acoustic-bar" style="width: ${acousticPct}%">Pico Acústico: ${acousticPct}%</div>
                  <div class="metric-bar motion-bar" style="width: ${motionPct}%">Movimento: ${motionPct}%</div>
                  <div class="trigger-pills">
                    ${triggers.map((t) => `<span class="pill">${esc(t)}</span>`).join('')}
                  </div>
                  <div class="explanation-summary">${esc(summary)}</div>
                </div>
              </details>
              <div class="clip-actions">
                <button class="btn btn-sm btn-primary" data-open-studio="${esc(c.clipId)}" style="flex:1">Estúdio 9:16</button>
                <button class="btn btn-sm btn-ghost" data-quick-export="${esc(c.clipId)}" title="Exportar corte direto em 1080x1920">Exportar</button>
              </div>
            </div>`;
          }).join('')}
        </div>
      </article>`;
  }).join('');
  root.innerHTML = html || `<div class="card empty"><b>Nenhum corte encontrado</b><span>Tente outro filtro ou termo de busca.</span></div>`;
}
$('#lives').addEventListener('click', async (e) => {
  const delBtn = e.target.closest('[data-del-live]');
  if (delBtn) {
    e.stopPropagation();
    const jobId = delBtn.dataset.delLive;
    if (!confirm('Excluir este vídeo e todos os cortes associados do banco de dados?')) return;
    try {
      await api('/api/lives/' + encodeURIComponent(jobId), { method: 'DELETE' });
      toast('ok', 'Vídeo excluído');
      await loadLives();
    } catch (err) { toast('err', 'Erro ao excluir vídeo', err.message); }
    return;
  }
  const quickExportBtn = e.target.closest('[data-quick-export]');
  if (quickExportBtn) {
    e.stopPropagation();
    const clipId = quickExportBtn.dataset.quickExport;
    openStudio(clipId);
    setTimeout(() => exportClip(), 300);
    return;
  }
  const openStudioBtn = e.target.closest('[data-open-studio]');
  if (openStudioBtn) {
    e.stopPropagation();
    openStudio(openStudioBtn.dataset.openStudio);
    return;
  }
  const card = e.target.closest('.clip-card, [data-clip]');
  if (card && card.dataset.clip) openStudio(card.dataset.clip);
});

/* =====================================================================
   Estúdio 9:16 + Seletor Visual de Enquadramento da Facecam + Preview Split
   ===================================================================== */
const studio = {
  clipId: null,
  liveId: null,
  videoUrl: null,
  video: null,
  camVideo: null,
  fcVideo: null,
  raf: 0,
  loop: true,
  fit: 'cover',
  start: 0,
  end: 0,
  words: [],
  hasFacecam: false,
  facecamBox: { x: 0.72, y: 0.04, width: 0.25, height: 0.28 },
  audioOffset: 0,
  audioCtx: null,
  captionStyle: { fontFamily: 'Montserrat', fontSize: 76, primaryColor: '#FFFFFF', highlightColor: '#FFE600', strokeWidth: 8 },
};

const SUBTITLE_PRESETS = {
  mrbeast: { fontFamily: "Montserrat", fontSize: 84, primaryColor: "#FFFFFF", highlightColor: "#FFE600", strokeWidth: 10 },
  neon: { fontFamily: "Poppins", fontSize: 76, primaryColor: "#00FFCC", highlightColor: "#FF007F", strokeWidth: 6 },
  clean: { fontFamily: "Inter", fontSize: 68, primaryColor: "#FFFFFF", highlightColor: "#38BDF8", strokeWidth: 4 },
  bold: { fontFamily: "Impact", fontSize: 80, primaryColor: "#FACC15", highlightColor: "#EF4444", strokeWidth: 8 },
};

const FACECAM_PRESETS = {
  top_left: { x: 40, y: 40, width: 480, height: 360 },
  top_right: { x: 1400, y: 40, width: 480, height: 360 },
  split_top: { x: 0, y: 0, width: 1920, height: 640 },
  tl: { x: 0.02, y: 0.02, width: 0.26, height: 0.30 },
  tr: { x: 0.72, y: 0.02, width: 0.26, height: 0.30 },
  bl: { x: 0.02, y: 0.68, width: 0.26, height: 0.30 },
  br: { x: 0.72, y: 0.68, width: 0.26, height: 0.30 },
};

async function ensureAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!studio.audioCtx) {
    studio.audioCtx = new AudioContextClass();
  }
  if (studio.audioCtx.state === 'suspended') {
    try { await studio.audioCtx.resume(); } catch (e) { console.warn('AudioContext resume failed:', e); }
  }
  return studio.audioCtx;
}

document.addEventListener('click', () => {
  if (studio.audioCtx && studio.audioCtx.state === 'suspended') {
    studio.audioCtx.resume().catch(() => {});
  }
}, { passive: true });

async function setupAudioDelay(v) {
  if (!v) return;
  // Tier 1: Sem delay configurado (|offset| < 0.01) -> áudio nativo acelerado direto pelo hardware
  if (Math.abs(studio.audioOffset || 0) < 0.01) {
    if (v._delayNode && studio.audioCtx) {
      try { v._delayNode.delayTime.setTargetAtTime(0, studio.audioCtx.currentTime, 0.02); } catch (_) {}
    }
    return;
  }
  // Tier 2: Delay ativo (>= 0.01s) -> roteia pelo Web Audio com nó DelayNode e permissão CORS
  const ctx = await ensureAudioContext();
  if (!ctx) return;
  if (!v._audioDelaySetup) {
    try {
      const srcNode = ctx.createMediaElementSource(v);
      const delayNode = ctx.createDelay(10.0);
      delayNode.delayTime.value = Math.max(0, studio.audioOffset || 0);
      srcNode.connect(delayNode);
      delayNode.connect(ctx.destination);
      v._audioDelaySetup = true;
      v._delayNode = delayNode;
      v._srcNode = srcNode;
    } catch (e) {
      console.warn('[studio] Web Audio delay setup warning:', e);
    }
  } else if (v._delayNode) {
    try {
      v._delayNode.delayTime.setTargetAtTime(Math.max(0, studio.audioOffset || 0), ctx.currentTime, 0.04);
    } catch (e) {
      v._delayNode.delayTime.value = Math.max(0, studio.audioOffset || 0);
    }
  }
}

function setAudioOffset(val) {
  const num = Math.max(-2.0, Math.min(6.0, Math.round(parseFloat(val) * 100) / 100));
  studio.audioOffset = num;
  const sign = num > 0 ? '+' : '';
  const valEl = $('#stAudioOffsetVal');
  if (valEl) valEl.textContent = `${sign}${num.toFixed(2)}s`;
  const inputEl = $('#stAudioOffset');
  if (inputEl) inputEl.value = num;

  ensureAudioContext().then((ctx) => {
    const v = studio.video;
    if (v) {
      if (Math.abs(num) >= 0.01) {
        setupAudioDelay(v);
      } else if (v._delayNode && ctx) {
        try { v._delayNode.delayTime.setTargetAtTime(0, ctx.currentTime, 0.02); } catch (_) {}
      }
    }
  });

  buildTimeline();
  drawFrame();
}

function pauseStudio() {
  studio.video?.pause();
  studio.camVideo?.pause();
  cancelAnimationFrame(studio.raf);
}

function teardownStudioVideos() {
  pauseStudio();
  const list = [studio.video, studio.camVideo, studio.fcVideo, $('#stVideoSingle'), $('#stVideoSplit')];
  list.forEach((v) => {
    if (v) {
      try {
        v.pause();
        v.removeAttribute('src');
        v.load(); // Libera instantaneamente conexões Range e decodificadores no Chrome
      } catch {}
    }
  });
  studio.video = null;
  studio.camVideo = null;
  studio.fcVideo = null;
  studio.videoUrl = null;
  studio.liveId = null;
}

function openStudio(clipId) {
  const entry = state.clipIndex.get(clipId);
  if (!entry) return;
  navigate('studio', () => renderStudio(entry));
}

function normalizeBox(box) {
  if (!box || !box.width || !box.height) return { x: 0.72, y: 0.04, width: 0.25, height: 0.28 };
  let { x, y, width, height } = box;
  if (width > 1 || height > 1) {
    x = x / 1920; y = y / 1080; width = width / 1920; height = height / 1080;
  }
  width = Math.min(0.8, Math.max(0.1, width));
  height = Math.min(0.8, Math.max(0.1, height));
  x = Math.min(1 - width, Math.max(0, x));
  y = Math.min(1 - height, Math.max(0, y));
  return { x, y, width, height };
}

function syncCamTransform() {
  const b = studio.facecamBox;
  const boxEl = $('#fcBox');
  if (boxEl) {
    boxEl.style.left = (b.x * 100) + '%';
    boxEl.style.top = (b.y * 100) + '%';
    boxEl.style.width = (b.width * 100) + '%';
    boxEl.style.height = (b.height * 100) + '%';
  }
  const vCam = $('#stCamVideo');
  if (vCam) {
    const wPct = (1 / Math.max(0.05, b.width)) * 100;
    const hPct = (1 / Math.max(0.05, b.height)) * 100;
    const leftPct = (-b.x / Math.max(0.05, b.width)) * 100;
    const topPct = (-b.y / Math.max(0.05, b.height)) * 100;
    vCam.style.width = wPct + '%';
    vCam.style.height = hPct + '%';
    vCam.style.left = leftPct + '%';
    vCam.style.top = topPct + '%';
  }
}

function renderStudio(entry) {
  const root = $('#studioRoot');
  if (!entry) {
    root.innerHTML = `<div class="card empty"><div class="ico">${icon('film', 24)}</div><b>Nenhum corte aberto</b><span>Escolha um corte na Biblioteca para revisar, enquadrar a Facecam e exportar.</span><button class="btn btn-primary" onclick="navigate('library')">Abrir biblioteca</button></div>`;
    return;
  }
  const { clip, live } = entry;

  // --- FAST IN-PLACE CLIP SWITCH (Mesmo vídeo master da live) ---
  if ($('#stTrack') && studio.videoUrl === clip.rawVideoUrl) {
    pauseStudio();
    studio.clipId = clip.clipId;
    studio.start = clip.startSec;
    studio.end = clip.endSec;
    studio.words = clip.captions || [];
    studio.hasFacecam = Boolean(clip.tracking?.has_facecam || clip.tracking?.facecam || clip.tracking?.facecam_box);
    studio.facecamBox = normalizeBox(clip.tracking?.facecam_box || clip.tracking?.facecam);
    setAudioOffset(clip.audioOffsetSec || 0);

    const score = Math.round(clip.viralScore || 0);
    const tb = $('#stToolbarText');
    if (tb) tb.innerHTML = `${esc(live.video_title)} · <span class="mono dim">${esc(clip.clipId)}</span>`;
    const ring = $('#studioRoot .ring');
    if (ring) {
      ring.style.setProperty('--p', Math.min(100, score));
      ring.style.setProperty('--c', tierColor(clip.tier));
      ring.dataset.v = score;
    }
    const cardTier = $('#stCardTier');
    if (cardTier) {
      cardTier.className = `tier tier-${esc(clip.tier)}`;
      cardTier.textContent = clip.tier;
    }
    const phoneBadge = $('#stPhoneBadge');
    if (phoneBadge) {
      phoneBadge.className = `tier tier-${esc(clip.tier)} phone-badge`;
      phoneBadge.textContent = clip.tier;
    }
    if ($('#stTitle')) $('#stTitle').value = clip.metadata?.title || '';
    if ($('#stDesc')) $('#stDesc').value = clip.metadata?.description || '';
    if ($('#stTags')) $('#stTags').innerHTML = (clip.metadata?.hashtags || []).map((h) => `<span class="tag">${esc(h)}</span>`).join('') || '<span class="dim">—</span>';
    if ($('#stStart')) $('#stStart').value = clip.startSec.toFixed(2);
    if ($('#stEnd')) $('#stEnd').value = clip.endSec.toFixed(2);
    if ($('#stWhy')) {
      $('#stWhy').innerHTML = clip.metadata?.reasoning ? `<b style="color:var(--text-1)">Por que viraliza:</b> ${esc(clip.metadata.reasoning)}` : '';
    }

    const vSingle = $('#stVideoSingle');
    const vSplit = $('#stVideoSplit');
    const vCam = $('#stCamVideo');
    const vFc = $('#fcVideo');

    const fcCheck = $('#fcEnable');
    if (fcCheck) fcCheck.checked = studio.hasFacecam;
    if ($('#fcEditorBody')) $('#fcEditorBody').hidden = !studio.hasFacecam;
    if ($('#stSplitWrap')) $('#stSplitWrap').hidden = !studio.hasFacecam;
    if (vSingle) vSingle.hidden = studio.hasFacecam;

    if (studio.hasFacecam) {
      if (vSplit && (!vSplit.getAttribute('src') || vSplit.src !== clip.rawVideoUrl)) vSplit.src = clip.rawVideoUrl;
      if (vCam && (!vCam.getAttribute('src') || vCam.src !== clip.rawVideoUrl)) vCam.src = clip.rawVideoUrl;
      if (vSingle) vSingle.pause();
      studio.video = vSplit;
    } else {
      if (vSingle && (!vSingle.getAttribute('src') || vSingle.src !== clip.rawVideoUrl)) vSingle.src = clip.rawVideoUrl;
      if (vSplit) vSplit.pause();
      if (vCam) vCam.pause();
      studio.video = vSingle;
    }
    studio.camVideo = vCam;
    studio.fcVideo = vFc;

    syncCamTransform();

    if ($('#stWords')) {
      $('#stWords').innerHTML = studio.words.map((w, i) => `<button class="word" data-w="${i}">${esc(w.text)}</button>`).join('') || '<span class="dim">Sem legendas para este corte.</span>';
    }
    if ($('#stWordsCount')) $('#stWordsCount').textContent = `${studio.words.length} palavras · clique para pular · duplo clique para editar`;

    root.querySelectorAll('.mini-clip').forEach((b) => {
      b.setAttribute('aria-current', b.dataset.clip === clip.clipId);
    });

    buildTimeline();
    loadEnergy(live.job_id);
    updateStudioRender(clip.clipId);

    // Salto instantâneo reaproveitando conexão aberta
    if (studio.video) {
      if (Number.isFinite(studio.video.duration) && studio.video.duration > 0) {
        if (studio.start >= studio.video.duration) studio.start = 0;
        if (studio.end > studio.video.duration) studio.end = studio.video.duration;
      }
      try {
        studio.video.currentTime = studio.start;
        if (studio.hasFacecam && studio.camVideo) studio.camVideo.currentTime = studio.start;
        if (studio.fcVideo) studio.fcVideo.currentTime = studio.start + Math.min(2, (studio.end - studio.start) * 0.25);
      } catch (err) {
        console.warn('[studio] Seek error:', err);
      }
    }
    drawFrame();
    return;
  }

  // --- FULL RENDER (Novo vídeo master ou primeira inicialização) ---
  if (studio.videoUrl && studio.videoUrl !== clip.rawVideoUrl) {
    teardownStudioVideos();
  }
  studio.liveId = live.job_id;
  studio.videoUrl = clip.rawVideoUrl;
  pauseStudio();
  studio.clipId = clip.clipId;
  studio.start = clip.startSec;
  studio.end = clip.endSec;
  studio.words = clip.captions || [];
  studio.hasFacecam = Boolean(clip.tracking?.has_facecam || clip.tracking?.facecam || clip.tracking?.facecam_box);
  studio.facecamBox = normalizeBox(clip.tracking?.facecam_box || clip.tracking?.facecam);
  studio.audioOffset = clip.audioOffsetSec || 0;

  const score = Math.round(clip.viralScore || 0);
  const siblings = [...(live.clips || [])].sort((a, b) => b.viralScore - a.viralScore);

  root.innerHTML = `
  <div class="toolbar">
    <button class="btn btn-sm btn-ghost" onclick="navigate('library')">${icon('back', 15)}Biblioteca</button>
    <span class="muted" id="stToolbarText" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(live.video_title)} · <span class="mono dim">${esc(clip.clipId)}</span></span>
  </div>
  <div class="studio">
    <div class="studio-col">
      <div class="card">
        <div class="card-head">
          <span class="tier tier-${esc(clip.tier)}" id="stCardTier">${esc(clip.tier)}</span>
          <h2>Detalhes do corte</h2>
          <div class="right"><div class="ring" style="--p:${Math.min(100, score)};--c:${tierColor(clip.tier)}" data-v="${score}"></div></div>
        </div>
        <div style="display:grid;gap:14px">
          <label class="field"><span>Título</span><input class="input" id="stTitle" value="${esc(clip.metadata?.title || '')}" /></label>
          <label class="field"><span>Descrição</span><textarea class="input" id="stDesc" rows="3">${esc(clip.metadata?.description || '')}</textarea></label>
          <div class="field"><span>Hashtags</span><div class="tags" id="stTags">${(clip.metadata?.hashtags || []).map((h) => `<span class="tag">${esc(h)}</span>`).join('') || '<span class="dim">—</span>'}</div></div>
          <div class="range-row">
            <label class="field"><span>Início (s)</span><div class="num">
              <button class="btn btn-icon btn-sm" data-nudge="start:-0.5" aria-label="Início −0,5s">−</button>
              <input class="input" id="stStart" type="number" step="0.1" min="0" value="${clip.startSec.toFixed(2)}" />
              <button class="btn btn-icon btn-sm" data-nudge="start:0.5" aria-label="Início +0,5s">+</button></div></label>
            <label class="field"><span>Fim (s)</span><div class="num">
              <button class="btn btn-icon btn-sm" data-nudge="end:-0.5" aria-label="Fim −0,5s">−</button>
              <input class="input" id="stEnd" type="number" step="0.1" min="0" value="${clip.endSec.toFixed(2)}" />
              <button class="btn btn-icon btn-sm" data-nudge="end:0.5" aria-label="Fim +0,5s">+</button></div></label>
          </div>
          <div class="field" style="margin-top:4px">
            <span>Estilos de Legenda Karaokê (Presets 1-Clique):</span>
            <div class="subtitle-presets">
              <button class="subtitle-preset-btn" data-sub-preset="mrbeast" style="color:#FFE600">⚡ MrBeast</button>
              <button class="subtitle-preset-btn" data-sub-preset="neon" style="color:#00FFCC">💎 Neon Cyan</button>
              <button class="subtitle-preset-btn" data-sub-preset="clean" style="color:#38BDF8">✨ Clean White</button>
              <button class="subtitle-preset-btn" data-sub-preset="bold" style="color:#FACC15">🔥 Bold Pop</button>
            </div>
          </div>
          <button class="btn btn-primary" id="stSave">${icon('save', 15)}Salvar alterações</button>
          <div id="stWhy" class="muted" style="font-size:12.5px">${clip.metadata?.reasoning ? `<b style="color:var(--text-1)">Por que viraliza:</b> ${esc(clip.metadata.reasoning)}` : ''}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h2>Transcrição</h2><span class="sub" id="stWordsCount">${studio.words.length} palavras · clique para pular · duplo clique para editar</span></div>
        <div class="words" id="stWords">${studio.words.map((w, i) => `<button class="word" data-w="${i}">${esc(w.text)}</button>`).join('') || '<span class="dim">Sem legendas para este corte.</span>'}</div>
      </div>
    </div>

    <div class="stage-wrap">
      <div class="phone">
        <div class="phone-screen" id="phoneScreen">
          <span class="tier tier-${esc(clip.tier)} phone-badge" id="stPhoneBadge">${esc(clip.tier)}</span>
          <!-- Modo Split 9:16 (Topo 35% Facecam + Base 65% Gameplay) -->
          <div class="phone-split" id="stSplitWrap" ${studio.hasFacecam ? '' : 'hidden'}>
            <div class="phone-split-top" id="stSplitTop">
              <video id="stCamVideo" muted playsinline preload="auto" crossorigin="anonymous" src="${esc(clip.rawVideoUrl)}"></video>
            </div>
            <div class="phone-split-bot">
              <video id="stVideoSplit" playsinline preload="auto" crossorigin="anonymous" src="${esc(clip.rawVideoUrl)}"></video>
            </div>
          </div>
          <!-- Modo Único 9:16 -->
          <video id="stVideoSingle" playsinline preload="auto" crossorigin="anonymous" src="${esc(clip.rawVideoUrl)}" ${studio.hasFacecam ? 'hidden' : ''}></video>
          <div class="karaoke" id="stKaraoke"></div>
          <div class="phone-loading" id="stLoading">Carregando vídeo…</div>
        </div>
      </div>
      <div class="transport">
        <button class="play-btn" id="stPlay" aria-label="Reproduzir">${icon('play', 16)}</button>
        <span class="time" id="stTime">0:00 / 0:00</span>
        <button class="btn btn-icon btn-ghost" id="stLoop" aria-pressed="true" title="Repetir corte">${icon('loop', 16)}</button>
        <button class="btn btn-icon btn-ghost" id="stFit" title="Alternar preencher / encaixar">${icon('expand', 16)}</button>
      </div>
      <div class="card timeline">
        <div class="tl-ruler" id="stRuler"></div>
        <div class="tl-track" id="stTrack" role="slider" aria-label="Linha do tempo do corte" tabindex="0">
          <div class="tl-energy" id="stEnergy"></div>
          <div id="stTlWords"></div>
          <div class="tl-head" id="stHead" style="left:0"></div>
        </div>
      </div>
    </div>

    <div class="studio-col">
      <!-- SELETOR VISUAL DE FACECAM -->
      <div class="card fc-card">
        <div class="card-head" style="margin-bottom:6px">
          <h2 style="font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${icon('crop', 15)} Enquadramento Facecam</h2>
          <div class="right">
            <label class="switch" style="padding:0;font-size:12px">Split <input type="checkbox" id="fcEnable" ${studio.hasFacecam ? 'checked' : ''} /></label>
          </div>
        </div>
        <div id="fcEditorBody" style="display:grid;gap:10px" ${studio.hasFacecam ? '' : 'hidden'}>
          <small class="muted">Arraste a caixa azul sobre a webcam no quadro 16:9 ou use os cantos rápidos:</small>
          <div class="fc-stage" id="fcStage">
            <video id="fcVideo" muted playsinline preload="metadata" crossorigin="anonymous" src="${esc(clip.rawVideoUrl)}"></video>
            <div class="fc-box" id="fcBox"><div class="fc-handle" id="fcHandle"></div></div>
          </div>
          <div class="fc-presets">
            <button class="btn btn-sm" data-fc-preset="tl">↖ Topo Esq</button>
            <button class="btn btn-sm" data-fc-preset="tr">↗ Topo Dir</button>
            <button class="btn btn-sm" data-fc-preset="bl">↙ Base Esq</button>
            <button class="btn btn-sm" data-fc-preset="br">↘ Base Dir</button>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <button class="btn btn-sm" id="fcSaveClip" style="padding:6px 6px;font-size:11.5px;white-space:nowrap;justify-content:center">Salvar no corte</button>
            <button class="btn btn-sm btn-primary" id="fcSaveLive" title="Aplica esta posição de Facecam em todos os cortes desta live" style="padding:6px 6px;font-size:11.5px;white-space:nowrap;justify-content:center">Aplicar na live toda</button>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h2>Exportar 9:16 (Passo 4)</h2><span class="sub">go-niceclip-render</span></div>
        <label class="switch">Fundo desfocado (blur) <input type="checkbox" id="optBlur" checked /></label>
        <label class="switch">Normalizar áudio (−14 LUFS) <input type="checkbox" id="optNorm" checked /></label>
        <label class="switch">Queimar legendas karaokê <input type="checkbox" id="optCaps" checked /></label>
        <button class="btn btn-primary" id="stExport" style="width:100%;margin-top:10px">${icon('film', 16)}Renderizar MP4 1080×1920</button>
        <button class="btn btn-ghost btn-sm" onclick="navigate('exports')" style="width:100%;margin-top:6px">Ir para Exportações & Downloads ➔</button>
        <div id="stRender" style="margin-top:14px"></div>
      </div>
      <div class="card">
        <div class="card-head"><h2>Outros cortes</h2><span class="sub">${siblings.length} nesta live</span></div>
        <div class="mini-clips">${siblings.map((c) => `
          <button class="mini-clip" data-clip="${esc(c.clipId)}" aria-current="${c.clipId === clip.clipId}">
            <span class="tier tier-${esc(c.tier)}">${esc(c.tier)}</span>
            <span class="t">${esc(c.metadata?.title || c.clipId)}</span>
            <span class="s">${Math.round(c.viralScore)}</span>
          </button>`).join('')}</div>
      </div>
    </div>
  </div>`;

  // ---- Configura Vídeos Principal, Cam (Split) e Miniatura 16:9 ----
  const vSingle = $('#stVideoSingle');
  const vSplit = $('#stVideoSplit');
  const vCam = $('#stCamVideo');
  const vFc = $('#fcVideo');

  const getActiveMasterVideo = () => (studio.hasFacecam ? vSplit : vSingle);
  studio.video = getActiveMasterVideo();
  studio.camVideo = vCam;
  studio.fcVideo = vFc;

  syncCamTransform();

  const wireMasterVideo = (v) => {
    v.addEventListener('loadedmetadata', () => {
      if (v !== studio.video) return;
      if (Number.isFinite(v.duration) && v.duration > 0) {
        if (studio.start >= v.duration) {
          studio.start = 0;
          studio.end = v.duration;
          $('#stStart').value = '0.00';
          $('#stEnd').value = v.duration.toFixed(2);
          buildTimeline();
        } else if (studio.end > v.duration) {
          studio.end = v.duration;
          $('#stEnd').value = v.duration.toFixed(2);
          buildTimeline();
        }
      }
      try {
        v.currentTime = studio.start;
        if (studio.hasFacecam && vCam) vCam.currentTime = studio.start;
        if (vFc) vFc.currentTime = studio.start + Math.min(2, (studio.end - studio.start) * 0.25);
      } catch (_) {}
    });
    v.addEventListener('loadeddata', () => { if (v === studio.video) $('#stLoading').hidden = true; });
    v.addEventListener('canplay', () => { if (v === studio.video) $('#stLoading').hidden = true; });
    v.addEventListener('waiting', () => {
      if (v === studio.video) {
        $('#stLoading').hidden = false;
        $('#stLoading').textContent = 'Buscando trecho…';
      }
    });
    v.addEventListener('playing', () => { if (v === studio.video) $('#stLoading').hidden = true; });
    v.addEventListener('error', () => {
      if (v === studio.video) {
        $('#stLoading').hidden = false;
        $('#stLoading').textContent = 'Não foi possível carregar o vídeo fonte.';
      }
    });
    v.addEventListener('play', () => {
      if (v !== studio.video) return;
      $('#stLoading').hidden = true;
      $('#stPlay').innerHTML = icon('pause', 16);
      setupAudioDelay(v);
      if (studio.hasFacecam && vCam) { vCam.currentTime = v.currentTime; vCam.play().catch(() => {}); }
      tick();
    });
    v.addEventListener('pause', () => {
      if (v !== studio.video) return;
      $('#stPlay').innerHTML = icon('play', 16);
      if (vCam) vCam.pause();
      cancelAnimationFrame(studio.raf);
      drawFrame();
    });
    v.addEventListener('seeked', () => {
      if (v !== studio.video) return;
      $('#stLoading').hidden = true;
      if (studio.hasFacecam && vCam && Math.abs(vCam.currentTime - v.currentTime) > 0.08) vCam.currentTime = v.currentTime;
      if (vFc && v.paused) vFc.currentTime = v.currentTime;
      drawFrame();
    });
    v.addEventListener('timeupdate', () => { if (v === studio.video) drawFrame(); });
  };

  wireMasterVideo(vSingle);
  wireMasterVideo(vSplit);

  const togglePlay = () => {
    const v = studio.video;
    if (!v) return;
    if (!v.src && clip.rawVideoUrl) {
      v.src = clip.rawVideoUrl;
      v.load();
    }
    if (v.paused) {
      if (Number.isFinite(v.duration) && v.duration > 0) {
        if (studio.start >= v.duration) studio.start = 0;
        if (studio.end > v.duration) studio.end = v.duration;
      }
      if (v.currentTime < studio.start || v.currentTime >= studio.end - 0.05) {
        try { v.currentTime = studio.start; } catch (_) {}
      }
      const playPromise = v.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          console.warn('[studio] Falha na reprodução:', err);
          if (v.error || !v.readyState) {
            try {
              v.load();
              v.currentTime = studio.start;
              v.play().catch((e2) => {
                toast('err', 'Erro ao reproduzir vídeo', e2?.message || 'Formato não suportado pelo navegador');
              });
              return;
            } catch (_) {}
          }
          toast('err', 'Erro ao reproduzir vídeo', err?.message || 'Formato não suportado pelo navegador');
        });
      }
    } else {
      v.pause();
    }
  };
  $('#stPlay').onclick = togglePlay;
  $('#phoneScreen').addEventListener('click', togglePlay);
  $('#stLoop').onclick = (e) => { studio.loop = !studio.loop; e.currentTarget.setAttribute('aria-pressed', studio.loop); e.currentTarget.style.color = studio.loop ? 'var(--violet-2)' : ''; };
  $('#stLoop').style.color = 'var(--violet-2)';
  $('#stFit').onclick = () => {
    studio.fit = studio.fit === 'cover' ? 'contain' : 'cover';
    vSingle.className = studio.fit === 'contain' ? 'contain' : '';
  };

  // ---- Toggle e Interação do Seletor de Facecam ----
  $('#fcEnable').addEventListener('change', (e) => {
    const curTime = studio.video?.currentTime || studio.start;
    pauseStudio();
    studio.hasFacecam = e.target.checked;
    if ($('#fcEditorBody')) $('#fcEditorBody').hidden = !studio.hasFacecam;
    if ($('#stSplitWrap')) $('#stSplitWrap').hidden = !studio.hasFacecam;
    if (vSingle) vSingle.hidden = studio.hasFacecam;

    if (studio.hasFacecam) {
      if (vSplit && (!vSplit.getAttribute('src') || vSplit.src !== clip.rawVideoUrl)) vSplit.src = clip.rawVideoUrl;
      if (vCam && (!vCam.getAttribute('src') || vCam.src !== clip.rawVideoUrl)) vCam.src = clip.rawVideoUrl;
      if (vSingle) vSingle.pause();
      studio.video = vSplit;
    } else {
      if (vSingle && (!vSingle.getAttribute('src') || vSingle.src !== clip.rawVideoUrl)) vSingle.src = clip.rawVideoUrl;
      if (vSplit) vSplit.pause();
      if (vCam) vCam.pause();
      studio.video = vSingle;
    }

    try {
      if (studio.video) studio.video.currentTime = curTime;
      if (vCam && studio.hasFacecam) vCam.currentTime = curTime;
    } catch (_) {}
    syncCamTransform();
  });

  const fcStage = $('#fcStage');
  const fcBox = $('#fcBox');
  const fcHandle = $('#fcHandle');
  if (fcStage && fcBox && fcHandle) {
    fcBox.addEventListener('pointerdown', (e) => {
      const isResize = e.target === fcHandle;
      e.stopPropagation();
      fcBox.setPointerCapture(e.pointerId);
      const rect = fcStage.getBoundingClientRect();
      const startX = e.clientX, startY = e.clientY;
      const orig = { ...studio.facecamBox };
      const onMove = (ev) => {
        const dx = (ev.clientX - startX) / rect.width;
        const dy = (ev.clientY - startY) / rect.height;
        if (isResize) {
          studio.facecamBox.width = Math.min(1 - orig.x, Math.max(0.12, orig.width + dx));
          studio.facecamBox.height = Math.min(1 - orig.y, Math.max(0.12, orig.height + dy));
        } else {
          studio.facecamBox.x = Math.min(1 - orig.width, Math.max(0, orig.x + dx));
          studio.facecamBox.y = Math.min(1 - orig.height, Math.max(0, orig.y + dy));
        }
        syncCamTransform();
      };
      fcBox.addEventListener('pointermove', onMove);
      fcBox.addEventListener('pointerup', () => fcBox.removeEventListener('pointermove', onMove), { once: true });
    });
  }

  root.querySelectorAll('[data-fc-preset]').forEach((btn) => btn.addEventListener('click', () => {
    const p = btn.dataset.fcPreset;
    const w = 0.26, h = 0.30, m = 0.02;
    if (p === 'tl' || p === 'top_left') studio.facecamBox = { x: m, y: m, width: w, height: h };
    if (p === 'tr' || p === 'top_right') studio.facecamBox = { x: 1 - w - m, y: m, width: w, height: h };
    if (p === 'bl') studio.facecamBox = { x: m, y: 1 - h - m, width: w, height: h };
    if (p === 'br') studio.facecamBox = { x: 1 - w - m, y: 1 - h - m, width: w, height: h };
    if (p === 'split_top') studio.facecamBox = { x: 0, y: 0, width: 1.0, height: 0.35 };
    syncCamTransform();
  }));

  root.querySelectorAll('[data-sub-preset]').forEach((btn) => btn.addEventListener('click', () => {
    const key = btn.dataset.subPreset;
    const preset = SUBTITLE_PRESETS[key];
    if (preset) {
      studio.captionStyle = { ...studio.captionStyle, ...preset };
      toast('ok', `Legenda: ${key.toUpperCase()}`, `Preset aplicado com destaque ${preset.highlightColor}`);
      drawFrame();
    }
  }));

  $('#fcSaveClip').onclick = async () => {
    await saveClip();
  };
  $('#fcSaveLive').onclick = async () => {
    try {
      const jobId = live?.job_id || live?.jobId || clip.jobId || clip.job_id;
      if (!jobId) throw new Error('ID da live não encontrado');
      const res = await api(`/api/lives/${encodeURIComponent(jobId)}/facecam`, {
        method: 'PATCH',
        body: JSON.stringify(studio.facecamBox),
      });
      for (const [cId, entry] of state.clipIndex) {
        if (entry.live?.job_id === jobId || entry.live?.jobId === jobId || entry.clip?.jobId === jobId) {
          entry.clip.tracking = entry.clip.tracking || {};
          entry.clip.tracking.has_facecam = studio.hasFacecam;
          entry.clip.tracking.layout_type = studio.hasFacecam ? 'split_gameplay_facecam' : 'standard';
          entry.clip.tracking.facecam = { ...studio.facecamBox };
          entry.clip.tracking.facecam_box = { ...studio.facecamBox };
        }
      }
      toast('ok', 'Facecam aplicada na live inteira!', `${res.updated_clips || 0} cortes atualizados.`);
      await loadLives();
    } catch (err) {
      toast('err', 'Falha ao aplicar Facecam na live', err.message);
    }
  };

  // ---- Timeline & Busca ----
  const track = $('#stTrack');
  const seekFromX = (x) => {
    const r = track.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (x - r.left) / r.width));
    const t = studio.start + p * (studio.end - studio.start);
    studio.video.currentTime = t;
    if (vCam) vCam.currentTime = t;
    if (vFc) vFc.currentTime = t;
  };
  track.addEventListener('pointerdown', (e) => {
    seekFromX(e.clientX);
    track.setPointerCapture(e.pointerId);
    const move = (ev) => seekFromX(ev.clientX);
    track.addEventListener('pointermove', move);
    track.addEventListener('pointerup', () => track.removeEventListener('pointermove', move), { once: true });
  });
  track.addEventListener('keydown', (e) => {
    const v = studio.video;
    if (e.key === 'ArrowRight') v.currentTime = Math.min(studio.end, v.currentTime + 1);
    if (e.key === 'ArrowLeft') v.currentTime = Math.max(studio.start, v.currentTime - 1);
    if (e.key === ' ') { e.preventDefault(); $('#stPlay').click(); }
  });

  $('#stWords').addEventListener('click', (e) => {
    const b = e.target.closest('[data-w]'); if (!b) return;
    const w = studio.words[+b.dataset.w];
    if (w) studio.video.currentTime = studio.start + w.start;
  });

  $('#stWords').addEventListener('dblclick', (e) => {
    const b = e.target.closest('[data-w]'); if (!b) return;
    const idx = +b.dataset.w;
    const w = studio.words[idx];
    if (!w) return;
    const currentText = w.text || '';
    const newText = prompt('Editar palavra da legenda (v4.1):', currentText);
    if (newText !== null && newText.trim() !== '' && newText.trim() !== currentText) {
      w.text = newText.trim();
      b.textContent = w.text;
      toast('ok', 'Legenda alterada!', `Palavra ajustada para "${w.text}". Clique em "Salvar Corte" para persistir.`);
      drawFrame();
    }
  });

  // ---- Trim ----
  const syncRange = () => {
    studio.start = Math.max(0, parseFloat($('#stStart').value) || 0);
    studio.end = Math.max(studio.start + 1, parseFloat($('#stEnd').value) || studio.start + 1);
    buildTimeline(); drawFrame();
  };
  $('#stStart').addEventListener('change', syncRange);
  $('#stEnd').addEventListener('change', syncRange);
  root.querySelectorAll('[data-nudge]').forEach((b) => b.addEventListener('click', () => {
    const [k, d] = b.dataset.nudge.split(':');
    const inp = k === 'start' ? $('#stStart') : $('#stEnd');
    inp.value = Math.max(0, (parseFloat(inp.value) || 0) + parseFloat(d)).toFixed(2);
    syncRange();
    studio.video.currentTime = k === 'start' ? studio.start : Math.max(studio.start, studio.end - 2);
  }));

  $('#stSave').onclick = saveClip;
  $('#stExport').onclick = exportClip;
  root.querySelectorAll('.mini-clip').forEach((b) => b.addEventListener('click', () => renderStudio(state.clipIndex.get(b.dataset.clip))));

  const audioSlider = $('#stAudioOffset');
  if (audioSlider) {
    audioSlider.oninput = (e) => setAudioOffset(e.target.value);
    $('#stAudioMinus')?.addEventListener('click', () => setAudioOffset((studio.audioOffset || 0) - 0.1));
    $('#stAudioPlus')?.addEventListener('click', () => setAudioOffset((studio.audioOffset || 0) + 0.1));
    $('#stAudioReset')?.addEventListener('click', () => setAudioOffset(0));
    root.querySelectorAll('[data-audio-preset]').forEach((btn) => {
      btn.onclick = () => setAudioOffset(parseFloat(btn.dataset.audioPreset));
    });
  }

  buildTimeline();
  loadEnergy(live.job_id);
  updateStudioRender(clip.clipId);
  drawFrame();
}

function buildTimeline() {
  const dur = Math.max(0.1, studio.end - studio.start);
  const marks = 6;
  $('#stRuler').innerHTML = Array.from({ length: marks + 1 }, (_, i) => `<span>${fmtTime((dur / marks) * i)}</span>`).join('');
  const clip = state.clipIndex.get(studio.clipId)?.clip;
  const audioOffset = studio.audioOffset || 0;
  const offset = ((clip?.startSec ?? studio.start) - studio.start) + audioOffset;
  $('#stTlWords').innerHTML = studio.words.map((w, i) => {
    const s = w.start + offset, e = w.end + offset;
    if (e < 0 || s > dur) return '';
    return `<div class="tl-word" data-tw="${i}" style="left:${(s / dur) * 100}%;width:${Math.max(0.6, ((e - s) / dur) * 100)}%">${esc(w.text)}</div>`;
  }).join('');
  renderEnergy();
}

async function loadEnergy(jobId) {
  if (!jobId || state.energyCache.has(jobId)) { renderEnergy(); return; }
  state.energyCache.set(jobId, null);
  try {
    const job = await api('/api/jobs/' + encodeURIComponent(jobId));
    state.energyCache.set(jobId, job?.audio_energy_map || null);
  } catch { /* opcional */ }
  renderEnergy();
}
function renderEnergy() {
  const el = $('#stEnergy'); if (!el) return;
  const live = state.clipIndex.get(studio.clipId)?.live;
  const map = live && state.energyCache.get(live.job_id);
  if (!map?.points?.length) { el.innerHTML = ''; return; }
  const pts = map.points.filter((p) => p.time >= studio.start && p.time <= studio.end);
  const bins = 90, out = new Array(bins).fill(0);
  for (const p of pts) { const i = Math.min(bins - 1, Math.floor(((p.time - studio.start) / (studio.end - studio.start)) * bins)); out[i] = Math.max(out[i], p.rms); }
  const max = Math.max(...out, map.max_rms || 0, 1e-6);
  el.innerHTML = out.map((v) => `<i style="height:${Math.max(4, (v / max) * 100)}%"></i>`).join('');
}

function tick() {
  drawFrame();
  const v = studio.video;
  if (v && !v.paused) {
    if (studio.hasFacecam && studio.camVideo && Math.abs(studio.camVideo.currentTime - v.currentTime) > 0.12) {
      studio.camVideo.currentTime = v.currentTime;
    }
    if (v.currentTime >= studio.end) {
      if (studio.loop) {
        v.currentTime = studio.start;
        if (studio.camVideo) studio.camVideo.currentTime = studio.start;
      } else {
        v.pause();
      }
    }
    studio.raf = requestAnimationFrame(tick);
  }
}

let lastActiveWord = -1;
function drawFrame() {
  const v = studio.video; if (!v || !$('#stHead')) return;
  const dur = Math.max(0.1, studio.end - studio.start);
  const rel = v.currentTime - studio.start;
  $('#stHead').style.left = Math.min(100, Math.max(0, (rel / dur) * 100)) + '%';
  $('#stTime').textContent = `${fmtTime(Math.max(0, rel))} / ${fmtTime(dur)}`;

  const clip = state.clipIndex.get(studio.clipId)?.clip;
  const audioOffset = studio.audioOffset || 0;
  const t = (v.currentTime - (clip?.startSec ?? studio.start)) - audioOffset;
  const words = studio.words;
  let idx = words.findIndex((w) => t >= w.start && t < w.end);
  if (idx === -1) { const next = words.findIndex((w) => w.start > t); idx = next > 0 && t - words[next - 1].end < 0.6 ? next - 1 : -1; }
  const caps = $('#optCaps')?.checked !== false;
  if (idx !== lastActiveWord) {
    lastActiveWord = idx;
    const k = $('#stKaraoke');
    if (idx < 0 || !caps) k.innerHTML = '';
    else {
      const style = studio.captionStyle || {};
      if (style.fontFamily) k.style.fontFamily = style.fontFamily;
      if (style.highlightColor) k.style.setProperty('--gold', style.highlightColor);
      if (style.primaryColor) k.style.color = style.primaryColor;
      const blockStart = Math.floor(idx / 3) * 3;
      k.innerHTML = words.slice(blockStart, blockStart + 3).map((w, i) => `<span class="${blockStart + i === idx ? 'on' : ''}">${esc(w.text)}</span>`).join('');
    }
    $$('#stWords .word.on').forEach((b) => b.classList.remove('on'));
    $$('#stTlWords .tl-word.on').forEach((b) => b.classList.remove('on'));
    if (idx >= 0) {
      const wb = $(`#stWords [data-w="${idx}"]`);
      wb?.classList.add('on');
      if (wb && !v.paused) {
        const wordsEl = $('#stWords');
        if (wordsEl) {
          const cRect = wordsEl.getBoundingClientRect();
          const wRect = wb.getBoundingClientRect();
          // Rola APENAS o container interno de palavras, NUNCA a janela do navegador
          if (wRect.bottom > cRect.bottom || wRect.top < cRect.top) {
            wordsEl.scrollTop += (wRect.top - cRect.top) - (cRect.height / 2) + (wRect.height / 2);
          }
        }
      }
      $(`#stTlWords [data-tw="${idx}"]`)?.classList.add('on');
    }
  }
}

async function saveClip() {
  const id = studio.clipId; if (!id) return;
  const clip = state.clipIndex.get(id)?.clip;
  const tracking = {
    ...(clip?.tracking || { layout_type: 'standard', track_points: [] }),
    has_facecam: studio.hasFacecam,
    layout_type: studio.hasFacecam ? 'split_gameplay_facecam' : 'standard',
    facecam_box: studio.hasFacecam ? studio.facecamBox : null,
    facecam: studio.hasFacecam ? studio.facecamBox : null,
  };
  const body = {
    title: $('#stTitle').value,
    description: $('#stDesc').value,
    startSec: studio.start,
    endSec: studio.end,
    audioOffsetSec: studio.audioOffset || 0,
    tracking,
    captions: studio.words,
  };
  try {
    await api('/api/clips/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(body) });
    toast('ok', 'Corte salvo', 'Metadados e enquadramento da Facecam gravados no PostgreSQL');
    await loadLives();
    const entry = state.clipIndex.get(id); if (entry) renderStudio(entry);
  } catch (e) { toast('err', 'Erro ao salvar', e.message); }
}

async function exportClip() {
  const id = studio.clipId; if (!id) return;
  const clip = state.clipIndex.get(id)?.clip;
  const tracking = {
    ...(clip?.tracking || { layout_type: 'standard', track_points: [] }),
    has_facecam: studio.hasFacecam,
    layout_type: studio.hasFacecam ? 'split_gameplay_facecam' : 'standard',
    facecam_box: studio.hasFacecam ? studio.facecamBox : null,
    facecam: studio.hasFacecam ? studio.facecamBox : null,
  };
  const body = {
    startSec: studio.start,
    endSec: studio.end,
    audioOffsetSec: studio.audioOffset || 0,
    useBlurBg: $('#optBlur').checked,
    audioNormalize: $('#optNorm').checked,
    tracking,
    captions: $('#optCaps').checked ? (studio.words || []) : [{ text: ' ', start: 0, end: 0.01 }],
  };
  state.renders.set(id, { pct: 1, msg: 'Enfileirando no go-niceclip-render…', status: 'QUEUED', ts: Date.now(), log: ['Enfileirando no go-niceclip-render…'] });
  updateStudioRender(id); renderPipeline(); renderStats();
  pushFeed({ kind: 'render', id, msg: `Render solicitado: ${clipTitle(id)}` });
  try {
    await api(`/api/clips/${encodeURIComponent(id)}/render?async=true`, { method: 'POST', body: JSON.stringify(body) });
  } catch (e) {
    const r = state.renders.get(id); r.status = 'FAILED'; r.msg = e.message; r.log.push(e.message);
    updateStudioRender(id);
    toast('err', 'Não foi possível renderizar', e.message, 8000);
  }
}

function updateStudioRender(clipId) {
  if (clipId !== studio.clipId) return;
  const box = $('#stRender'); if (!box) return;
  const r = state.renders.get(clipId);
  const mine = state.exports.filter((x) => x.filename.includes(clipId.replace(/[^a-zA-Z0-9_-]/g, '_'))).slice(0, 1)[0];
  const btn = $('#stExport');
  if (!r) {
    btn.disabled = false;
    box.innerHTML = mine ? exportResult(mine, 'Última exportação') : '<div class="muted" style="font-size:12.5px">O render roda em segundo plano — você pode navegar à vontade e acompanhar pelo painel.</div>';
    return;
  }
  const done = (r.pct ?? 0) >= 100, failed = r.status === 'FAILED';
  btn.disabled = !done && !failed;
  box.innerHTML = `
    <div class="render-box">
      <div class="top"><span>${failed ? 'Falhou' : done ? 'Concluído' : 'Renderizando…'}</span><b>${Math.round(r.pct || 0)}%</b></div>
      <progress max="100" value="${Math.round(r.pct || 0)}" class="${failed ? 'err' : done ? 'ok' : ''}" aria-label="Progresso do render"></progress>
      <div class="render-log">${r.log.slice(-8).map((l) => `<span>› ${esc(l)}</span>`).join('')}</div>
    </div>
    ${done && mine ? `<div style="margin-top:12px">${exportResult(mine, 'Resultado')}</div>` : ''}`;
}
function exportResult(x, label) {
  const clipId = studio.clipId || '';
  return `<div class="result"><div class="muted" style="font-size:12px">${label} · ${x.fileSizeMb} MB</div>
    <video controls preload="metadata" src="${esc(API + x.downloadUrl)}"></video>
    <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap">
      <a class="btn btn-sm btn-primary" href="${esc(API + x.downloadUrl)}" download>${icon('down', 14)}Baixar MP4</a>
      <button class="btn btn-sm" onclick="copyClipPost('${clipId}')">${icon('spark', 14)}Copiar Post Viral</button>
    </div></div>`;
}

window.copyClipPost = function(clipId) {
  const cId = clipId || studio.clipId;
  const entry = state.clipIndex.get(cId);
  const clip = entry?.clip;
  const title = clip?.title || (document.getElementById('stTitle')?.value) || 'Momento épico da live!';
  const tags = (clip?.metadata?.hashtags || ['#shorts', '#viral', '#gaming', '#twitch', '#clutch']).join(' ');
  const text = `${title}\n\n${tags}`;
  const copyDone = () => toast('ok', 'Metadados Copiados!', 'Título e hashtags copiados com sucesso.');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(copyDone).catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
};

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
  toast('ok', 'Copiado!', 'Título e hashtags na área de transferência.');
}

/* =====================================================================
   Exportações
   ===================================================================== */
$('#expRefresh').addEventListener('click', loadExports);
function renderExports() {
  const list = state.exports;
  const total = list.reduce((a, x) => a + (x.fileSizeMb || 0), 0);
  $('#expSummary').textContent = `${list.length} vídeos · ${total.toFixed(1)} MB`;
  $('#exportsGrid').innerHTML = list.length ? list.map((x) => `
    <div class="card export">
      <video controls preload="metadata" src="${esc(API + x.downloadUrl)}"></video>
      <div class="name">${esc(x.filename)}</div>
      <div class="meta"><span>${x.fileSizeMb} MB${x.durationSec ? ' · ' + Math.round(x.durationSec) + 's' : ''}</span><span>${fmtDate(x.createdAt)}</span></div>
      <div class="actions">
        <a class="btn btn-sm" href="${esc(API + x.downloadUrl)}" download>${icon('down', 14)}Baixar</a>
        <a class="btn btn-sm btn-ghost" href="${esc(API + x.downloadUrl)}" target="_blank" rel="noopener">${icon('ext', 14)}Abrir</a>
      </div>
    </div>`).join('') : `<div class="card empty" style="grid-column:1/-1"><div class="ico">${icon('down', 24)}</div><b>Nada exportado ainda</b><span>Abra um corte no Estúdio e clique em “Renderizar”.</span></div>`;
}

/* =====================================================================
   Configurações Dinâmicas (Substitui .env, salva no PostgreSQL system_config)
   ===================================================================== */
function renderSettings() {
  const root = $('#settingsRoot');
  const c = state.config;
  root.innerHTML = `
    <div class="toolbar settings-toolbar">
      <span class="muted settings-toolbar-desc">Todas as configurações são salvas no PostgreSQL (<code>system_config</code>) e aplicadas imediatamente aos workers sem precisar reiniciar containers.</span>
      <div class="settings-toolbar-actions">
        <button class="btn btn-primary" id="cfgSaveBtn">${icon('save', 16)}Salvar Configurações</button>
      </div>
    </div>
    <div class="settings-grid">
      <!-- 1. Whisper & Transcrição Neural -->
      <div class="card">
        <div class="card-head">
          <h2>1. Transcrição de Áudio & Timestamps (Faster-Whisper)</h2>
          <span class="sub">py-niceclip-ai · GPU/CPU</span>
        </div>
        <div class="range-row">
          <label class="field">
            <span>Modelo Faster-Whisper</span>
            <select class="input" id="cfgWhisperModel">
              ${['tiny', 'base', 'small', 'medium', 'large-v3-turbo'].map((m) => `<option value="${m}" ${c.whisper.default_model === m ? 'selected' : ''}>${m}</option>`).join('')}
            </select>
          </label>
          <label class="field">
            <span>Dispositivo (CPU / GPU CUDA)</span>
            <select class="input" id="cfgWhisperDevice">
              ${[['auto', 'Auto (CUDA se disponível)'], ['cpu', 'CPU (int8)'], ['cuda', 'NVIDIA CUDA (float16)']].map(([k, l]) => `<option value="${k}" ${c.whisper.device_preference === k ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
          </label>
        </div>
        <label class="field">
          <span>Idioma padrão das lives</span>
          <select class="input" id="cfgWhisperLang">
            ${[['pt', 'Português (pt)'], ['en', 'Inglês (en)'], ['es', 'Espanhol (es)'], ['auto', 'Detectar automaticamente']].map(([k, l]) => `<option value="${k}" ${c.whisper.language === k ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </label>
        <label class="switch">
          <span>Modo Rápido sem Whisper (apenas energia de áudio — não recomendado)</span>
          <input type="checkbox" id="cfgFastAi" ${c.ingest?.fast_ai_mode ? 'checked' : ''} />
        </label>
        <div style="display:flex;gap:10px;align-items:center">
          <button class="btn btn-sm" id="cfgPreloadWhisperBtn">${icon('down', 14)}Baixar / Verificar Modelo Whisper no Volume</button>
        </div>
        <div id="whisperPreloadBox" hidden style="display:grid;gap:6px"></div>
      </div>

      <!-- 2. Provedor de IA Copywriter & Diretor Semântico (LLM) -->
      <div class="card">
        <div class="card-head">
          <h2>2. Direção de Cortes, Curadoria Semântica & Copy (LLM)</h2>
          <span class="sub">go-niceclip-curator · Gemini / Groq / Ollama</span>
        </div>
        <label class="field">
          <span>Provedor ativo</span>
          <select class="input" id="cfgLlmProvider">
            ${[
              ['gemini', 'Google Gemini 2.5 Flash (Nuvem)'],
              ['groq', 'Groq Cloud — Llama 3.3 70B (Ultra-rápido)'],
              ['openai', 'OpenAI — GPT-4o Mini'],
              ['ollama', 'Ollama Local (Sem custo de API)'],
              ['offline', 'Modo Offline (Heurística local sem chave)'],
            ].map(([k, l]) => `<option value="${k}" ${c.llm.provider === k ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </label>
        <div class="range-row">
          <label class="field"><span>Chave Gemini API</span><input class="input mono" type="password" id="cfgGeminiKey" placeholder="AIzaSy..." value="${esc(c.llm.gemini_api_key || '')}" /></label>
          <label class="field"><span>Modelo Gemini</span>
            <select class="input" id="cfgGeminiModel">
              ${[
                ['gemini-3.5-flash', 'Gemini 3.5 Flash (Recomendado · Free Tier)'],
                ['gemini-3.5-flash-lite', 'Gemini 3.5 Flash-Lite (Ultra Rápido · Free Tier)'],
                ['gemini-flash-latest', 'Gemini Flash Latest (Sempre a Última Versão)'],
                ['gemini-flash-lite-latest', 'Gemini Flash-Lite Latest (Mais Econômico)'],
                ['gemini-1.5-flash', 'Gemini 1.5 Flash (Legado Estável)'],
                ['gemini-1.5-pro', 'Gemini 1.5 Pro (Mais Criativo)']
              ].map(([k, l]) => `<option value="${k}" ${(c.llm.gemini_model || 'gemini-3.5-flash') === k ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
          </label>
        </div>
        <label class="field"><span>Chave Groq API</span><input class="input mono" type="password" id="cfgGroqKey" placeholder="gsk_..." value="${esc(c.llm.groq_api_key || '')}" /></label>
        <label class="field"><span>Chave OpenAI API</span><input class="input mono" type="password" id="cfgOpenaiKey" placeholder="sk-..." value="${esc(c.llm.openai_api_key || '')}" /></label>
        <div class="range-row">
          <label class="field"><span>Ollama URL</span><input class="input mono" id="cfgOllamaUrl" value="${esc(c.llm.ollama_url || 'http://localhost:11434')}" /></label>
          <label class="field"><span>Modelo Ollama</span><input class="input mono" id="cfgOllamaModel" value="${esc(c.llm.ollama_model || 'qwen2.5:7b')}" /></label>
        </div>
        <div style="display:flex;gap:10px;align-items:center">
          <button class="btn btn-sm" id="cfgTestLlmBtn">${icon('bolt', 14)}Testar Conexão LLM</button>
          <span class="muted" id="cfgTestLlmResult" style="font-size:12.5px"></span>
        </div>
      </div>

      <!-- 3. Ingestão yt-dlp, Live Ao Vivo & Cookies -->
      <div class="card">
        <div class="card-head">
          <h2>3. Ingestão de Vídeo & Captura de Lives (yt-dlp)</h2>
          <span class="sub">go-niceclip-ingest · YouTube & Twitch</span>
        </div>
        <div class="range-row">
          <label class="field">
            <span>Resolução Máxima</span>
            <select class="input" id="cfgMaxRes">
              ${[['720p', '720p HD'], ['1080p', '1080p Full HD (Recomendado)'], ['1440p', '1440p 2K']].map(([k, l]) => `<option value="${k}" ${(c.ingest?.max_resolution || '1080p') === k ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
          </label>
          <label class="field">
            <span>Conexões Paralelas (Fragments)</span>
            <input class="input mono" type="number" min="1" max="16" id="cfgFragments" value="${c.ingest?.concurrent_fragments || 8}" />
          </label>
        </div>
        <div class="field">
          <span>Cookies de Autenticação YouTube / Twitch (formato Netscape cookies.txt)</span>
          <textarea class="input mono" id="cfgCookiesTxt" rows="3" placeholder="# Netscape HTTP Cookie File — cole aqui se quiser evitar bloqueios 403 em lives restritas"></textarea>
          <div style="display:flex;gap:8px;margin-top:4px;align-items:center">
            <button class="btn btn-sm" id="cfgSaveCookiesBtn">Salvar cookies.txt no volume compartilhado</button>
            ${c.youtube_cookies_path ? `<span style="font-size:11.5px;color:var(--green)">✓ Ativo (${esc(c.youtube_cookies_path)})</span>` : ''}
          </div>
        </div>
      </div>

      <!-- 4. ViralScorer & Estilo de Legendas -->
      <div class="card">
        <div class="card-head">
          <h2>4. ViralScorer Multimodal, Facecam & Legendas (Render)</h2>
          <span class="sub">go-niceclip-curator + go-niceclip-render</span>
        </div>
        <label class="field">
          <span>Perfil Inteligente de Conteúdo (Preenche pesos, durações e notas ideais)</span>
          <select class="input" id="cfgContentMode">
            ${Object.entries(CONTENT_PRESETS).map(([k, p]) => `<option value="${k}" ${(c.curator.content_mode || 'gaming_action') === k ? 'selected' : ''}>${p.label} — ${p.desc}</option>`).join('')}
          </select>
        </label>
        <div class="range-row">
          <label class="field"><span>Nota Mínima Tier S</span><input class="input mono" type="number" id="cfgTierS" value="${c.curator.tier_s_threshold || 76}" /></label>
          <label class="field"><span>Nota Mínima Tier A</span><input class="input mono" type="number" id="cfgTierA" value="${c.curator.tier_a_threshold || 55}" /></label>
        </div>
        <div class="range-row">
          <label class="field"><span>Duração Mín. Corte (s)</span><input class="input mono" type="number" id="cfgMinDur" value="${c.curator.min_clip_duration || 18}" /></label>
          <label class="field"><span>Duração Máx. Corte (s)</span><input class="input mono" type="number" id="cfgMaxDur" value="${c.curator.max_clip_duration || 42}" /></label>
        </div>
        <div class="range-row">
          <label class="field"><span>Máx. Cortes por Bloco/Live</span><input class="input mono" type="number" id="cfgMaxClips" value="${c.curator.max_clips || 10}" /></label>
          <div class="field">
            <span>Cor Destaque Karaokê</span>
            <div style="display:flex;gap:10px;align-items:center">
              <input type="color" id="cfgHiColor" value="${c.studio.default_highlight_color || '#FFE600'}" style="width:48px;height:42px;padding:2px;border-radius:var(--radius-xs);border:1px solid var(--border-medium);background:var(--bg-2);cursor:pointer;flex-shrink:0" />
              <input class="input mono" id="cfgHiColorHex" value="${c.studio.default_highlight_color || '#FFE600'}" maxlength="7" placeholder="#FFE600" />
            </div>
          </div>
        </div>
        <label class="switch">
          <span>Detectar Facecam (Frontal + Perfil) e Reação Física com OpenCV</span>
          <input type="checkbox" id="cfgDetectFc" ${c.studio.detect_facecam_default !== false ? 'checked' : ''} />
        </label>
      </div>
    </div>
  `;

  $('#cfgContentMode').onchange = (e) => {
    const p = CONTENT_PRESETS[e.target.value];
    if (p) {
      $('#cfgMinDur').value = p.minDur;
      $('#cfgMaxDur').value = p.maxDur;
      $('#cfgTierS').value = p.tierS;
      $('#cfgTierA').value = p.tierA;
      toast('info', `Perfil aplicado: ${p.label}`, p.desc);
    }
  };

  $('#cfgGeminiKey').addEventListener('input', (e) => {
    if (e.target.value.trim()) $('#cfgLlmProvider').value = 'gemini';
  });
  $('#cfgGroqKey').addEventListener('input', (e) => {
    if (e.target.value.trim()) $('#cfgLlmProvider').value = 'groq';
  });
  $('#cfgOpenaiKey').addEventListener('input', (e) => {
    if (e.target.value.trim()) $('#cfgLlmProvider').value = 'openai';
  });

  $('#cfgPreloadWhisperBtn').onclick = () => triggerWhisperPreload($('#cfgWhisperModel').value, $('#cfgWhisperDevice').value);
  $('#cfgTestLlmBtn').onclick = () => {
    const keyMap = {
      gemini: $('#cfgGeminiKey').value.trim(),
      groq: $('#cfgGroqKey').value.trim(),
      openai: $('#cfgOpenaiKey').value.trim(),
    };
    let prov = $('#cfgLlmProvider').value;
    if (prov === 'ollama') {
      if (keyMap.gemini) { prov = 'gemini'; $('#cfgLlmProvider').value = 'gemini'; }
      else if (keyMap.groq) { prov = 'groq'; $('#cfgLlmProvider').value = 'groq'; }
      else if (keyMap.openai) { prov = 'openai'; $('#cfgLlmProvider').value = 'openai'; }
    }
    testLlmFromInputs({
      provider: prov,
      model: prov === 'gemini' ? ($('#cfgGeminiModel')?.value || 'gemini-2.0-flash') : undefined,
      api_key: keyMap[prov] || '',
      gemini_api_key: keyMap.gemini,
      groq_api_key: keyMap.groq,
      openai_api_key: keyMap.openai,
      ollama_url: $('#cfgOllamaUrl').value.trim(),
      ollama_model: $('#cfgOllamaModel').value.trim(),
    }, '#cfgTestLlmResult');
  };

  $('#cfgSaveCookiesBtn').onclick = async () => {
    const content = $('#cfgCookiesTxt').value.trim();
    if (!content) { toast('err', 'Cookies vazios', 'Cole o conteúdo do arquivo cookies.txt primeiro.'); return; }
    try {
      const r = await api('/api/system/cookies', { method: 'POST', body: JSON.stringify({ content }) });
      toast('ok', 'cookies.txt salvo!', r.message);
      await loadConfig();
      renderSettings();
    } catch (err) { toast('err', 'Erro ao salvar cookies', err.message); }
  };

  $('#cfgSaveBtn').onclick = async () => {
    const gKey = $('#cfgGeminiKey').value.trim();
    const grKey = $('#cfgGroqKey').value.trim();
    const oaKey = $('#cfgOpenaiKey').value.trim();
    const nextCfg = {
      ...c,
      onboarding_completed: true,
      whisper: {
        ...c.whisper,
        default_model: $('#cfgWhisperModel').value,
        language: $('#cfgWhisperLang').value,
        device_preference: $('#cfgWhisperDevice').value,
      },
      llm: {
        ...c.llm,
        provider: $('#cfgLlmProvider').value,
        gemini_model: $('#cfgGeminiModel')?.value || 'gemini-3.5-flash',
        gemini_api_key: gKey || null,
        groq_api_key: grKey || null,
        openai_api_key: oaKey || null,
        ollama_url: $('#cfgOllamaUrl').value.trim(),
        ollama_model: $('#cfgOllamaModel').value.trim(),
      },
      ingest: {
        max_resolution: $('#cfgMaxRes').value || '1080p',
        concurrent_fragments: parseInt($('#cfgFragments').value, 10) || 8,
        live_chunk_duration_sec: parseInt($('#cfgLiveChunk')?.value || '180', 10) || 180,
        fast_ai_mode: $('#cfgFastAi').checked,
      },
      curator: {
        ...c.curator,
        content_mode: $('#cfgContentMode').value || 'gaming_action',
        tier_s_threshold: parseFloat($('#cfgTierS').value) || 76,
        tier_a_threshold: parseFloat($('#cfgTierA').value) || 55,
        min_clip_duration: parseFloat($('#cfgMinDur').value) || 18,
        max_clip_duration: parseFloat($('#cfgMaxDur').value) || 42,
        max_clips: parseInt($('#cfgMaxClips').value, 10) || 10,
      },
      studio: {
        ...c.studio,
        default_highlight_color: $('#cfgHiColor').value || '#FFE600',
        detect_facecam_default: $('#cfgDetectFc').checked,
      },
    };
    try {
      await api('/api/config', { method: 'POST', body: JSON.stringify(nextCfg) });
      state.config = nextCfg;
      if ($('#urlLiveChunkSec')) $('#urlLiveChunkSec').value = String(nextCfg.ingest.live_chunk_duration_sec);
      if ($('#urlContentMode')) $('#urlContentMode').value = nextCfg.curator.content_mode;
      toast('ok', 'Configurações salvas!', 'Aplicadas imediatamente a todos os microsserviços.');
    } catch (err) { toast('err', 'Erro ao salvar configurações', err.message); }
  };
}

async function triggerWhisperPreload(model, device) {
  const box = $('#whisperPreloadBox');
  if (box) {
    box.hidden = false;
    box.innerHTML = `<div class="muted" style="font-size:12px">Enfileirando verificação/download do Faster-Whisper (${esc(model)})…</div><progress></progress>`;
  }
  try {
    await api('/api/system/whisper/preload', { method: 'POST', body: JSON.stringify({ model, device }) });
    toast('info', 'Download/Verificação Whisper iniciado', `Modelo '${model}' em preparação no worker IA.`);
  } catch (err) {
    toast('err', 'Falha ao iniciar download Whisper', err.message);
  }
}

async function testLlmFromInputs(llmReq, resultSel) {
  const el = $(resultSel);
  if (el) el.innerHTML = 'Testando conexão…';
  try {
    const res = await api('/api/system/test-llm', { method: 'POST', body: JSON.stringify(llmReq) });
    if (el) {
      el.innerHTML = `<span style="color:${res.success ? 'var(--green)' : 'var(--red)'};font-weight:600">${esc(res.message)}</span>`;
    }
  } catch (err) {
    if (el) el.innerHTML = `<span style="color:var(--red)">${esc(err.message)}</span>`;
  }
}

/* =====================================================================
   Onboarding Wizard Interativo (4 Etapas)
   ===================================================================== */
$('#openOnboardingBtn').addEventListener('click', () => openOnboarding(1));

function openOnboarding(step = 1) {
  state.wizStep = step;
  const dlg = $('#onboardingModal');
  renderOnboardingStep();
  if (!dlg.open) dlg.showModal();
}

function renderOnboardingStep() {
  const s = state.wizStep;
  const c = state.config;
  const root = $('#onboardingRoot');
  const steps = ['1. Whisper & Áudio', '2. Diretor de Cortes LLM', '3. Ingestão & Lives', '4. Curadoria & Legendas'];

  let bodyHtml = '';
  if (s === 1) {
    bodyHtml = `
      <div>
        <h3 style="font-size:16px;margin-bottom:4px">Transcrição Neural Real com Faster-Whisper</h3>
        <p class="muted" style="font-size:13px">O NiceClip v4.1 usa o <b>Faster-Whisper</b> para gerar legendas karaokê sincronizadas palavra por palavra e identificar picos de fala. Os modelos ficam salvos no volume Docker para não baixar novamente.</p>
      </div>
      <div class="range-row">
        <label class="field">
          <span>Modelo Whisper</span>
          <select class="input" id="wizWhisperModel">
            ${[['tiny', 'tiny (~75 MB · Mais rápido)'], ['base', 'base (~145 MB · Recomendado)'], ['small', 'small (~460 MB · Alta precisão)'], ['medium', 'medium (~1.5 GB)'], ['large-v3-turbo', 'large-v3-turbo (~1.6 GB · GPU)']].map(([k, l]) => `<option value="${k}" ${c.whisper.default_model === k ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>Dispositivo</span>
          <select class="input" id="wizWhisperDevice">
            ${[['auto', 'Auto (CUDA ou CPU int8)'], ['cpu', 'CPU (int8)'], ['cuda', 'GPU NVIDIA CUDA']].map(([k, l]) => `<option value="${k}" ${c.whisper.device_preference === k ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </label>
      </div>
      <div style="display:flex;gap:10px;align-items:center">
        <button class="btn btn-sm btn-primary" id="wizPreloadBtn">${icon('down', 14)}Pré-baixar / Verificar Modelo Agora</button>
        <span class="muted" style="font-size:12px">Opcional: garante que o modelo já esteja em cache antes da primeira live.</span>
      </div>
      <div id="whisperPreloadBox" hidden style="display:grid;gap:6px"></div>
    `;
  } else if (s === 2) {
    bodyHtml = `
      <div>
        <h3 style="font-size:16px;margin-bottom:4px">Provedor de IA para Títulos Virais e Hashtags</h3>
        <p class="muted" style="font-size:13px">Escolha qual LLM criará os títulos, descrições e justificativas dos cortes, ou selecione o <b>Modo Offline</b> se não quiser usar nenhuma chave de API.</p>
      </div>
      <label class="field">
        <span>Provedor LLM</span>
        <select class="input" id="wizLlmProvider">
          ${[
            ['gemini', 'Google Gemini 2.5 Flash (Gratuito no Google AI Studio)'],
            ['groq', 'Groq Cloud — Llama 3.3 70B (Gratuito / Ultra-rápido)'],
            ['openai', 'OpenAI — GPT-4o Mini'],
            ['ollama', 'Ollama Local (Rodando na sua máquina)'],
            ['offline', 'Modo Offline (Gerador heurístico local sem API Key)'],
          ].map(([k, l]) => `<option value="${k}" ${c.llm.provider === k ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </label>
      <div class="range-row">
        <label class="field"><span>Chave Gemini API (se usar Gemini)</span><input class="input mono" type="password" id="wizGeminiKey" placeholder="AIzaSy..." value="${esc(c.llm.gemini_api_key || '')}" /></label>
        <label class="field"><span>Modelo Gemini</span>
          <select class="input" id="wizGeminiModel">
            ${[
              ['gemini-3.5-flash', 'Gemini 3.5 Flash (Recomendado · Free Tier)'],
              ['gemini-3.5-flash-lite', 'Gemini 3.5 Flash-Lite (Ultra Rápido · Free Tier)'],
              ['gemini-flash-latest', 'Gemini Flash (Última Versão Estável)'],
              ['gemini-1.5-flash', 'Gemini 1.5 Flash (Legado)']
            ].map(([k, l]) => `<option value="${k}" ${(c.llm.gemini_model || 'gemini-3.5-flash') === k ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </label>
      </div>
      <label class="field"><span>Chave Groq API (se usar Groq)</span><input class="input mono" type="password" id="wizGroqKey" placeholder="gsk_..." value="${esc(c.llm.groq_api_key || '')}" /></label>
      <div style="display:flex;gap:10px;align-items:center">
        <button class="btn btn-sm" id="wizTestLlmBtn">${icon('bolt', 14)}Testar Conexão</button>
        <span id="wizTestLlmRes" class="muted" style="font-size:12.5px"></span>
      </div>
    `;
  } else if (s === 3) {
    bodyHtml = `
      <div>
        <h3 style="font-size:16px;margin-bottom:4px">Ingestão de Vídeos & Monitoramento de Lives Ao Vivo</h3>
        <p class="muted" style="font-size:13px">Configure a velocidade de download do <code>yt-dlp</code> e a duração dos blocos para quando você colocar uma <b>live que ainda está ao vivo</b>.</p>
      </div>
      <div class="range-row">
        <label class="field">
          <span>Resolução Máxima de Download</span>
          <select class="input" id="wizMaxRes">
            ${[['720p', '720p HD'], ['1080p', '1080p Full HD (Recomendado)'], ['1440p', '1440p 2K']].map(([k, l]) => `<option value="${k}" ${(c.ingest?.max_resolution || '1080p') === k ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>Conexões Paralelas (Fragments yt-dlp)</span>
          <input class="input mono" type="number" min="1" max="16" id="wizFragments" value="${c.ingest?.concurrent_fragments || 8}" />
        </label>
      </div>
    `;
  } else {
    bodyHtml = `
      <div>
        <h3 style="font-size:16px;margin-bottom:4px">Perfil de Conteúdo & Curadoria Inteligente</h3>
        <p class="muted" style="font-size:13px">Escolha o estilo principal das suas lives para calibrar automaticamente durações (multi-janela), pesos de áudio/visão e o Diretor LLM.</p>
      </div>
      <label class="field">
        <span>Predefinição Inteligente (1-Clique)</span>
        <select class="input" id="wizContentMode">
          ${Object.entries(CONTENT_PRESETS).map(([k, p]) => `<option value="${k}" ${(c.curator.content_mode || 'gaming_action') === k ? 'selected' : ''}>${p.label} — ${p.desc}</option>`).join('')}
        </select>
      </label>
      <div class="range-row">
        <label class="field"><span>Nota Mínima Tier S</span><input class="input mono" type="number" id="wizTierS" value="${c.curator.tier_s_threshold ?? 76}" /></label>
        <label class="field"><span>Nota Mínima Tier A</span><input class="input mono" type="number" id="wizTierA" value="${c.curator.tier_a_threshold ?? 55}" /></label>
      </div>
      <div class="range-row">
        <label class="field"><span>Máx. Cortes por Live/Bloco</span><input class="input mono" type="number" id="wizMaxClips" value="${c.curator.max_clips ?? 10}" /></label>
        <label class="field"><span>Duração Mín / Máx (s)</span>
          <div style="display:flex;gap:6px">
            <input class="input mono" type="number" id="wizMinDur" value="${c.curator.min_clip_duration || 18}" />
            <input class="input mono" type="number" id="wizMaxDur" value="${c.curator.max_clip_duration || 42}" />
          </div>
        </label>
      </div>
    `;
  }

  root.innerHTML = `
    <div class="wiz-head">
      <div>
        <h2 id="wizTitle" style="font-size:18px;font-weight:800">Configuração Inicial · NiceClip v4.1</h2>
        <span class="muted" style="font-size:12.5px">Configure todo o ecossistema visualmente — sem editar arquivos .env</span>
      </div>
      <button class="btn btn-icon btn-ghost" id="wizCloseBtn" aria-label="Fechar">${icon('x', 18)}</button>
    </div>
    <div class="wiz-steps">
      ${steps.map((label, i) => `
        <button class="wiz-step ${i + 1 === s ? 'active' : i + 1 < s ? 'done' : ''}" data-wiz-goto="${i + 1}">
          <b>${i + 1 < s ? '✓' : i + 1}</b><span>${label.split('. ')[1]}</span>
        </button>`).join('')}
    </div>
    <div class="wiz-body">${bodyHtml}</div>
    <div class="wiz-foot">
      <button class="btn btn-ghost" id="wizSkipBtn">Concluir depois</button>
      <div style="display:flex;gap:8px">
        ${s > 1 ? `<button class="btn" id="wizPrevBtn">Voltar</button>` : ''}
        ${s < 4
          ? `<button class="btn btn-primary" id="wizNextBtn">Próxima etapa →</button>`
          : `<button class="btn btn-primary" id="wizFinishBtn">${icon('check', 15)}Salvar e Começar a Usar</button>`}
      </div>
    </div>
  `;

  const syncStepInputs = () => {
    if (s === 1) {
      c.whisper.default_model = $('#wizWhisperModel').value;
      c.whisper.device_preference = $('#wizWhisperDevice').value;
    } else if (s === 2) {
      let prov = $('#wizLlmProvider').value;
      const gKey = $('#wizGeminiKey').value.trim();
      const grKey = $('#wizGroqKey').value.trim();
      if (prov === 'ollama') {
        if (gKey) { prov = 'gemini'; $('#wizLlmProvider').value = 'gemini'; }
        else if (grKey) { prov = 'groq'; $('#wizLlmProvider').value = 'groq'; }
      }
      c.llm.provider = prov;
      c.llm.gemini_model = $('#wizGeminiModel')?.value || 'gemini-3.5-flash';
      c.llm.gemini_api_key = gKey || null;
      c.llm.groq_api_key = grKey || null;
    } else if (s === 3) {
      const mr = String($('#wizMaxRes').value || '1080p');
      c.ingest.max_resolution = mr.endsWith('p') ? mr : mr + 'p';
      c.ingest.live_chunk_duration_sec = parseInt($('#wizLiveChunk').value, 10) || 180;
      c.ingest.concurrent_fragments = parseInt($('#wizFragments').value, 10) || 8;
    } else if (s === 4) {
      c.curator.content_mode = $('#wizContentMode').value || 'gaming_action';
      c.curator.tier_s_threshold = parseFloat($('#wizTierS').value) || 76;
      c.curator.tier_a_threshold = parseFloat($('#wizTierA').value) || 55;
      c.curator.max_clips = parseInt($('#wizMaxClips').value, 10) || 10;
      c.curator.min_clip_duration = parseFloat($('#wizMinDur').value) || 18;
      c.curator.max_clip_duration = parseFloat($('#wizMaxDur').value) || 42;
    }
  };

  if ($('#wizContentMode')) {
    $('#wizContentMode').onchange = (e) => {
      const p = CONTENT_PRESETS[e.target.value];
      if (p) {
        $('#wizMinDur').value = p.minDur;
        $('#wizMaxDur').value = p.maxDur;
        $('#wizTierS').value = p.tierS;
        $('#wizTierA').value = p.tierA;
      }
    };
  }

  $('#wizCloseBtn').onclick = () => $('#onboardingModal').close();
  $('#wizSkipBtn').onclick = () => $('#onboardingModal').close();
  root.querySelectorAll('[data-wiz-goto]').forEach((b) => b.addEventListener('click', () => {
    syncStepInputs();
    state.wizStep = parseInt(b.dataset.wizGoto, 10);
    renderOnboardingStep();
  }));
  if ($('#wizPrevBtn')) $('#wizPrevBtn').onclick = () => { syncStepInputs(); state.wizStep--; renderOnboardingStep(); };
  if ($('#wizNextBtn')) $('#wizNextBtn').onclick = () => { syncStepInputs(); state.wizStep++; renderOnboardingStep(); };
  if ($('#wizPreloadBtn')) {
    $('#wizPreloadBtn').onclick = () => {
      syncStepInputs();
      triggerWhisperPreload(c.whisper.default_model, c.whisper.device_preference);
    };
  }
  if ($('#wizGeminiKey')) {
    $('#wizGeminiKey').addEventListener('input', (e) => {
      if (e.target.value.trim()) $('#wizLlmProvider').value = 'gemini';
    });
  }
  if ($('#wizGroqKey')) {
    $('#wizGroqKey').addEventListener('input', (e) => {
      if (e.target.value.trim()) $('#wizLlmProvider').value = 'groq';
    });
  }
  if ($('#wizTestLlmBtn')) {
    $('#wizTestLlmBtn').onclick = () => {
      syncStepInputs();
      const keyMap = { gemini: c.llm.gemini_api_key || '', groq: c.llm.groq_api_key || '', openai: c.llm.openai_api_key || '' };
      testLlmFromInputs({
        provider: c.llm.provider,
        model: c.llm.provider === 'gemini' ? (c.llm.gemini_model || 'gemini-2.0-flash') : undefined,
        api_key: keyMap[c.llm.provider] || '',
        gemini_api_key: keyMap.gemini,
        groq_api_key: keyMap.groq,
        openai_api_key: keyMap.openai,
        ollama_url: c.llm.ollama_url || 'http://localhost:11434',
        ollama_model: c.llm.ollama_model || 'qwen2.5:7b',
      }, '#wizTestLlmRes');
    };
  }
  if ($('#wizFinishBtn')) {
    $('#wizFinishBtn').onclick = async () => {
      syncStepInputs();
      c.onboarding_completed = true;
      c.ingest.fast_ai_mode = false;
      const mr = String(c.ingest.max_resolution || '1080p');
      c.ingest.max_resolution = mr.endsWith('p') ? mr : mr + 'p';
      try {
        await api('/api/config', { method: 'POST', body: JSON.stringify(c) });
        if ($('#urlLiveChunkSec')) $('#urlLiveChunkSec').value = String(c.ingest.live_chunk_duration_sec);
        if ($('#urlContentMode')) $('#urlContentMode').value = c.curator.content_mode || 'gaming_action';
        $('#onboardingModal').close();
        toast('ok', 'Setup concluído!', 'NiceClip v4.1 configurado e pronto para processar lives.');
        if (state.view === 'settings') renderSettings();
      } catch (err) {
        toast('err', 'Erro ao salvar setup', err.message);
      }
    };
  }
}

/* =====================================================================
   Sistema
   ===================================================================== */
const yes = (b, okTxt = 'OK', noTxt = 'Indisponível') => `<span style="color:${b ? 'var(--green)' : 'var(--red)'}">${b ? okTxt : noTxt}</span>`;
async function renderSystem(withCache = true) {
  const s = state.snapshot || {};
  $('#sysServices').innerHTML = [
    ['Gateway (Go)', yes(state.gatewayOk, 'Online', 'Offline')],
    ['PostgreSQL 16', yes(s.postgres, 'Conectado', 'Desconectado')],
    ['Redis 7', yes(s.redis, 'Conectado', 'Fallback local')],
    ['Stream de eventos', yes(state.wsOk, 'Conectado', 'Offline')],
    ['Clientes WebSocket', s.ws_clients ?? '—'],
    ['Requisições HTTP', s.requests ?? '—'],
    ['Jobs (total / falhas)', s.jobs ? `${s.jobs.total} / ${s.jobs.failed}` : '—'],
  ].map(([k, v]) => `<div class="kv-row"><span class="k">${k}</span><span class="v">${v}</span></div>`).join('');

  const q = s.queues || {};
  const max = Math.max(1, ...Object.values(q));
  $('#sysQueues').innerHTML = [['ingest', 'Ingest'], ['ai', 'IA'], ['curate', 'Curadoria'], ['render', 'Render']].map(([k, l]) => `
    <div class="bar-row"><span>${l}</span><div class="track"><div class="fill" style="width:${((q[k] || 0) / max) * 100}%"></div></div><b class="mono">${q[k] ?? 0}</b></div>`).join('');

  if (withCache) {
    try {
      const c = await api('/api/cache/stats');
      $('#sysCache').innerHTML = `
        <div class="kv-row"><span class="k">Vídeos em cache</span><span class="v">${c.total_cached_videos}</span></div>
        <div class="kv-row"><span class="k">Espaço ocupado</span><span class="v">${c.total_size_mb} MB</span></div>`;
    } catch { $('#sysCache').innerHTML = '<div class="muted">Indisponível</div>'; }
  }
}
$('#cacheClear').addEventListener('click', async () => {
  if (!confirm('Remover vídeos baixados, WAVs e transcrições em cache? As lives e cortes continuam no banco.')) return;
  try { const r = await api('/api/cache', { method: 'DELETE' }); toast('ok', 'Cache limpo', r.message); renderSystem(); }
  catch (e) { toast('err', 'Erro ao limpar cache', e.message); }
});
$('#diagRun').addEventListener('click', async (e) => {
  const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'Executando…';
  $('#sysDiag').innerHTML = '<progress aria-label="Executando diagnóstico"></progress>';
  try {
    const d = await api('/api/system/diagnostics');
    $('#sysDiag').innerHTML = [
      ['GPU', d.gpu_available ? `<span style="color:var(--green)">${esc(d.gpu_device_name || 'Disponível')}</span>` : '<span class="muted">Não detectada (CPU)</span>'],
      ['CUDA', esc(d.cuda_version || '—')],
      ['Dispositivo de computação', esc(d.compute_device)],
      ['FFmpeg', yes(d.ffmpeg_installed, 'Instalado', 'Ausente')],
      ['Encoder recomendado', `<span class="mono">${esc(d.recommended_encoder)}</span>`],
      ['Encoders disponíveis', `<span class="mono" style="font-size:12px">${esc((d.ffmpeg_encoders || []).join(', ') || '—')}</span>`],
      ['Faster-Whisper', yes(d.faster_whisper_available, 'Ativo no py-niceclip-ai', 'Indisponível')],
      ['Provedor LLM', esc(d.active_llm_provider)],
      ['LLM online', yes(d.llm_online, 'Sim', 'Não') + (d.llm_message ? ` <span class="muted" style="font-size:12px">· ${esc(d.llm_message)}</span>` : '')],
      ['Volume de mídia gravável', yes(d.media_dir_writable, 'Sim', 'Não')],
    ].map(([k, v]) => `<div class="kv-row"><span class="k">${k}</span><span class="v">${v}</span></div>`).join('');
  } catch (err) { $('#sysDiag').innerHTML = `<div style="color:var(--red)">${esc(err.message)}</div>`; }
  btn.disabled = false; btn.textContent = 'Executar diagnóstico';
});

/* =====================================================================
   Hardware & AI Settings Modal (Header Gear Button)
   ===================================================================== */
function initHardwareSettingsModal() {
  const openBtn = $('#openHwSettingsBtn');
  const modal = $('#settings-modal');
  const closeBtn = $('#hwModalCloseBtn');
  const cancelBtn = $('#hwModalCancelBtn');
  const saveBtn = $('#btn-save-settings');

  if (openBtn && modal) {
    openBtn.addEventListener('click', async () => {
      modal.showModal();
      try {
        const [cfg, diag] = await Promise.all([
          api('/api/config').catch(() => state.config),
          api('/api/system/diagnostics').catch(() => null),
        ]);
        if (cfg) {
          if ($('#whisper-model-select')) $('#whisper-model-select').value = cfg.whisper?.default_model || 'base';
          if ($('#whisper-device-select')) $('#whisper-device-select').value = cfg.whisper?.device_preference || 'auto';
          if ($('#encoder-select')) $('#encoder-select').value = cfg.studio?.preferred_encoder || 'auto';
        }
        if (diag && $('#diag-status')) {
          const gpuTxt = diag.gpu_available ? `Sim (${diag.gpu_device_name || 'NVIDIA GPU'}, CUDA ${diag.cuda_version || '12'})` : 'Não (CPU)';
          const encTxt = diag.recommended_encoder || 'libx264';
          $('#diag-status').innerHTML = `<b>GPU Detectada:</b> ${gpuTxt}<br><b>Encoder Recomendado:</b> ${encTxt}<br><b>Faster-Whisper:</b> ${diag.faster_whisper_available ? 'Ativo' : 'Fallback Heurístico'}`;
        }
      } catch (e) {
        console.warn('[settings-modal] load error:', e);
      }
    });
  }

  const closeModal = () => modal?.close();
  if (closeBtn) closeBtn.onclick = closeModal;
  if (cancelBtn) cancelBtn.onclick = closeModal;

  if (saveBtn) {
    saveBtn.onclick = async () => {
      const whisperModel = $('#whisper-model-select')?.value || 'base';
      const whisperDevice = $('#whisper-device-select')?.value || 'auto';
      const encoder = $('#encoder-select')?.value || 'auto';
      const patch = {
        whisper: { default_model: whisperModel, device_preference: whisperDevice },
        studio: { preferred_encoder: encoder },
      };
      try {
        saveBtn.disabled = true;
        saveBtn.textContent = 'Salvando…';
        const updated = await api('/api/config', { method: 'PATCH', body: JSON.stringify(patch) });
        if (updated) {
          state.config.whisper = { ...state.config.whisper, ...(updated.whisper || patch.whisper) };
          state.config.studio = { ...state.config.studio, ...(updated.studio || patch.studio) };
        }
        toast('ok', 'Configurações Salvas!', 'Hardware & IA atualizados com sucesso.');
        closeModal();
      } catch (err) {
        toast('err', 'Erro ao salvar configurações', err.message);
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Salvar Configurações';
      }
    };
  }
}

/* =====================================================================
   Boot
   ===================================================================== */
setInterval(() => { const c = $('#clock'); if (c) c.textContent = fmtClock(); }, 1000);
const cEl = $('#clock'); if (cEl) cEl.textContent = fmtClock();
setInterval(loadSnapshot, 3000);
setInterval(() => { if (activeJobs().length) renderJobs(); }, 1000);

(async function boot() {
  renderStudio(null);
  renderJobs();
  initHardwareSettingsModal();
  pushFeed({ kind: 'sys', msg: `Studio v4.2 iniciado · gateway ${API}` });
  await Promise.all([loadConfig(), loadSnapshot(), loadLives(), loadExports()]);
  connectWS();
  const initial = location.hash.slice(1);
  if (VIEW_META[initial] && initial !== 'overview') navigate(initial);
  if (!state.config.onboarding_completed) {
    openOnboarding(1);
  }
})();

