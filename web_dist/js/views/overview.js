/**
 * NiceClip Studio v4.4 - Overview / Ingest View Module
 * File: js/views/overview.js
 */

import { NODES, STEP_LABELS, CONTENT_PRESETS } from '../config.js';
import { $, esc, icon, fmtDur, stageIndex } from '../utils.js';
import { getState, setState, subscribe } from '../state.js';
import { api, uploadVideo } from '../api.js';
import { toast } from '../ui/toast.js';
import { navigate } from '../router.js';
import { pushFeedItem } from '../ws.js';

/**
 * Validates VOD URL and explicitly rejects active live stream URLs per v4.2+ contract.
 * @param {string} rawUrl
 * @returns {{ valid: boolean, reason?: string }}
 */
export function validateVodUrl(rawUrl) {
  const url = String(rawUrl || '').trim();
  if (!url) {
    return { valid: false, reason: 'Informe a URL de um VOD concluído.' };
  }

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return { valid: false, reason: 'URL inválida. Use um endereço completo começando com https://' };
  }

  if (!/^https?:$/i.test(parsed.protocol)) {
    return { valid: false, reason: 'Protocolo não suportado. Utilize HTTP ou HTTPS.' };
  }

  const lower = url.toLowerCase();
  const isYoutubeLive = /youtube\.com\/live(\/|$|\?)/i.test(lower) || /youtube\.com\/@[^/]+\/live/i.test(lower);
  const isGenericLiveFlag = /[?&](is_live|live)=1\b/i.test(lower) || /\/live\/?$/i.test(parsed.pathname);

  if (isYoutubeLive || isGenericLiveFlag) {
    return {
      valid: false,
      reason: 'Transmissões ao vivo em tempo real foram descontinuadas no NiceClip v4. Aguarde o encerramento da live e envie o link do VOD concluído ou um arquivo MP4.',
    };
  }

  return { valid: true };
}

function showUrlError(msg) {
  const el = $('#urlError');
  if (!el) return;
  if (!msg) {
    el.hidden = true;
    el.innerHTML = '';
    return;
  }
  el.hidden = false;
  el.innerHTML = `${icon('alert', 15)}<span>${esc(msg)}</span>`;
}

/**
 * Updates telemetry status dots in sidebar cluster popover and compact footer summary.
 */
export function renderServiceDots() {
  const state = getState();
  const s = state.snapshot;
  const up = state.gatewayOk;
  const workers = s?.workers || {};

  const rows = [
    ['svcGateway', up, 'Online', 'Offline', 'err'],
    ['svcIngest', up ? !!workers.ingest : null, 'Online', 'Parado', 'err'],
    ['svcAi', up ? !!workers.ai : null, 'Online', 'Parado', 'err'],
    ['svcCurator', up ? !!workers.curator : null, 'Online', 'Parado', 'err'],
    ['svcRender', up ? !!workers.render : null, 'Online', 'Parado', 'err'],
    ['svcPg', up ? !!s?.postgres : null, 'Online', 'Offline', 'err'],
    ['svcRedis', up ? !!s?.redis : null, 'Online', 'Local', 'warn'],
    ['svcWs', state.wsOk, 'Conectado', 'Offline', 'err'],
  ];

  let okCount = 0;
  let knownCount = 0;

  rows.forEach(([id, ok, okTxt, failTxt, failCls]) => {
    const dot = $('#' + id);
    if (dot) dot.className = 'dot ' + (ok == null ? '' : ok ? 'ok' : failCls);
    const val = $('#' + id + 'Val');
    if (val) val.textContent = ok == null ? '—' : ok ? okTxt : failTxt;
    if (ok !== null) {
      knownCount++;
      if (ok) okCount++;
    }
  });

  const clusterDot = $('#clusterDot');
  const clusterSummary = $('#clusterHealthSummary');
  if (clusterDot && clusterSummary) {
    if (!up) {
      clusterDot.className = 'dot err';
      clusterSummary.textContent = 'Gateway offline';
    } else if (knownCount > 0 && okCount === knownCount) {
      clusterDot.className = 'dot ok';
      clusterSummary.textContent = `${okCount}/${knownCount} serviços online`;
    } else {
      clusterDot.className = 'dot warn';
      clusterSummary.textContent = `${okCount}/${knownCount || 8} serviços ativos`;
    }
  }
}

export function activeJobs() {
  return [...getState().jobs.values()].filter((j) => !j.finishedAt);
}

export function activeRenders() {
  return [...getState().renders.entries()].filter(
    ([, r]) => r.status !== 'FAILED' && (r.pct ?? 0) < 100 && Date.now() - r.ts < 120000
  );
}

export function renderStats() {
  const state = getState();
  const clips = [...state.clipIndex.values()].map((x) => x.clip);
  const tierS = clips.filter((c) => c.tier === 'S').length;
  const totalDur = clips.reduce((a, c) => a + (c.durationSec || 0), 0);
  const act = activeJobs().length;
  const rend = activeRenders().length;

  const items = [
    ['VODs', state.lives.length, 'processados', 'layers'],
    ['Cortes', clips.length, fmtDur(totalDur) + ' totais', 'film'],
    ['Tier S', tierS, clips.length ? Math.round((tierS / clips.length) * 100) + '% virais' : 'sem cortes', 'star'],
    ['Exportações', state.exports.length, 'prontas 9:16', 'down'],
    ['Em execução', act + rend, `${act} ingest · ${rend} render`, 'bolt'],
    ['Gateway', state.gatewayOk ? 'Online' : 'Offline', state.wsOk ? 'WS ativo' : 'WS reconectando', 'clock'],
  ];

  const statsEl = $('#stats');
  if (statsEl) {
    statsEl.innerHTML = items.map(([k, v, s, ic]) => `
      <div class="panel stat">
        <div class="k">${icon(ic, 13)}<span>${esc(k)}</span></div>
        <div class="v">${esc(v)}</div>
        <div class="s">${esc(s)}</div>
      </div>`).join('');
  }

  const navA = $('#navActive');
  if (navA) {
    navA.hidden = act === 0;
    navA.textContent = String(act);
  }

  const totalActive = act + rend;
  const pillActiveDot = $('#pillActiveDot');
  if (pillActiveDot) {
    pillActiveDot.className = 'dot ' + (totalActive ? 'busy' : state.gatewayOk ? 'ok' : 'err');
  }
  const pillActiveText = $('#pillActiveText');
  if (pillActiveText) {
    pillActiveText.textContent = totalActive
      ? `${totalActive} tarefa(s) ativa(s)`
      : state.gatewayOk
      ? 'Pipeline pronto'
      : 'Gateway offline';
  }
}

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
            <div class="node-ico">${icon(n.icon, 16, 1.8)}</div>
            <div style="min-width:0">
              <div class="node-name">${n.name}</div>
              <div class="node-tech">${n.tech}</div>
            </div>
          </div>
          <div class="node-state">
            <i class="dot ${n.busy ? 'busy' : state.gatewayOk ? 'ok' : ''}"></i>
            <span>${n.active ? `Processando ${n.active}` : n.queued ? `${n.queued} na fila` : 'Ocioso'}</span>
          </div>
          <div class="node-stats">
            <span>Fila: <b>${n.queue ? n.queued : '—'}</b></span>
            <span>Ativos: <b>${n.active}</b></span>
          </div>
        </div>
        ${i < perNode.length - 1 ? `<div class="connector ${(n.busy || perNode[i + 1].busy) && (jobs.length || renders.length) ? 'flow' : ''}"></div>` : ''}
      </div>`).join('');
  }

  const isBusy = jobs.length + renders.length > 0;
  const flowDot = $('#flowDot');
  if (flowDot) flowDot.className = 'dot ' + (isBusy ? 'busy' : state.gatewayOk ? 'ok' : 'err');
  const flowText = $('#flowText');
  if (flowText) flowText.textContent = isBusy ? 'Processando VOD' : 'Aguardando VOD';
}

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
        <div class="ico">${icon('bolt', 20)}</div>
        <b>Nenhum processamento ativo</b>
        <span>Cole a URL de um VOD ou envie um arquivo de vídeo acima para iniciar.</span>
      </div>`;
    return;
  }

  jobsEl.innerHTML = jobs.map((j) => {
    const idx = stageIndex(j);
    const failed = j.status === 'FAILED';
    const done = j.status === 'COMPLETED';
    const pct = Math.round(done ? 100 : j.progress || 0);
    const elapsed = fmtDur(((j.finishedAt || Date.now()) - (j.startedAt || Date.now())) / 1000);
    const isLiveRejected = failed && /live|ao vivo|descontinuad/i.test(`${j.stage || ''} ${j.message || ''}`);

    return `
      <div class="job ${done ? 'done' : ''} ${failed ? 'fail' : ''}">
        <div class="job-head">
          <i class="dot ${failed ? 'err' : done ? 'ok' : 'busy'}"></i>
          <div style="min-width:0;flex:1">
            <div class="inline-row" style="gap:6px">
              ${isLiveRejected ? '<span class="badge-live">Live rejeitada</span>' : ''}
              <div class="job-title">${esc(j.video_title && j.video_title !== 'Processamento de Vídeo' ? j.video_title : 'Processamento de VOD')}</div>
            </div>
            <div class="job-id">${esc(j.job_id)} · ${elapsed}</div>
          </div>
          ${!done && !failed ? `
            <div class="job-actions">
              <button type="button" class="btn btn-sm btn-danger" data-job-action="cancel" data-job-id="${esc(j.job_id)}">${icon('x', 13)}Cancelar</button>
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

export async function startJob(body, label) {
  try {
    const job = await api('/api/jobs/process', { method: 'POST', body });
    const jobs = new Map(getState().jobs);
    jobs.set(job.job_id, {
      ...job,
      isLive: false,
      video_title: label,
      startedAt: Date.now(),
      ts: Date.now(),
    });
    setState({ jobs });
    pushFeedItem({
      kind: 'QUEUED',
      id: job.job_id,
      stage: 'Na fila',
      msg: `Job criado para ${label}`,
    });
    toast.info('VOD enviado ao pipeline', label);
    renderJobs();
    renderPipeline();
    renderStats();
    navigate('overview');
  } catch (e) {
    toast.err('Não foi possível iniciar o job', e.message, 8000);
  }
}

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
      upInfo.textContent = `${(loaded / 1048576).toFixed(0)} / ${(total / 1048576).toFixed(0)} MB · ${speedMBs.toFixed(1)} MB/s · ~${fmtDur(etaSec)}`;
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

export function renderOverview() {
  renderServiceDots();
  renderStats();
  renderPipeline();
  renderJobs();
}

export function initOverview() {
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
        toast.info('Job cancelado', `Job ${jobId} interrompido.`);
        const j = getState().jobs.get(jobId);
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
      } catch (err) {
        toast.err('Falha ao cancelar job', err.message);
        btn.disabled = false;
      }
    });
  }

  const urlInput = $('#urlInput');
  urlInput?.addEventListener('input', () => showUrlError(''));

  const urlForm = $('#urlForm');
  if (urlForm) {
    urlForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const url = urlInput?.value.trim() || '';
      const check = validateVodUrl(url);
      if (!check.valid) {
        showUrlError(check.reason);
        toast.warn('URL rejeitada', check.reason, 7000);
        urlInput?.focus();
        return;
      }
      showUrlError('');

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

  const feedPauseBtn = $('#feedPause');
  if (feedPauseBtn) {
    feedPauseBtn.addEventListener('click', () => {
      const nextPaused = !getState().feedPaused;
      setState({ feedPaused: nextPaused });
      feedPauseBtn.classList.toggle('is-active', nextPaused);
      feedPauseBtn.setAttribute('aria-pressed', String(nextPaused));
      feedPauseBtn.textContent = nextPaused ? 'Retomar' : 'Pausar';
    });
  }

  const feedClearBtn = $('#feedClear');
  if (feedClearBtn) {
    feedClearBtn.addEventListener('click', () => {
      setState({ feed: [] });
      const feedEl = $('#feed');
      if (feedEl) feedEl.innerHTML = '';
    });
  }

  window.addEventListener('niceclip:jobs-changed', () => {
    if (getState().view === 'overview') {
      renderJobs();
      renderPipeline();
      renderStats();
    }
  });

  subscribe('snapshot', () => {
    renderServiceDots();
    if (getState().view === 'overview') {
      renderPipeline();
      renderStats();
    }
  });

  subscribe('gatewayOk', () => {
    renderServiceDots();
    if (getState().view === 'overview') {
      renderPipeline();
      renderStats();
    }
  });

  subscribe('wsOk', () => {
    renderServiceDots();
    if (getState().view === 'overview') {
      renderStats();
    }
  });
}
