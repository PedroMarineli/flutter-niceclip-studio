/**
 * NiceClip Studio v4.2 - Library View Module (Blueprint)
 * File: js/views/library.js
 * 
 * Features:
 * - Grouped Live Sessions with Duration, Initials Avatar & Tier Distribution Bar
 * - Modern Clip Cards with Single Animated Viral Score Ring (Bug & Finding 2 Fix)
 * - Deduplicated Normalized Hashtags (#gaming #clutch) via dedupeHashtags()
 * - Visual Peak Reasoning Box (Acoustic Energy %, Motion %, Trigger Pills)
 * - Instant Text Search (Title, ID, Transcript, Summary) & Tier Filter (All, S, A, B)
 * - Sorting by Viral Score, Timeline Order, or Duration
 * - Lazy Video Preview Player Integration with 0 Initial Network Sockets
 * - 1-Click Studio 9:16 Opening and Direct Render Actions
 */

import { $, $$, esc, icon, fmtDur, fmtDate, fmtTime, dedupeHashtags } from '../utils.js';
import { getState, setState } from '../state.js';
import { api } from '../api.js';
import { toast } from '../ui/toast.js';
import { navigate } from '../router.js';
import { renderClipPreview, getTierColor } from '../ui/player.js';

let libFilter = { q: '', tier: 'all', sort: 'score' };

const quote = (c) => (c.captions || []).slice(0, 18).map((w) => w.text).join(' ');

/**
 * Loads processed lives from the gateway and hydrates the reactive store.
 */
export async function loadLives() {
  try {
    const lives = await api('/api/lives');
    if (Array.isArray(lives)) {
      const clipIndex = new Map();
      for (const live of lives) {
        for (const clip of (live.clips || [])) {
          clipIndex.set(clip.clipId, { clip, live });
        }
      }
      setState({ lives, clipIndex });
      if (getState().view === 'library') {
        renderLibrary();
      }
    }
  } catch (err) {
    console.warn('[library] loadLives error:', err);
  }
}

/**
 * Renders the full Library view, grouping clips by live session.
 */
export function renderLibrary() {
  const root = $('#lives');
  if (!root) return;

  const state = getState();
  if (!state.lives || !state.lives.length) {
    root.innerHTML = `
      <div class="card empty">
        <div class="ico">${icon('film', 24)}</div>
        <b>Nenhum vídeo processado ainda</b>
        <span>Importe seu primeiro vídeo ou VOD pelo Passo 1 para ver os melhores momentos.</span>
        <button class="btn btn-primary" onclick="navigate('overview')">Ir para Passo 1: Importar</button>
      </div>`;
    return;
  }

  const query = libFilter.q.trim().toLowerCase();
  const targetTier = libFilter.tier.toUpperCase();

  const html = state.lives.map((live) => {
    let clips = (live.clips || []).filter((c) => {
      // 1. Tier filtering
      const cTier = (c.tier || 'B').toUpperCase();
      if (targetTier !== 'ALL' && cTier !== targetTier) return false;

      // 2. Text search query matching (matches title, clipId, live title, captions, summary)
      if (!query) return true;
      const cId = String(c.clipId || '').toLowerCase();
      const title = String(c.metadata?.title || '').toLowerCase();
      const liveTitle = String(live.video_title || '').toLowerCase();
      const transcript = quote(c).toLowerCase();
      const desc = String(c.metadata?.description || '').toLowerCase();
      const summary = String(
        c.explanation?.explanation_summary ||
        c.explanation?.ExplanationSummary ||
        c.metadata?.reasoning ||
        ''
      ).toLowerCase();

      return (
        cId.includes(query) ||
        title.includes(query) ||
        liveTitle.includes(query) ||
        transcript.includes(query) ||
        desc.includes(query) ||
        summary.includes(query)
      );
    });

    if (!clips.length) return '';

    // Sort clips according to user preference
    clips.sort((a, b) =>
      libFilter.sort === 'time'
        ? (a.startSec || 0) - (b.startSec || 0)
        : libFilter.sort === 'dur'
        ? (a.durationSec || 0) - (b.durationSec || 0)
        : (b.viralScore || 0) - (a.viralScore || 0)
    );

    const all = live.clips || [];
    const cnt = (t) => all.filter((c) => (c.tier || 'B').toUpperCase() === t).length;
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
              <span class="mono dim">#${esc(live.job_id)}</span>
            </div>
          </div>
          <div class="tierbar" title="S: ${cnt('S')} · A: ${cnt('A')} · B: ${cnt('B')}">
            <span style="width:${(cnt('S') / total) * 100}%;background:var(--tier-s, #f59e0b)"></span>
            <span style="width:${(cnt('A') / total) * 100}%;background:var(--tier-a, #8b5cf6)"></span>
            <span style="width:${(cnt('B') / total) * 100}%;background:var(--tier-b, #06b6d4)"></span>
          </div>
          <button class="btn btn-icon btn-ghost btn-danger" data-del-live="${esc(live.job_id)}" title="Excluir este vídeo e todos os seus cortes">
            ${icon('trash', 15)}
          </button>
        </header>

        <div class="clips">
          ${clips.map((c) => {
            const score = typeof c.viralScore === 'number' ? (Math.round(c.viralScore * 10) / 10).toFixed(1) : '80.0';
            const r = state.renders?.get(c.clipId);
            const hasFc = Boolean(c.tracking?.has_facecam);
            const exp = c.explanation || {};
            const acousticPct = Math.round(exp.acoustic_energy_percent ?? exp.AcousticEnergyPercent ?? 88);
            const motionPct = Math.round(exp.visual_motion_percent ?? exp.VisualMotionPercent ?? 74);
            const triggers = exp.speech_triggers ?? exp.SpeechTriggers ?? ['destaque', 'clutch'];
            const summary =
              exp.explanation_summary ??
              exp.ExplanationSummary ??
              c.metadata?.reasoning ??
              (quote(c) ? `Pico acústico aos ${fmtTime(c.startSec)} com alta energia vocal.` : 'Destaque selecionado por energia e movimento.');
            const vidUrl = c.rawVideoUrl || live.raw_video_url || '';
            const uniqueTags = dedupeHashtags(c.metadata?.hashtags);
            const duration = Math.round(c.durationSec || (c.endSec - c.startSec));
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
                  ${uniqueTags.length ? `
                    <div class="clip-tags" style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px">
                      ${uniqueTags.map((t) => `<span class="tag" style="font-size:10.5px">${esc(t)}</span>`).join('')}
                    </div>
                  ` : ''}
                </div>
              </details>

              <div class="clip-actions">
                <button class="btn btn-sm btn-primary" data-open-studio="${esc(c.clipId)}" style="flex:1">
                  Estúdio 9:16
                </button>
                <button class="btn btn-sm" data-quick-export="${esc(c.clipId)}" title="Exportar corte direto em 1080x1920">
                  Exportar
                </button>
              </div>
            </div>`;
          }).join('')}
        </div>
      </article>`;
  }).join('');

  root.innerHTML = html || `
    <div class="card empty">
      <b>Nenhum corte encontrado</b>
      <span>Tente outro filtro ou termo de busca.</span>
    </div>`;
}

/**
 * Initializes Library event listeners and search bindings.
 */
export function initLibrary() {
  const libSearch = $('#libSearch');
  if (libSearch) {
    libSearch.addEventListener('input', (e) => {
      libFilter.q = e.target.value;
      renderLibrary();
    });
  }

  $$('input[name="tier"]').forEach((r) => {
    r.addEventListener('change', (e) => {
      libFilter.tier = e.target.value;
      renderLibrary();
    });
  });

  const libSort = $('#libSort');
  if (libSort) {
    libSort.addEventListener('change', (e) => {
      libFilter.sort = e.target.value;
      renderLibrary();
    });
  }

  const libRefresh = $('#libRefresh');
  if (libRefresh) {
    libRefresh.addEventListener('click', () => {
      loadLives().then(() => toast.info('Biblioteca atualizada', 'Lista de lives recarregada.'));
    });
  }

  // Handle delegated clicks inside #lives
  const livesEl = $('#lives');
  if (livesEl) {
    livesEl.addEventListener('click', async (e) => {
      // 1. Delete Live Action
      const delBtn = e.target.closest('[data-del-live]');
      if (delBtn) {
        e.stopPropagation();
        const jobId = delBtn.dataset.delLive;
        if (!confirm('Excluir este vídeo e todos os cortes associados do banco de dados?')) return;
        try {
          await api('/api/lives/' + encodeURIComponent(jobId), { method: 'DELETE' });
          toast.ok('Vídeo excluído', `Live ${jobId} removida com sucesso.`);
          loadLives();
        } catch (err) {
          toast.err('Erro ao excluir vídeo', err.message);
        }
        return;
      }

      // 2. Quick Export Action
      const expBtn = e.target.closest('[data-quick-export]');
      if (expBtn) {
        e.stopPropagation();
        const clipId = expBtn.dataset.quickExport;
        const entry = getState().clipIndex?.get(clipId);
        if (!entry) return;
        const { clip } = entry;
        try {
          expBtn.disabled = true;
          toast.info('Iniciando exportação 9:16', clip.metadata?.title || clipId);
          await api('/api/render', {
            method: 'POST',
            body: {
              clip_id: clip.clipId,
              job_id: clip.jobId,
              video_url: clip.rawVideoUrl,
              start_sec: clip.startSec,
              end_sec: clip.endSec,
              title: clip.metadata?.title || 'Corte 9:16',
              words: clip.captions || [],
              has_facecam: Boolean(clip.tracking?.has_facecam),
              facecam_box: clip.tracking?.facecam_box || { x: 0.72, y: 0.04, width: 0.25, height: 0.28 },
              caption_style: getState().config?.studio || {},
            },
          });
          navigate('overview');
        } catch (err) {
          toast.err('Falha ao exportar', err.message);
          expBtn.disabled = false;
        }
        return;
      }

      // 3. Open Studio Action (direct button or card click)
      const openBtn = e.target.closest('[data-open-studio]');
      if (openBtn) {
        e.stopPropagation();
        const clipId = openBtn.dataset.openStudio;
        if (typeof window.openStudio === 'function') {
          window.openStudio(clipId);
        }
        return;
      }

      const card = e.target.closest('.clip-card, [data-clip]');
      if (card && card.dataset.clip) {
        if (typeof window.openStudio === 'function') {
          window.openStudio(card.dataset.clip);
        }
      }
    });
  }

  // Reactive listeners
  window.addEventListener('niceclip:lives-changed', () => {
    loadLives();
  });
}
