/* =====================================================================
   NiceClip Studio v4 — app.js (vanilla, sem build)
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
};
const icon = (n, size = 16, sw = 2) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* =====================================================================
   Estado global
   ===================================================================== */
const state = {
  view: 'overview',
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
};

const NODES = [
  { id: 'gateway', name: 'Gateway', tech: 'Go · REST · WS · HTTP 206', queue: null, color: '#a78bfa', icon: 'bolt' },
  { id: 'ingest', name: 'Ingest', tech: 'Go · yt-dlp · RMS', queue: 'ingest', color: '#22d3ee', icon: 'down' },
  { id: 'ai', name: 'IA Neural', tech: 'Python · Whisper · OpenCV', queue: 'ai', color: '#f472b6', icon: 'brain' },
  { id: 'curator', name: 'Curadoria', tech: 'Go · ViralScorer · LLM', queue: 'curate', color: '#fcd34d', icon: 'star' },
  { id: 'render', name: 'Render', tech: 'Go · FFmpeg · ASS', queue: 'render', color: '#34d399', icon: 'film' },
];
const STEP_LABELS = ['Fila', 'Download', 'IA', 'Curadoria', 'Pronto'];
const STATUS_STAGE = { QUEUED: 0, DOWNLOADING: 1, TRANSCRIBING: 2, ANALYZING: 2, SCORING: 3, COMPLETED: 4 };

function stageIndex(job) {
  if (job.status in STATUS_STAGE) return STATUS_STAGE[job.status];
  const p = job.progress || 0;
  if (p < 3) return 0; if (p < 28) return 1; if (p < 72) return 2; if (p < 100) return 3; return 4;
}
const isRenderEvent = (ev) => /render/i.test(ev.stage || '') || state.clipIndex.has(ev.job_id) || String(ev.job_id).startsWith('render_');

/* =====================================================================
   Navegação (View Transitions + foco)
   ===================================================================== */
const VIEW_META = {
  overview: ['Painel ao vivo', 'Acompanhe cada etapa do pipeline em tempo real'],
  library: ['Biblioteca', 'Todas as lives processadas e seus cortes'],
  studio: ['Estúdio 9:16', 'Revise, ajuste e exporte o corte vertical'],
  exports: ['Exportações', 'Vídeos MP4 9:16 prontos para publicar'],
  system: ['Sistema', 'Saúde dos microsserviços, filas e hardware'],
};

function navigate(view, after) {
  if (!VIEW_META[view]) return;
  const apply = () => {
    state.view = view;
    $$('.nav-btn').forEach((b) => {
      if (b.dataset.view === view) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    $$('.view').forEach((v) => (v.hidden = v.id !== 'view-' + view));
    $('#viewTitle').textContent = VIEW_META[view][0];
    $('#viewSub').textContent = VIEW_META[view][1];
    if (view !== 'studio') pauseStudio();
    if (view === 'exports') loadExports();
    if (view === 'system') renderSystem();
    if (view === 'library') renderLibrary();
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
   Carregamento de dados
   ===================================================================== */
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
    // Mescla jobs ativos do servidor (ignora entradas de render que sobrescrevem o job)
    const seen = new Set();
    for (const j of snap.jobs?.active || []) {
      if (/render/i.test(j.stage || '')) continue;
      seen.add(j.job_id);
      const prev = state.jobs.get(j.job_id);
      const title = j.video_title && j.video_title !== 'Processamento de Vídeo' ? j.video_title : prev?.video_title;
      state.jobs.set(j.job_id, { ...prev, ...j, video_title: title, startedAt: prev?.startedAt || (j.updated_at ? j.updated_at * 1000 : Date.now()), ts: Date.now() });
    }
    // Jobs que sumiram do servidor e não estão concluídos recentemente → remove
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
  if (isRenderEvent(ev)) {
    // Eventos de render chegam tanto com clipId quanto com jobId; usamos o do clipe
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
  const job = { ...prev, ...ev, startedAt: prev?.startedAt || Date.now(), ts: Date.now() };
  state.jobs.set(ev.job_id, job);
  const stageKey = ev.status;
  const dup = prev && prev.stage === ev.stage && prev.message === ev.message;
  if (!dup) pushFeed({ kind: stageKey, id: ev.job_id, msg: ev.message, stage: ev.stage, pct: ev.progress });

  if (ev.status === 'COMPLETED' && !prev?.finishedAt) {
    job.finishedAt = Date.now();
    toast('ok', 'Cortes prontos!', job.video_title || ev.message);
    setTimeout(loadLives, 800);
    setTimeout(() => { state.jobs.delete(ev.job_id); renderJobs(); renderPipeline(); }, 20000);
  }
  if (ev.status === 'FAILED' && !prev?.finishedAt) {
    job.finishedAt = Date.now();
    toast('err', 'Job falhou', ev.message, 9000);
    setTimeout(() => { state.jobs.delete(ev.job_id); renderJobs(); renderPipeline(); }, 60000);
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
   Painel: status, stats, pipeline, jobs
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
  $('#pillActiveDot').className = 'dot ' + (total ? 'busy' : state.gatewayOk ? 'ok' : 'err');
  $('#pillActiveText').textContent = total ? `${total} tarefa(s) em execução` : state.gatewayOk ? 'Pipeline ocioso' : 'Gateway offline';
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
    $('#jobs').innerHTML = `<div class="empty"><div class="ico">${icon('bolt', 24)}</div><b>Nenhum job rodando</b><span>Envie uma URL ou um arquivo acima para iniciar o pipeline.</span></div>`;
    return;
  }
  $('#jobs').innerHTML = jobs.map((j) => {
    const idx = stageIndex(j);
    const failed = j.status === 'FAILED';
    const done = j.status === 'COMPLETED';
    const pct = Math.round(done ? 100 : j.progress || 0);
    const elapsed = fmtDur(((j.finishedAt || Date.now()) - (j.startedAt || Date.now())) / 1000);
    return `
      <div class="job ${done ? 'done' : ''} ${failed ? 'fail' : ''}">
        <div class="job-head">
          <i class="dot ${failed ? 'err' : done ? 'ok' : 'busy'}"></i>
          <div style="min-width:0">
            <div class="job-title">${esc(j.video_title && j.video_title !== 'Processamento de Vídeo' ? j.video_title : 'Novo vídeo')}</div>
            <div class="job-id">${esc(j.job_id)} · ${elapsed}</div>
          </div>
          <div class="job-pct">${pct}%</div>
        </div>
        <progress max="100" value="${pct}" class="${failed ? 'err' : done ? 'ok' : ''}" aria-label="Progresso do job"></progress>
        <div class="steps">${STEP_LABELS.map((l, i) => `<div class="step ${i < idx || done ? 'done' : i === idx && !failed ? 'now' : ''}"><i></i>${l}</div>`).join('')}</div>
        <div class="job-msg"><span class="stage">${esc(j.stage || j.status)}</span><span>${esc(j.message || '')}</span></div>
      </div>`;
  }).join('');
}

/* =====================================================================
   Envio de jobs: URL e upload com progresso
   ===================================================================== */
async function startJob(body, label) {
  try {
    const job = await api('/api/jobs/process', { method: 'POST', body: JSON.stringify(body) });
    state.jobs.set(job.job_id, { ...job, video_title: label, startedAt: Date.now(), ts: Date.now() });
    pushFeed({ kind: 'QUEUED', id: job.job_id, stage: 'Na fila', msg: `Job criado para ${label}` });
    toast('info', 'Job enviado ao pipeline', label);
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
  startJob({ video_url: url }, url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60));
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
      startJob({ file_path: res.filename }, res.filename);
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
    root.innerHTML = `<div class="card empty"><div class="ico">${icon('film', 24)}</div><b>Nenhuma live ainda</b><span>Processe seu primeiro vídeo pelo Painel ao vivo.</span><button class="btn btn-primary" onclick="navigate('overview')">Ir para o painel</button></div>`;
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
    const initials = (live.video_title || 'L').trim().slice(0, 2).toUpperCase();
    return `
      <article class="card live">
        <header class="live-head">
          <div class="live-thumb">${esc(initials)}</div>
          <div style="min-width:0">
            <div class="live-title">${esc(live.video_title || live.job_id)}</div>
            <div class="live-meta">
              <span>${all.length} cortes</span>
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
        </header>
        <div class="clips">
          ${clips.map((c) => {
            const score = Math.round(c.viralScore || 0);
            const r = state.renders.get(c.clipId);
            return `
            <button class="clip" data-clip="${esc(c.clipId)}">
              <div class="clip-top">
                <span class="tier tier-${esc(c.tier || 'B')}">${esc(c.tier || 'B')}</span>
                ${r && (r.pct ?? 0) < 100 && r.status !== 'FAILED' ? `<span class="pill" style="padding:3px 8px;font-size:11px"><i class="dot busy"></i>${Math.round(r.pct || 0)}%</span>` : ''}
                <div class="ring" style="--p:${Math.min(100, score)};--c:${tierColor(c.tier)}" data-v="${score}" aria-label="Score ${score}"></div>
              </div>
              <div class="clip-title">${esc(c.metadata?.title || 'Corte sem título')}</div>
              ${quote(c) ? `<div class="clip-quote">“${esc(quote(c))}…”</div>` : ''}
              <div class="clip-foot">
                <span>${icon('clock', 12)}${fmtTime(c.startSec)} → ${fmtTime(c.endSec)}</span>
                <span>${Math.round(c.durationSec || c.endSec - c.startSec)}s</span>
              </div>
            </button>`;
          }).join('')}
        </div>
      </article>`;
  }).join('');
  root.innerHTML = html || `<div class="card empty"><b>Nenhum corte encontrado</b><span>Tente outro filtro ou termo de busca.</span></div>`;
}
$('#lives').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-clip]');
  if (btn) openStudio(btn.dataset.clip);
});

/* =====================================================================
   Estúdio 9:16
   ===================================================================== */
const studio = { clipId: null, video: null, raf: 0, loop: true, fit: 'cover', start: 0, end: 0, words: [] };

function pauseStudio() { studio.video?.pause(); cancelAnimationFrame(studio.raf); }

function openStudio(clipId) {
  const entry = state.clipIndex.get(clipId);
  if (!entry) return;
  navigate('studio', () => renderStudio(entry));
}

function renderStudio(entry) {
  const root = $('#studioRoot');
  if (!entry) {
    root.innerHTML = `<div class="card empty"><div class="ico">${icon('film', 24)}</div><b>Nenhum corte aberto</b><span>Escolha um corte na Biblioteca para revisar e exportar.</span><button class="btn btn-primary" onclick="navigate('library')">Abrir biblioteca</button></div>`;
    return;
  }
  const { clip, live } = entry;
  pauseStudio();
  studio.clipId = clip.clipId;
  studio.start = clip.startSec;
  studio.end = clip.endSec;
  studio.words = clip.captions || [];
  const score = Math.round(clip.viralScore || 0);
  const siblings = [...(live.clips || [])].sort((a, b) => b.viralScore - a.viralScore);

  root.innerHTML = `
  <div class="toolbar">
    <button class="btn btn-sm btn-ghost" onclick="navigate('library')">${icon('back', 15)}Biblioteca</button>
    <span class="muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(live.video_title)} · <span class="mono dim">${esc(clip.clipId)}</span></span>
  </div>
  <div class="studio">
    <div class="studio-col">
      <div class="card">
        <div class="card-head">
          <span class="tier tier-${esc(clip.tier)}">${esc(clip.tier)}</span>
          <h2>Detalhes do corte</h2>
          <div class="right"><div class="ring" style="--p:${Math.min(100, score)};--c:${tierColor(clip.tier)}" data-v="${score}"></div></div>
        </div>
        <div style="display:grid;gap:14px">
          <label class="field"><span>Título</span><input class="input" id="stTitle" value="${esc(clip.metadata?.title || '')}" /></label>
          <label class="field"><span>Descrição</span><textarea class="input" id="stDesc" rows="3">${esc(clip.metadata?.description || '')}</textarea></label>
          <div class="field"><span>Hashtags</span><div class="tags">${(clip.metadata?.hashtags || []).map((h) => `<span class="tag">${esc(h)}</span>`).join('') || '<span class="dim">—</span>'}</div></div>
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
          <button class="btn btn-primary" id="stSave">${icon('save', 15)}Salvar alterações</button>
          ${clip.metadata?.reasoning ? `<div class="muted" style="font-size:12.5px"><b style="color:var(--text-1)">Por que viraliza:</b> ${esc(clip.metadata.reasoning)}</div>` : ''}
        </div>
      </div>
      <div class="card">
        <div class="card-head"><h2>Transcrição</h2><span class="sub">${studio.words.length} palavras · clique para pular</span></div>
        <div class="words" id="stWords">${studio.words.map((w, i) => `<button class="word" data-w="${i}">${esc(w.text)}</button>`).join('') || '<span class="dim">Sem legendas para este corte.</span>'}</div>
      </div>
    </div>

    <div class="stage-wrap">
      <div class="phone">
        <div class="phone-screen">
          <span class="tier tier-${esc(clip.tier)} phone-badge">${esc(clip.tier)}</span>
          <video id="stVideo" playsinline preload="auto" src="${esc(clip.rawVideoUrl)}"></video>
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
      <div class="card">
        <div class="card-head"><h2>Exportar 9:16</h2><span class="sub">go-niceclip-render</span></div>
        <label class="switch">Fundo desfocado (blur) <input type="checkbox" id="optBlur" checked /></label>
        <label class="switch">Normalizar áudio (−14 LUFS) <input type="checkbox" id="optNorm" checked /></label>
        <label class="switch">Queimar legendas karaokê <input type="checkbox" id="optCaps" checked /></label>
        <button class="btn btn-primary" id="stExport" style="width:100%;margin-top:10px">${icon('film', 16)}Renderizar MP4 1080×1920</button>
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

  // ---- Vídeo ----
  const v = $('#stVideo');
  studio.video = v;
  v.className = studio.fit === 'contain' ? 'contain' : '';
  v.addEventListener('loadedmetadata', () => {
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
    v.currentTime = studio.start;
  });
  v.addEventListener('loadeddata', () => { $('#stLoading').hidden = true; });
  v.addEventListener('canplay', () => { $('#stLoading').hidden = true; });
  v.addEventListener('waiting', () => { $('#stLoading').hidden = false; $('#stLoading').textContent = 'Buscando trecho…'; });
  v.addEventListener('playing', () => { $('#stLoading').hidden = true; });
  v.addEventListener('error', () => { $('#stLoading').hidden = false; $('#stLoading').textContent = 'Não foi possível carregar o vídeo fonte.'; });
  v.addEventListener('play', () => { $('#stLoading').hidden = true; $('#stPlay').innerHTML = icon('pause', 16); tick(); });
  v.addEventListener('pause', () => { $('#stPlay').innerHTML = icon('play', 16); cancelAnimationFrame(studio.raf); drawFrame(); });
  v.addEventListener('seeked', () => { $('#stLoading').hidden = true; drawFrame(); });
  v.addEventListener('timeupdate', drawFrame);

  const togglePlay = () => {
    if (v.paused) {
      if (v.currentTime < studio.start || v.currentTime >= studio.end - 0.05) {
        v.currentTime = studio.start;
      }
      v.play().catch((err) => {
        toast('err', 'Erro ao reproduzir vídeo', err?.message || 'Formato não suportado pelo navegador');
      });
    } else {
      v.pause();
    }
  };
  $('#stPlay').onclick = togglePlay;
  v.addEventListener('click', togglePlay);
  $('#stLoop').onclick = (e) => { studio.loop = !studio.loop; e.currentTarget.setAttribute('aria-pressed', studio.loop); e.currentTarget.style.color = studio.loop ? 'var(--violet-2)' : ''; };
  $('#stLoop').style.color = 'var(--violet-2)';
  $('#stFit').onclick = () => { studio.fit = studio.fit === 'cover' ? 'contain' : 'cover'; v.className = studio.fit === 'contain' ? 'contain' : ''; };

  const track = $('#stTrack');
  const seekFromX = (x) => { const r = track.getBoundingClientRect(); const p = Math.min(1, Math.max(0, (x - r.left) / r.width)); v.currentTime = studio.start + p * (studio.end - studio.start); };
  track.addEventListener('pointerdown', (e) => {
    seekFromX(e.clientX);
    track.setPointerCapture(e.pointerId);
    const move = (ev) => seekFromX(ev.clientX);
    track.addEventListener('pointermove', move);
    track.addEventListener('pointerup', () => track.removeEventListener('pointermove', move), { once: true });
  });
  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') v.currentTime = Math.min(studio.end, v.currentTime + 1);
    if (e.key === 'ArrowLeft') v.currentTime = Math.max(studio.start, v.currentTime - 1);
    if (e.key === ' ') { e.preventDefault(); $('#stPlay').click(); }
  });

  $('#stWords').addEventListener('click', (e) => {
    const b = e.target.closest('[data-w]'); if (!b) return;
    const w = studio.words[+b.dataset.w]; v.currentTime = studio.start + w.start;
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
    v.currentTime = k === 'start' ? studio.start : Math.max(studio.start, studio.end - 2);
  }));

  $('#stSave').onclick = saveClip;
  $('#stExport').onclick = exportClip;
  root.querySelectorAll('.mini-clip').forEach((b) => b.addEventListener('click', () => renderStudio(state.clipIndex.get(b.dataset.clip))));

  buildTimeline();
  loadEnergy(live.job_id);
  updateStudioRender(clip.clipId);
  drawFrame();
}

function buildTimeline() {
  const dur = Math.max(0.1, studio.end - studio.start);
  const marks = 6;
  $('#stRuler').innerHTML = Array.from({ length: marks + 1 }, (_, i) => `<span>${fmtTime((dur / marks) * i)}</span>`).join('');
  // As legendas são relativas ao início ORIGINAL do corte
  const clip = state.clipIndex.get(studio.clipId)?.clip;
  const offset = (clip?.startSec ?? studio.start) - studio.start;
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
    if (v.currentTime >= studio.end) {
      if (studio.loop) v.currentTime = studio.start; else v.pause();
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

  // Karaokê: legendas relativas ao início original do corte
  const clip = state.clipIndex.get(studio.clipId)?.clip;
  const t = v.currentTime - (clip?.startSec ?? studio.start);
  const words = studio.words;
  let idx = words.findIndex((w) => t >= w.start && t < w.end);
  if (idx === -1) { const next = words.findIndex((w) => w.start > t); idx = next > 0 && t - words[next - 1].end < 0.6 ? next - 1 : -1; }
  const caps = $('#optCaps')?.checked !== false;
  if (idx !== lastActiveWord) {
    lastActiveWord = idx;
    const k = $('#stKaraoke');
    if (idx < 0 || !caps) k.innerHTML = '';
    else {
      const blockStart = Math.floor(idx / 3) * 3;
      k.innerHTML = words.slice(blockStart, blockStart + 3).map((w, i) => `<span class="${blockStart + i === idx ? 'on' : ''}">${esc(w.text)}</span>`).join('');
    }
    $$('#stWords .word.on').forEach((b) => b.classList.remove('on'));
    $$('#stTlWords .tl-word.on').forEach((b) => b.classList.remove('on'));
    if (idx >= 0) {
      const wb = $(`#stWords [data-w="${idx}"]`);
      wb?.classList.add('on');
      if (wb && !v.paused) wb.scrollIntoView({ block: 'nearest' });
      $(`#stTlWords [data-tw="${idx}"]`)?.classList.add('on');
    }
  }
}

async function saveClip() {
  const id = studio.clipId; if (!id) return;
  const body = { title: $('#stTitle').value, description: $('#stDesc').value, startSec: studio.start, endSec: studio.end };
  try {
    await api('/api/clips/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(body) });
    toast('ok', 'Corte salvo', 'Alterações gravadas no PostgreSQL');
    await loadLives();
    const entry = state.clipIndex.get(id); if (entry) renderStudio(entry);
  } catch (e) { toast('err', 'Erro ao salvar', e.message); }
}

async function exportClip() {
  const id = studio.clipId; if (!id) return;
  const body = { startSec: studio.start, endSec: studio.end, useBlurBg: $('#optBlur').checked, audioNormalize: $('#optNorm').checked };
  if (!$('#optCaps').checked) body.captions = [{ text: ' ', start: 0, end: 0.01 }];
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
  return `<div class="result"><div class="muted" style="font-size:12px">${label} · ${x.fileSizeMb} MB</div>
    <video controls preload="metadata" src="${esc(API + x.downloadUrl)}"></video>
    <a class="btn btn-sm" href="${esc(API + x.downloadUrl)}" download>${icon('down', 14)}Baixar MP4</a></div>`;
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
      ['Faster-Whisper', yes(d.faster_whisper_available, 'Disponível', 'Indisponível no gateway')],
      ['Provedor LLM', esc(d.active_llm_provider)],
      ['LLM online', yes(d.llm_online, 'Sim', 'Não') + (d.llm_message ? ` <span class="muted" style="font-size:12px">· ${esc(d.llm_message)}</span>` : '')],
      ['Volume de mídia gravável', yes(d.media_dir_writable, 'Sim', 'Não')],
    ].map(([k, v]) => `<div class="kv-row"><span class="k">${k}</span><span class="v">${v}</span></div>`).join('');
  } catch (err) { $('#sysDiag').innerHTML = `<div style="color:var(--red)">${esc(err.message)}</div>`; }
  btn.disabled = false; btn.textContent = 'Executar diagnóstico';
});

/* =====================================================================
   Boot
   ===================================================================== */
setInterval(() => { $('#clock').textContent = fmtClock(); }, 1000);
$('#clock').textContent = fmtClock();
setInterval(loadSnapshot, 3000);
setInterval(() => { if (activeJobs().length) renderJobs(); }, 1000);

(async function boot() {
  renderStudio(null);
  renderJobs();
  pushFeed({ kind: 'sys', msg: `Studio iniciado · gateway ${API}` });
  await Promise.all([loadSnapshot(), loadLives(), loadExports()]);
  connectWS();
  const initial = location.hash.slice(1);
  if (VIEW_META[initial] && initial !== 'overview') navigate(initial);
})();
