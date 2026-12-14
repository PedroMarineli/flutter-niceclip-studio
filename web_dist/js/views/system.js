/**
 * NiceClip Studio v4.4 - System & Diagnostics View Module
 * File: js/views/system.js
 */

import { $, esc } from '../utils.js';
import { getState, setState, subscribe } from '../state.js';
import { api } from '../api.js';
import { toast } from '../ui/toast.js';

const statusBadge = (isOnline, okTxt = 'Online', failTxt = 'Offline') => `
  <span class="status-dot ${isOnline ? 'status-online' : 'status-offline'}">
    <i class="dot ${isOnline ? 'ok' : 'err'}"></i>
    <span>${isOnline ? okTxt : failTxt}</span>
  </span>`;

export async function renderSystem(withCache = true) {
  let state = getState();

  if (!state.snapshot || !state.gatewayOk) {
    try {
      const snapshot = await api('/api/system/pipeline');
      if (snapshot) {
        setState({ snapshot, gatewayOk: true });
        state = getState();
      }
    } catch {
      setState({ gatewayOk: false });
      state = getState();
    }
  }

  const s = state.snapshot || {};

  const sysServices = $('#sysServices');
  if (sysServices) {
    sysServices.innerHTML = [
      ['Gateway (Go :8000)', statusBadge(state.gatewayOk, 'Online', 'Offline')],
      ['PostgreSQL 16 (:5432)', statusBadge(s.postgres, 'Conectado', 'Desconectado')],
      ['Redis 7 (:6379)', statusBadge(s.redis, 'Conectado', 'Fallback local')],
      ['WebSocket Hub', statusBadge(state.wsOk, 'Conectado', 'Offline')],
      ['Clientes WS ativos', `<span class="mono">${s.ws_clients ?? 0}</span>`],
      ['Requisições HTTP', `<span class="mono">${s.requests ?? 0}</span>`],
      ['Jobs (Total / Falhas)', `<span class="mono">${s.jobs ? `${s.jobs.total} / ${s.jobs.failed}` : '0 / 0'}</span>`],
    ].map(([k, v]) => `<div class="kv-row"><span class="k">${k}</span><span class="v">${v}</span></div>`).join('');
  }

  const q = s.queues || {};
  const sysQueues = $('#sysQueues');
  if (sysQueues) {
    const queueDefs = [
      ['ingest', 'Ingest (yt-dlp)'],
      ['ai', 'IA Neural (Whisper)'],
      ['curate', 'Curadoria (Scorer)'],
      ['render', 'Render (FFmpeg 9:16)'],
    ];

    const capacity = 10;
    sysQueues.innerHTML = queueDefs.map(([k, label]) => {
      const count = Number(q[k] || 0);
      const clampedWidth = Math.min(100, Math.max(0, (count / capacity) * 100));
      const isOverflow = count > capacity;

      return `
        <div class="bar-row">
          <span>${label}</span>
          <div class="track">
            <div class="fill ${isOverflow ? 'overflow' : ''}" style="width:${clampedWidth}%"></div>
          </div>
          <b class="mono" style="text-align:right;color:${isOverflow ? 'var(--red)' : 'var(--text-0)'}">${count}</b>
        </div>`;
    }).join('');
  }

  if (withCache) {
    await updateCacheStatsUI();
  }
}

async function updateCacheStatsUI() {
  const sysCache = $('#sysCache');
  const cacheClearBtn = $('#cacheClear');
  if (!sysCache) return;

  try {
    const c = await api('/api/cache/stats');
    const totalCount = Number(c?.total_cached_videos ?? 0);
    const totalMb = Number(c?.total_size_mb ?? 0.0);
    const formattedMb = totalMb.toFixed(1);

    sysCache.innerHTML = `
      <div class="kv-row">
        <span class="k">Arquivos em cache</span>
        <span class="v mono">${totalCount}</span>
      </div>
      <div class="kv-row">
        <span class="k">Espaço ocupado</span>
        <span class="v mono">${formattedMb} MB</span>
      </div>
      <div class="kv-row">
        <span class="k">Estado do volume</span>
        <span class="v" style="color:${totalMb > 0 ? 'var(--cyan)' : 'var(--text-2)'}">
          ${totalMb > 0 ? 'Em uso' : 'Vazio'}
        </span>
      </div>
    `;

    if (cacheClearBtn) {
      const isEmpty = totalMb <= 0 && totalCount === 0;
      cacheClearBtn.disabled = isEmpty;
      cacheClearBtn.title = isEmpty ? 'Cache vazio' : 'Remover vídeos temporários e WAVs em cache';
    }
  } catch (err) {
    sysCache.innerHTML = `<div class="muted">Telemetria de cache indisponível (${esc(err.message)})</div>`;
    if (cacheClearBtn) cacheClearBtn.disabled = true;
  }
}

export function initSystem() {
  subscribe('snapshot', () => {
    if (getState().view === 'system') renderSystem(false);
  });
  subscribe('gatewayOk', () => {
    if (getState().view === 'system') renderSystem(false);
  });
  subscribe('wsOk', () => {
    if (getState().view === 'system') renderSystem(false);
  });

  const cacheClear = $('#cacheClear');
  if (cacheClear) {
    cacheClear.addEventListener('click', async () => {
      const confirmed = window.confirm(
        'Remover vídeos baixados, áudios WAV e transcrições temporárias em cache?\n\n' +
        'Os VODs processados e cortes salvos continuam preservados no banco.'
      );
      if (!confirmed) return;

      try {
        cacheClear.disabled = true;
        cacheClear.textContent = 'Limpando…';
        const res = await api('/api/cache', { method: 'DELETE' });
        const freedMb = typeof res?.freed_mb === 'number' ? res.freed_mb : null;
        const freedMsg = freedMb !== null
          ? `Liberados ${freedMb.toFixed(1)} MB em disco.`
          : (res?.message || 'Cache limpo.');

        toast.ok('Cache limpo', freedMsg);
        await renderSystem(true);
      } catch (e) {
        toast.err('Erro ao limpar cache', e.message);
      } finally {
        cacheClear.disabled = false;
        cacheClear.textContent = 'Limpar cache';
      }
    });
  }

  const diagRun = $('#diagRun');
  if (diagRun) {
    diagRun.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = 'Executando…';

      const sysDiag = $('#sysDiag');
      if (sysDiag) {
        sysDiag.innerHTML = `
          <div class="diag-inline-box">
            <div class="muted" style="margin-bottom:6px">Verificando GPU, FFmpeg, Faster-Whisper e APIs LLM…</div>
            <progress aria-label="Executando diagnóstico do sistema"></progress>
          </div>`;
      }

      try {
        const d = await api('/api/system/diagnostics');
        if (sysDiag) {
          const hasGpu = Boolean(d.gpu_available || d.gpu_detected);
          const gpuText = hasGpu
            ? `<span style="color:var(--green);font-weight:600">${esc(d.gpu_device_name || 'Disponível')}</span> <span class="badge-status badge-cuda">CUDA</span>`
            : '<span style="color:var(--amber)">Não detectada (modo CPU)</span>';

          const encoders = d.ffmpeg_encoders || [];
          const encodersBadges = encoders.length > 0
            ? `<div class="enc-badges">${encoders.map((enc) => `<span class="enc-badge ${enc.includes('nvenc') ? 'is-nvenc' : ''}">${esc(enc)}</span>`).join('')}</div>`
            : '<span class="muted">—</span>';

          sysDiag.innerHTML = [
            ['Aceleração GPU', gpuText],
            ['CUDA Version', `<span class="mono">${esc(d.cuda_version || 'N/A')}</span>`],
            ['Compute Device', `<span class="mono">${esc(d.compute_device || 'CPU')}</span>`],
            ['FFmpeg instalado', statusBadge(d.ffmpeg_installed, 'Instalado', 'Ausente')],
            ['Encoder recomendado', `<span class="mono" style="color:var(--cyan);font-weight:600">${esc(d.recommended_encoder || 'libx264')}</span>`],
            ['Encoders disponíveis', encodersBadges],
            ['Faster-Whisper (IA)', statusBadge(d.faster_whisper_available, 'Ativo', 'Indisponível')],
            ['Provedor LLM ativo', `<span class="mono">${esc(d.active_llm_provider || '—')}</span>`],
            ['Conexão LLM', statusBadge(d.llm_online, 'Online', 'Offline') + (d.llm_message ? ` <span class="muted">· ${esc(d.llm_message)}</span>` : '')],
            ['Volume de mídia', statusBadge(d.media_dir_writable, 'Gravável (/data/media)', 'Somente leitura')],
          ].map(([k, v]) => `<div class="kv-row"><span class="k">${k}</span><span class="v">${v}</span></div>`).join('');
        }
        toast.ok('Diagnóstico concluído', 'Hardware e provedores verificados.');
      } catch (err) {
        if (sysDiag) {
          sysDiag.innerHTML = `<div class="inline-alert">Falha ao executar diagnóstico: ${esc(err.message)}</div>`;
        }
        toast.err('Erro no diagnóstico', err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Executar diagnóstico';
      }
    });
  }
}
