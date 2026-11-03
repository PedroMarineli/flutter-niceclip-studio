/**
 * =====================================================================
 * NiceClip Studio v4.2 - System View Module (ES Module)
 * File: web_dist/js/views/system.js
 * 
 * Real-time health monitoring of microservices (Gateway, Postgres, Redis, WS),
 * Redis queue depth telemetry with clamped visual bars, media cache statistics
 * with purge action, and full hardware diagnostics (GPU, CUDA, FFmpeg, Whisper, LLM).
 * =====================================================================
 */

import { $, esc, icon } from '../utils.js';
import { getState, setState, subscribe } from '../state.js';
import { api } from '../api.js';
import { toast } from '../ui/toast.js';

/**
 * Helper to render an accessible service status dot and badge.
 * 
 * @param {boolean} isOnline Whether the service is healthy/online
 * @param {string} [okTxt='Online'] Text when online
 * @param {string} [failTxt='Offline'] Text when offline
 * @returns {string} Formatted HTML badge
 */
const statusBadge = (isOnline, okTxt = 'Online', failTxt = 'Offline') => {
  if (isOnline) {
    return `<span class="status-dot status-online" style="display:inline-flex;align-items:center;gap:6px;color:var(--green);font-weight:600">
      <span style="width:7px;height:7px;border-radius:50%;background:var(--green);box-shadow:0 0 0 2px rgb(52 211 153 / .2)"></span>
      ${okTxt}
    </span>`;
  }
  return `<span class="status-dot status-offline" style="display:inline-flex;align-items:center;gap:6px;color:var(--red);font-weight:600">
    <span style="width:7px;height:7px;border-radius:50%;background:var(--red);box-shadow:0 0 0 2px rgb(248 113 113 / .2)"></span>
    ${failTxt}
  </span>`;
};

/**
 * Renders the System view panels (Services, Queue Bars, Cache Stats).
 * 
 * @param {boolean} [withCache=true] Whether to fetch and refresh media cache stats
 */
export async function renderSystem(withCache = true) {
  let state = getState();

  // If snapshot telemetry is not yet hydrated, fetch directly from gateway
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

  // 1. Service Health Indicators
  const sysServices = $('#sysServices');
  if (sysServices) {
    sysServices.innerHTML = [
      ['Gateway (Go :8000)', statusBadge(state.gatewayOk, 'Online', 'Offline')],
      ['PostgreSQL 16 (:5432)', statusBadge(s.postgres, 'Conectado', 'Desconectado')],
      ['Redis 7 (:6379)', statusBadge(s.redis, 'Conectado', 'Fallback local')],
      ['Stream de eventos (WS)', statusBadge(state.wsOk, 'Conectado', 'Offline')],
      ['Clientes WebSocket', `<span class="mono">${s.ws_clients ?? 0}</span>`],
      ['Requisições HTTP', `<span class="mono">${s.requests ?? 0}</span>`],
      ['Jobs (Total / Falhas)', `<span class="mono">${s.jobs ? `${s.jobs.total} / ${s.jobs.failed}` : '0 / 0'}</span>`],
    ].map(([k, v]) => `<div class="kv-row"><span class="k">${k}</span><span class="v">${v}</span></div>`).join('');
  }

  // 2. Redis Queue Depth Visual Bars
  const q = s.queues || {};
  const sysQueues = $('#sysQueues');
  if (sysQueues) {
    const queueDefs = [
      ['ingest', 'Ingest (yt-dlp)'],
      ['ai', 'IA Neural (Whisper)'],
      ['curate', 'Curadoria (ViralScorer)'],
      ['render', 'Render (FFmpeg 9:16)'],
    ];

    const capacity = 10; // Baseline queue capacity threshold
    sysQueues.innerHTML = queueDefs.map(([k, label]) => {
      const count = Number(q[k] || 0);
      const ratio = (count / capacity) * 100.0;
      const clampedWidth = Math.min(100.0, Math.max(0.0, ratio));
      const isOverflow = count > capacity;

      return `
        <div class="bar-row">
          <span style="font-weight:600">${label}</span>
          <div class="track" style="height:10px;background:var(--bg-3);border-radius:99px;overflow:hidden">
            <div class="fill" style="width:${clampedWidth}%;height:100%;border-radius:99px;background:${isOverflow ? 'var(--red)' : 'var(--grad)'};transition:width .4s"></div>
          </div>
          <b class="mono" style="text-align:right;color:${isOverflow ? 'var(--red)' : 'var(--text-0)'}">${count}</b>
        </div>
      `;
    }).join('');
  }

  // 3. Media Cache Statistics
  if (withCache) {
    await updateCacheStatsUI();
  }
}

/**
 * Queries and updates media cache statistics and purge button state.
 */
async function updateCacheStatsUI() {
  const sysCache = $('#sysCache');
  const cacheClearBtn = $('#cacheClear') || $('#btnClearCache');

  if (!sysCache) return;

  try {
    const c = await api('/api/cache/stats');
    const totalCount = Number(c?.total_cached_videos ?? 0);
    const totalMb = Number(c?.total_size_mb ?? 0.0);
    const formattedMb = totalMb.toFixed(1);

    sysCache.innerHTML = `
      <div class="kv-row">
        <span class="k">Vídeos em cache</span>
        <span class="v">${totalCount} arquivos (${formattedMb} MB)</span>
      </div>
      <div class="kv-row">
        <span class="k">Espaço ocupado</span>
        <span class="v mono">${formattedMb} MB</span>
      </div>
      <div class="kv-row">
        <span class="k">Status do volume</span>
        <span class="v" style="color:${totalMb > 0 ? 'var(--cyan)' : 'var(--text-2)'}">
          ${totalMb > 0 ? 'Armazenamento ativo' : '0 MB (Livre)'}
        </span>
      </div>
    `;

    // Manage clear cache button disabled state (Zero cache boundary)
    if (cacheClearBtn) {
      if (totalMb <= 0 && totalCount === 0) {
        cacheClearBtn.disabled = true;
        cacheClearBtn.title = 'Cache vazio';
      } else {
        cacheClearBtn.disabled = false;
        cacheClearBtn.title = 'Remover vídeos temporários e WAVs em cache';
      }
    }
  } catch (err) {
    sysCache.innerHTML = `<div class="muted" style="color:var(--amber)">Telemetria de cache indisponível (${esc(err.message)})</div>`;
    if (cacheClearBtn) {
      cacheClearBtn.disabled = true;
    }
  }
}

/**
 * Initializes listeners for clear cache and hardware diagnostics actions.
 */
export function initSystem() {
  // Subscribe to live telemetry and pipeline snapshot updates
  subscribe('snapshot', () => {
    if (getState().view === 'system') {
      renderSystem(false);
    }
  });
  subscribe('gatewayOk', () => {
    if (getState().view === 'system') {
      renderSystem(false);
    }
  });
  subscribe('wsOk', () => {
    if (getState().view === 'system') {
      renderSystem(false);
    }
  });

  // Clear cache action handler
  const cacheClear = $('#cacheClear') || $('#btnClearCache');
  if (cacheClear) {
    cacheClear.addEventListener('click', async () => {
      const confirmed = window.confirm(
        'Remover vídeos baixados, áudios WAV e transcrições temporárias em cache?\n\n' +
        'Nota: As lives processadas e cortes salvos continuam preservados no banco de dados.'
      );
      if (!confirmed) return;

      try {
        cacheClear.disabled = true;
        cacheClear.textContent = 'Limpando cache…';
        const res = await api('/api/cache', { method: 'DELETE' });

        const freedMb = typeof res?.freed_mb === 'number' ? res.freed_mb : null;
        const freedMsg = freedMb !== null
          ? `Liberados ${freedMb.toFixed(1)} MB de espaço em disco.`
          : (res?.message || 'Cache esvaziado com sucesso.');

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

  // System diagnostics execution handler
  const diagRun = $('#diagRun');
  if (diagRun) {
    diagRun.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = 'Executando…';

      const sysDiag = $('#sysDiag');
      if (sysDiag) {
        sysDiag.innerHTML = `
          <div style="padding:14px;display:grid;gap:8px">
            <span class="muted" style="font-size:12px">Interrogando GPU, FFmpeg, Faster-Whisper e APIs de LLM…</span>
            <progress aria-label="Executando diagnóstico do sistema"></progress>
          </div>
        `;
      }

      try {
        const d = await api('/api/system/diagnostics');
        if (sysDiag) {
          const hasGpu = Boolean(d.gpu_available || d.gpu_detected);
          const gpuText = hasGpu
            ? `<span style="color:var(--green);font-weight:600">${esc(d.gpu_device_name || 'Disponível')}</span>
               <span class="badge badge-cuda" style="display:inline-flex;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700;background:rgb(139 92 246 / .2);color:var(--violet-2);margin-left:6px">CUDA Ativo</span>`
            : '<span class="muted" style="color:var(--amber)">GPU não detectada. O sistema operará em modo CPU (desempenho reduzido).</span>';

          const encoders = d.ffmpeg_encoders || [];
          const encodersBadges = encoders.length > 0
            ? encoders.map((enc) => {
                const isNvenc = enc.includes('nvenc');
                const isQs = enc.includes('qsv');
                const isAmf = enc.includes('amf');
                const color = isNvenc ? 'var(--green)' : (isQs ? 'var(--cyan)' : (isAmf ? 'var(--pink)' : 'var(--text-1)'));
                return `<span class="badge" style="display:inline-block;padding:2px 7px;border-radius:6px;font-size:11px;background:var(--bg-3);border:1px solid var(--line);color:${color}">${esc(enc)}</span>`;
              }).join(' ')
            : '<span class="muted">—</span>';

          sysDiag.innerHTML = [
            ['Aceleração GPU', gpuText],
            ['CUDA Version', esc(d.cuda_version || 'N/A')],
            ['Dispositivo de computação', `<span class="mono">${esc(d.compute_device || 'CPU')}</span>`],
            ['FFmpeg instalado', statusBadge(d.ffmpeg_installed, 'Instalado', 'Ausente')],
            ['Encoder recomendado', `<span class="mono" style="font-weight:700;color:var(--cyan)">${esc(d.recommended_encoder || 'libx264')}</span>`],
            ['Encoders de hardware disponíveis', encodersBadges],
            ['Faster-Whisper (IA)', statusBadge(d.faster_whisper_available, 'Ativo no py-niceclip-ai', 'Indisponível')],
            ['Provedor LLM ativo', `<span style="font-weight:600">${esc(d.active_llm_provider || '—')}</span>`],
            ['Conexão LLM', statusBadge(d.llm_online, 'Online', 'Offline') + (d.llm_message ? ` <span class="muted" style="font-size:12px">· ${esc(d.llm_message)}</span>` : '')],
            ['Volume de mídia gravável', statusBadge(d.media_dir_writable, 'Gravável (/data/media)', 'Somente leitura')],
          ].map(([k, v]) => `<div class="kv-row"><span class="k">${k}</span><span class="v">${v}</span></div>`).join('');
        }
        toast.ok('Diagnóstico concluído', 'Parâmetros de hardware e encoders verificados.');
      } catch (err) {
        if (sysDiag) {
          sysDiag.innerHTML = `<div style="color:var(--red);padding:10px 0;font-size:13px">Falha ao executar diagnóstico: ${esc(err.message)}</div>`;
        }
        toast.err('Erro no diagnóstico', err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Executar diagnóstico';
      }
    });
  }
}
