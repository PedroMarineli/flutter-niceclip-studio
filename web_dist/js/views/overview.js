/**
 * NiceClip Studio v4.2 - Overview View Module (Blueprint)
 * File: js/views/overview.js
 * 
 * Features:
 * - VOD URL Ingestion Form & AI Profile Preset Selector
 * - Drag & Drop Video File Upload with XHR Progress (MB, Speed, ETA)
 * - 5-Stage Microservices Pipeline Visual Cards & Flow Connectors
 * - Real-Time Active Jobs Queue Table with Cancel & Live Stop Actions
 * - Live WebSocket Event Feed with Category Badges, Pause & Clear
 * - Reactive KPI Telemetry Cards & Service Health Indicators
 */

import { API, NODES, STEP_LABELS, CONTENT_PRESETS } from '../config.js';
import { $, $$, esc, icon, fmtDur, stageIndex } from '../utils.js';
import { getState, setState, subscribe } from '../state.js';
import { api, uploadVideo } from '../api.js';
import { toast } from '../ui/toast.js';
import { navigate } from '../router.js';
import { pushFeedItem } from '../ws.js';

/**
 * Updates telemetry status dots in sidebar and header.
 */
export function renderServiceDots() {
  const state = getState();
  const s = state.snapshot;
  const up = state.gatewayOk;
  const workers = s?.workers || {};

  // [dotId, ok(true/false/null=desconhecido), textoOk, textoFalha, classeFalha]
  const rows = [
    ['svcGateway', up, 'Online', 'Offline', 'err'],
    ['svcIngest', up ? !!workers.ingest : null, 'Online', 'Parado', 'err'],
    ['svcAi', up ? !!workers.ai : null, 'Online', 'Parado', 'err'],
    ['svcCurator', up ? !!workers.curator : null, 'Online', 'Parado', 'err'],
    ['svcRender', up ? !!workers.render : null, 'Online', 'Parado', 'err'],
    ['svcPg', up ? !!s?.postgres : null, 'Online', 'Offline', 'err'],
    ['svcRedis', up ? !!s?.redis : null, 'Online', 'Modo local', 'warn'],
    ['svcWs', state.wsOk, 'Conectado', 'Offline', 'err'],
  ];

  rows.forEach(([id, ok, okTxt, failTxt, failCls]) => {
    const dot = $('#' + id);
    if (dot) dot.className = 'dot ' + (ok == null ? '' : ok ? 'ok' : failCls);
    const val = $('#' + id + 'Val');
    if (val) val.textContent = ok == null ? '—' : ok ? okTxt : failTxt;
  });
}

/**
 * Returns array of active uncompleted jobs.
 * @returns {Array<object>}
 */
export function activeJobs() {
  return [...getState().jobs.values()].filter((j) => !j.finishedAt);
}

/**
 * Returns array of active uncompleted renders.
 * @returns {Array<[string, object]>}
 */
export function activeRenders() {
  return [...getState().renders.entries()].filter(
    ([, r]) => r.status !== 'FAILED' && (r.pct ?? 0) < 100 && Date.now() - r.ts < 120000
  );
}

/**
 * Renders top KPI telemetry stat cards.
 */
export function renderStats() {
  const state = getState();
  const clips = [...state.clipIndex.values()].map((x) => x.clip);
  const tierS = clips.filter((c) => c.tier === 'S').length;
  const totalDur = clips.reduce((a, c) => a + (c.durationSec || 0), 0);
  const act = activeJobs().length;
  const rend = activeRenders().length;
  const up = state.snapshot?.uptime_sec;

  const items = [
    ['Vídeos', state.lives.length, 'analisados', 'layers', 'rgb(139 92 246 / .18)'],
    ['Cortes', clips.length, fmtDur(totalDur) + ' de conteúdo', 'film', 'rgb(34 211 238 / .16)'],
    ['Virais', tierS, clips.length ? Math.round((tierS / clips.length) * 100) + '% dos cortes' : '—', 'star', 'rgb(252 211 77 / .18)'],
    ['Prontos', state.exports.length, 'vídeos para publicar', 'down', 'rgb(52 211 153 / .16)'],
    ['Em andamento', act + rend, `${act} analisando · ${rend} editando`, 'bolt', 'rgb(244 114 182 / .16)'],
    ['Status', state.gatewayOk ? 'Online' : 'Offline', state.gatewayOk ? 'tudo funcionando' : 'sem conexão', 'clock', 'rgb(99 102 241 / .18)'],
  ];

  const statsEl = $('#stats');
  if (statsEl) {
    statsEl.innerHTML = items.map(([k, v, s, ic, glow]) => `
      <div class="card stat" style="--glow:${glow}">
        <div class="k">${icon(ic, 14)}${k}</div>
        <div class="v">${esc(v)}</div>
        <div class="s">${esc(s)}</div>
      </div>`).join('');
  }

  // Update navigation count pill
  const navA = $('#navActive');
  if (navA) {
    navA.hidden = act === 0;
    navA.textContent = act;
  }

  // Update header pipeline indicator pill
  const totalActive = act + rend;
  const pillActiveDot = $('#pillActiveDot');
  if (pillActiveDot) {
    pillActiveDot.className = 'dot ' + (totalActive ? 'busy' : state.gatewayOk ? 'ok' : 'err');
  }
  const pillActiveText = $('#pillActiveText');
  if (pillActiveText) {
    pillActiveText.textContent = totalActive
      ? `${totalActive} tarefa(s) em execução`
      : state.gatewayOk
      ? 'Pipeline ocioso'
      : 'Gateway offline';
  }
}

/**
 * Renders 5-stage microservices pipeline visual cards and connectors.
 */
export function renderPipeline() {
  const state = getState();
  const jobs = activeJobs();
  const renders = activeRenders();
  const q = state.snapshot?.queues || {};

  const perNode = NODES.map((n, i) => {
    const active = n.id === 'render' ? renders.length : jobs.filter((j) => stageIndex(j) === i).length;
    const queued = n.queue ? q[n.queue] || 0 : 0;
    return { ...n, active, queued, busy: active > 0 || queued > 0 };
  });

  const pipelineEl = $('#pipeline');
  if (pipelineEl) {
    pipelineEl.innerHTML = perNode.map((n, i) => `
      <div class="node-wrap">
        <div class="node ${n.busy ? 'busy' : ''}" style="--node-c:${n.color}">
          <div class="node-top">
            <div class="node-ico">${icon(n.icon, 18, 2.2)}</div>
            <div style="min-width:0">
              <div class="node-name">${n.name}</div>
              <div class="node-tech">${n.tech}</div>
            </div>
          </div>
          <div class="node-state">
            <i class="dot ${n.busy ? 'busy' : state.gatewayOk ? 'ok' : ''}"></i>
            <span>${n.active ? `Processando ${n.active}` : n.queued ? `${n.queued} na fila` : 'Aguardando'}</span>
          </div>
          <div class="node-stats">
            <span>Fila: <b>${n.queue ? n.queued : '—'}</b></span>
            <span>Processando: <b>${n.active}</b></span>
          </div>
        </div>
        ${i < perNode.length - 1 ? `<div class="connector ${(n.busy || perNode[i + 1].busy) && (jobs.length || renders.length) ? 'flow' : ''}"></div>` : ''}
      </div>`).join('');
  }

  const isBusy = jobs.length + renders.length > 0;
  const flowDot = $('#flowDot');
  if (flowDot) {
    flowDot.className = 'dot ' + (isBusy ? 'busy' : 'ok');
  }
  const flowText = $('#flowText');
  if (flowText) {
    flowText.textContent = isBusy ? 'Processando cortes' : 'Aguardando novos vídeos';
  }
}

/**
 * Renders active jobs list with progress bars, live indicators, and cancel actions.
 */
export function renderJobs() {
  const state = getState();
  const jobs = [...state.jobs.values()].sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
  const act = jobs.filter((j) => !j.finishedAt).length;

  const jobsSub = $('#jobsSub');
  if (jobsSub) {
    jobsSub.textContent = act
      ? `${act} em execução`
      : jobs.length
      ? 'concluídos recentemente'
      : 'nenhum vídeo ativo';
  }

  const jobsEl = $('#jobs');
  if (!jobsEl) return;

  if (!jobs.length) {
    jobsEl.innerHTML = `
      <div class="empty">
        <div class="ico">${icon('bolt', 24)}</div>
        <b>Nenhum vídeo em processamento</b>
        <span>Cole o link de um vídeo ou solte um arquivo acima para começar.</span>
      </div>`;
    return;
  }

  jobsEl.innerHTML = jobs.map((j) => {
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
              ${isLive ? `<button class="btn btn-sm" data-job-action="stop_live" data-job-id="${esc(j.job_id)}" title="Finalizar gravação e concatenar blocos em MP4">${icon('stop', 13)}Parar e Unificar</button>` : ''}
              <button class="btn btn-sm btn-danger" data-job-action="cancel" data-job-id="${esc(j.job_id)}" title="Cancelar este job imediatamente">${icon('x', 13)}Cancelar</button>
            </div>
          ` : ''}
          <div class="job-pct">${pct}%</div>
        </div>
        <progress max="100" value="${pct}" class="${failed ? 'err' : done ? 'ok' : ''}" aria-label="Progresso do job"></progress>
        <div class="steps">
          ${STEP_LABELS.map((l, i) => `
            <div class="step ${i < idx || done ? 'done' : i === idx && !failed ? 'now' : ''}">
              <i></i><span>${l}</span>
            </div>`).join('')}
        </div>
        <div class="job-msg">
          <span class="stage">${esc(j.stage || j.status)}</span>
          <span>${esc(j.message || '')}</span>
        </div>
      </div>`;
  }).join('');
}

/**
 * Submits an ingestion job to the gateway.
 * @param {object} body - Payload with video_url or file_path and presets.
 * @param {string} label - Human-readable label for notifications.
 */
export async function startJob(body, label) {
  try {
    const job = await api('/api/jobs/process', { method: 'POST', body });
    const jobs = new Map(getState().jobs);
    jobs.set(job.job_id, {
      ...job,
      isLive: Boolean(body.is_live_stream),
      video_title: label,
      startedAt: Date.now(),
      ts: Date.now(),
    });
    setState({ jobs });
    pushFeedItem({
      kind: 'QUEUED',
      id: job.job_id,
      stage: body.is_live_stream ? 'Live Ao Vivo' : 'Na fila',
      msg: `Job criado para ${label}`,
    });
    toast.info(body.is_live_stream ? 'Monitoramento de Live iniciado' : 'Job enviado ao pipeline', label);
    renderJobs();
    renderPipeline();
    renderStats();
    navigate('overview');
  } catch (e) {
    toast.err('Não foi possível iniciar o job', e.message, 8000);
  }
}

/**
 * Uploads a local video file with real-time XHR progress tracking.
 * @param {File} file
 */
export function uploadFile(file) {
  if (!file.type.startsWith('video/') && !/\.(mp4|mov|mkv|webm|m4v)$/i.test(file.name)) {
    toast.err('Arquivo não suportado', 'Envie um vídeo MP4, MOV, MKV ou WEBM.');
    return;
  }

  const dropIdle = $('#dropIdle');
  const dropBusy = $('#dropBusy');
  if (dropIdle) dropIdle.hidden = true;
  if (dropBusy) dropBusy.hidden = false;

  const upName = $('#upName');
  if (upName) upName.textContent = file.name;
  const prog = $('#upProg');
  if (prog) prog.value = 0;

  pushFeedItem({ kind: 'upload', msg: `Enviando ${file.name} (${(file.size / 1048576).toFixed(1)} MB)` });

  const reset = () => {
    if (dropIdle) dropIdle.hidden = false;
    if (dropBusy) dropBusy.hidden = true;
  };

  uploadVideo(file, ({ percent, loaded, total, speedMBs, etaSec }) => {
    if (prog) {
      if (percent != null) prog.value = percent;
      else prog.removeAttribute('value');
    }
    const upPct = $('#upPct');
    if (upPct && percent != null) upPct.textContent = Math.round(percent) + '%';
    const upInfo = $('#upInfo');
    if (upInfo && total) {
      upInfo.textContent = `${(loaded / 1048576).toFixed(0)} / ${(total / 1048576).toFixed(0)} MB · ${speedMBs.toFixed(1)} MB/s · ~${fmtDur(etaSec)} restantes`;
    }
  }).then((res) => {
    reset();
    if (res?.filename) {
      pushFeedItem({ kind: 'upload', msg: `Upload concluído: ${res.filename}` });
      const state = getState();
      const mode = $('#urlContentMode')?.value || state.config?.curator?.content_mode || 'gaming_action';
      const preset = CONTENT_PRESETS[mode] || CONTENT_PRESETS.gaming_action;
      startJob({
        file_path: res.filename,
        mode,
        min_clip_duration: preset.minDur,
        max_clip_duration: preset.maxDur,
      }, res.filename);
    }
  }).catch((err) => {
    reset();
    toast.err('Falha no upload', err.message || 'Erro durante envio');
  });
}

/**
 * Full render function for Overview.
 */
export function renderOverview() {
  renderServiceDots();
  renderStats();
  renderPipeline();
  renderJobs();
}

/**
 * Initializes Overview event listeners and reactive subscriptions.
 */
export function initOverview() {
  // Wire jobs cancellation and stop live actions
  const jobsEl = $('#jobs');
  if (jobsEl) {
    jobsEl.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-job-action]');
      if (!btn) return;
      const jobId = btn.dataset.jobId;
      const action = btn.dataset.jobAction;
      btn.disabled = true;

      try {
        await api(`/api/jobs/${encodeURIComponent(jobId)}/cancel`, { method: 'POST', body: { action } });
        if (action === 'stop_live') {
          toast.info('Finalizando Live ao Vivo', 'Encerrando bloco atual e unificando MP4 mestre…');
        } else {
          toast.info('Job cancelado', `Job ${jobId} interrompido.`);
          const state = getState();
          const j = state.jobs.get(jobId);
          if (j) {
            j.status = 'FAILED';
            j.stage = 'Cancelado';
            j.message = 'Processamento cancelado pelo usuário.';
            j.finishedAt = Date.now();
          }
          setTimeout(() => {
            const current = new Map(getState().jobs);
            current.delete(jobId);
            setState({ jobs: current });
            renderJobs();
            renderPipeline();
          }, 3500);
          renderJobs();
          renderPipeline();
          renderStats();
        }
      } catch (err) {
        toast.err('Falha ao controlar job', err.message);
        btn.disabled = false;
      }
    });
  }

  // Wire URL Form submission
  const urlForm = $('#urlForm');
  if (urlForm) {
    urlForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const urlInput = $('#urlInput');
      const url = urlInput?.value.trim() || '';
      if (!url) return;

      const state = getState();
      const mode = $('#urlContentMode')?.value || state.config?.curator?.content_mode || 'gaming_action';
      const preset = CONTENT_PRESETS[mode] || CONTENT_PRESETS.gaming_action;

      startJob({
        video_url: url,
        is_live_stream: false,
        live_chunk_sec: 180,
        mode,
        min_clip_duration: preset.minDur,
        max_clip_duration: preset.maxDur,
      }, url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60));

      if (urlInput) urlInput.value = '';
    });
  }

  // Wire Drag & Drop upload
  const dz = $('#dropzone');
  if (dz) {
    ['dragenter', 'dragover'].forEach((t) => dz.addEventListener(t, (e) => {
      e.preventDefault();
      dz.classList.add('drag');
    }));
    ['dragleave', 'drop'].forEach((t) => dz.addEventListener(t, (e) => {
      e.preventDefault();
      dz.classList.remove('drag');
    }));
    dz.addEventListener('drop', (e) => {
      const f = e.dataTransfer?.files?.[0];
      if (f) uploadFile(f);
    });
  }

  const fileInput = $('#fileInput');
  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (f) uploadFile(f);
      e.target.value = '';
    });
  }

  // Wire Feed Pause and Clear buttons (defensively supporting #feedPause / #feedPauseBtn)
  const feedPauseBtn = $('#feedPause') || $('#feedPauseBtn');
  if (feedPauseBtn) {
    feedPauseBtn.addEventListener('click', () => {
      const state = getState();
      const nextPaused = !state.feedPaused;
      setState({ feedPaused: nextPaused });
      feedPauseBtn.classList.toggle('active', nextPaused);
      feedPauseBtn.setAttribute('aria-pressed', String(nextPaused));
      feedPauseBtn.textContent = nextPaused ? 'Continuar' : 'Pausar';
    });
  }

  const feedClearBtn = $('#feedClear') || $('#feedClearBtn');
  if (feedClearBtn) {
    feedClearBtn.addEventListener('click', () => {
      setState({ feed: [] });
      const feedEl = $('#feed');
      if (feedEl) feedEl.innerHTML = '';
    });
  }

  // Global listeners for reactive updates
  window.addEventListener('niceclip:jobs-changed', () => {
    if (getState().view === 'overview') {
      renderJobs();
      renderPipeline();
      renderStats();
    }
  });

  subscribe('snapshot', () => {
    if (getState().view === 'overview') {
      renderServiceDots();
      renderPipeline();
      renderStats();
    }
  });

  subscribe('gatewayOk', () => {
    if (getState().view === 'overview') {
      renderServiceDots();
      renderPipeline();
      renderStats();
    }
  });

  subscribe('wsOk', () => {
    if (getState().view === 'overview') {
      renderServiceDots();
    }
  });
}
