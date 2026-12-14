/**
 * NiceClip Studio v4.4 - Library View Module
 * File: js/views/library.js
 */

import { $, $$, esc, icon, fmtDur, fmtDate, fmtTime, dedupeHashtags } from '../utils.js';
import { getState, setState } from '../state.js';
import { api } from '../api.js';
import { toast } from '../ui/toast.js';
import { navigate } from '../router.js';
import { renderClipPreview } from '../ui/player.js';

let libFilter = { q: '', tier: 'all', sort: 'score' };

const quote = (c) => (c.captions || []).slice(0, 18).map((w) => w.text).join(' ');

export async function loadLives() {
  try {
    const lives = await api('/api/lives');
    if (Array.isArray(lives)) {
      const clipIndex = new Map();
      for (const live of lives) {
        for (const clip of live.clips || []) {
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

export function renderLibrary() {
  const root = $('#lives');
  if (!root) return;

  const state = getState();
  if (!state.lives || !state.lives.length) {
    root.innerHTML = `
      <div class="panel empty">
        <div class="ico">${icon('film', 20)}</div>
        <b>Nenhum VOD processado ainda</b>
        <span>Importe um VOD pelo Painel ao vivo para gerar os melhores momentos com IA.</span>
        <button type="button" class="btn btn-primary" onclick="navigate('overview')">Ir para Ingestão</button>
      </div>`;
    return;
  }

  const query = libFilter.q.trim().toLowerCase();
  const targetTier = libFilter.tier.toUpperCase();

  const html = state.lives.map((live) => {
    const clips = (live.clips || []).filter((c) => {
      const cTier = (c.tier || 'B').toUpperCase();
      if (targetTier !== 'ALL' && cTier !== targetTier) return false;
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
      const triggers = (c.explanation?.speech_triggers || c.explanation?.speechTriggers || []).join(' ').toLowerCase();

      return (
        cId.includes(query) ||
        title.includes(query) ||
        liveTitle.includes(query) ||
        transcript.includes(query) ||
        desc.includes(query) ||
        summary.includes(query) ||
        triggers.includes(query)
      );
    });

    if (!clips.length) return '';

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

    return `
      <article class="panel live">
        <header class="live-head">
          <div style="min-width:0;flex:1">
            <div class="live-title">${esc(live.video_title || live.job_id)}</div>
            <div class="live-meta">
              <span>${all.length} cortes</span>
              ${live.video_duration ? `<span class="mono">${fmtDur(live.video_duration)}</span>` : ''}
              <span>${fmtDate(live.created_at)}</span>
              <span class="mono dim">#${esc(live.job_id)}</span>
            </div>
          </div>
          <div class="tierbar" title="S: ${cnt('S')} · A: ${cnt('A')} · B: ${cnt('B')}">
            <span style="width:${(cnt('S') / total) * 100}%;background:var(--tier-s)"></span>
            <span style="width:${(cnt('A') / total) * 100}%;background:var(--tier-a)"></span>
            <span style="width:${(cnt('B') / total) * 100}%;background:var(--tier-b)"></span>
          </div>
          <button type="button" class="btn btn-icon btn-ghost btn-danger" data-del-live="${esc(live.job_id)}" title="Excluir este vídeo e todos os seus cortes" aria-label="Excluir VOD ${esc(live.video_title || live.job_id)}">
            ${icon('trash', 15)}
          </button>
        </header>

        <div class="clips">
          ${clips.map((c) => {
            const score = typeof c.viralScore === 'number' ? (Math.round(c.viralScore * 10) / 10).toFixed(1) : '80.0';
            const r = state.renders?.get(c.clipId);
            const hasFc = Boolean(c.tracking?.has_facecam);
            const exp = c.explanation || {};
            const acousticPct = Math.max(0, Math.min(100, Math.round(exp.acoustic_energy_percent ?? exp.acousticEnergyPercent ?? exp.AcousticEnergyPercent ?? 82)));
            const motionPct = Math.max(0, Math.min(100, Math.round(exp.visual_motion_percent ?? exp.visualMotionPercent ?? exp.VisualMotionPercent ?? 70)));
            const triggers = exp.speech_triggers ?? exp.speechTriggers ?? exp.SpeechTriggers ?? ['destaque'];
            const summary =
              exp.explanation_summary ??
              exp.explanationSummary ??
              exp.ExplanationSummary ??
              c.metadata?.reasoning ??
              (quote(c) ? `Pico acústico aos ${fmtTime(c.startSec)} com energia vocal elevada.` : 'Momento selecionado por score multimodal.');
            const vidUrl = c.rawVideoUrl || live.raw_video_url || '';
            const uniqueTags = dedupeHashtags(c.metadata?.hashtags);
            const duration = Math.round(c.durationSec || Math.max(0, (c.endSec || 0) - (c.startSec || 0)));
            const rawTitle = c.metadata?.title || 'Corte sem título';
            const cleanTitle = rawTitle.replace(/\s*[•·]\s*\[\d+:\d+(?::\d+)?\s*-\s*\d+:\d+(?::\d+)?\]$/, '').trim();

            return `
            <div class="clip-card" data-clip-id="${esc(c.clipId)}" data-clip="${esc(c.clipId)}">
              ${renderClipPreview(c, vidUrl)}

              <div class="clip-card-body">
                <div class="clip-top">
                  <span class="tier tier-${esc(c.tier || 'B')}">${esc(c.tier || 'B')}</span>
                  <span class="viral-badge">Score ${score}</span>
                  ${hasFc ? '<span class="pill" style="padding:2px 7px;font-size:10.5px;color:var(--cyan)">Facecam</span>' : ''}
                  ${r && (r.pct ?? 0) < 100 && r.status !== 'FAILED' ? `<span class="pill" style="margin-left:auto"><i class="dot busy"></i><span class="mono">${Math.round(r.pct || 0)}%</span></span>` : ''}
                </div>

                <div class="clip-title">${esc(cleanTitle)}</div>

                <div class="clip-foot">
                  <span>${icon('clock', 12)}${fmtTime(c.startSec)} → ${fmtTime(c.endSec)}</span>
                  <span>${duration}s</span>
                </div>

                <p class="clip-reason">${esc(summary)}</p>

                <div class="explain-box" aria-label="Explicabilidade viral">
                  <div class="metric-row">
                    <span class="metric-label">Áudio RMS</span>
                    <div class="metric-track"><div class="metric-bar acoustic-bar" style="width:${acousticPct}%"></div></div>
                    <span class="metric-val">${acousticPct}%</span>
                  </div>
                  <div class="metric-row">
                    <span class="metric-label">Movimento</span>
                    <div class="metric-track"><div class="metric-bar motion-bar" style="width:${motionPct}%"></div></div>
                    <span class="metric-val">${motionPct}%</span>
                  </div>
                  ${triggers.length ? `
                    <div class="trigger-pills">
                      ${triggers.slice(0, 4).map((t) => `<span class="trigger-pill">${esc(t)}</span>`).join('')}
                    </div>
                  ` : ''}
                </div>

                ${uniqueTags.length ? `
                  <div class="clip-tags">
                    ${uniqueTags.slice(0, 5).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}
                  </div>
                ` : ''}

                <div class="clip-actions">
                  <button type="button" class="btn btn-sm btn-primary" data-open-studio="${esc(c.clipId)}" style="flex:1">
                    Abrir no Estúdio
                  </button>
                  <button type="button" class="btn btn-sm" data-quick-export="${esc(c.clipId)}" title="Renderizar 9:16 direto em background">
                    Exportar
                  </button>
                </div>
              </div>
            </div>`;
          }).join('')}
        </div>
      </article>`;
  }).join('');

  root.innerHTML = html || `
    <div class="panel empty">
      <b>Nenhum corte encontrado</b>
      <span>Ajuste o termo de busca ou o filtro de tier.</span>
    </div>`;
}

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
      loadLives().then(() => toast.info('Biblioteca atualizada', 'Lista de VODs recarregada.'));
    });
  }

  const livesEl = $('#lives');
  if (livesEl) {
    livesEl.addEventListener('click', async (e) => {
      const delBtn = e.target.closest('[data-del-live]');
      if (delBtn) {
        e.stopPropagation();
        const jobId = delBtn.dataset.delLive;
        if (!confirm('Excluir este vídeo e todos os cortes associados do banco de dados?')) return;
        try {
          await api('/api/lives/' + encodeURIComponent(jobId), { method: 'DELETE' });
          toast.ok('VOD excluído', `Vídeo ${jobId} removido.`);
          loadLives();
        } catch (err) {
          toast.err('Erro ao excluir vídeo', err.message);
        }
        return;
      }

      const expBtn = e.target.closest('[data-quick-export]');
      if (expBtn) {
        e.stopPropagation();
        const clipId = expBtn.dataset.quickExport;
        const entry = getState().clipIndex?.get(clipId);
        if (!entry) return;
        const { clip } = entry;
        const cfgStudio = getState().config?.studio || {};
        try {
          expBtn.disabled = true;
          toast.info('Renderização enfileirada', clip.metadata?.title || clipId);
          await api(`/api/clips/${encodeURIComponent(clip.clipId)}/render?async=true`, {
            method: 'POST',
            body: {
              startSec: clip.startSec,
              endSec: clip.endSec,
              audioOffsetSec: clip.audioOffsetSec || 0,
              useBlurBg: cfgStudio.use_blur_bg_default !== false,
              audioNormalize: cfgStudio.audio_normalize_default !== false,
              tracking: clip.tracking || { has_facecam: false, layout_type: 'standard' },
              captions: clip.captions || [],
            },
          });
          navigate('overview');
        } catch (err) {
          toast.err('Falha ao iniciar render', err.message);
          expBtn.disabled = false;
        }
        return;
      }

      const openBtn = e.target.closest('[data-open-studio]');
      if (openBtn) {
        e.stopPropagation();
        const clipId = openBtn.dataset.openStudio;
        if (typeof window.openStudio === 'function') {
          window.openStudio(clipId);
        }
        return;
      }

      if (e.target.closest('[data-preview-unmute]')) {
        return;
      }

      const card = e.target.closest('.clip-card, [data-clip]');
      if (card && card.dataset.clip && typeof window.openStudio === 'function') {
        window.openStudio(card.dataset.clip);
      }
    });
  }

  window.addEventListener('niceclip:lives-changed', () => {
    loadLives();
  });
}
