/**
 * NiceClip Studio v4.4 - Studio 9:16 NLE Workspace Module
 * File: js/views/studio.js
 *
 * Full-viewport NLE layout (Left Dock [Roteiro & Sync / Copy & Tags / Clipes] |
 * Center 9:16 Phone Mockup Stage | Right Dock [Facecam Crop + Render 1080x1920] |
 * Bottom Full-Width Timeline Dock with RMS Waveform & Precision Nudge).
 */

import { API, SUBTITLE_PRESETS } from '../config.js';
import { $, $$, esc, icon, fmtTime, normalizeBox, tierColor, dedupeHashtags } from '../utils.js';
import { getState, setState } from '../state.js';
import { api } from '../api.js';
import { toast } from '../ui/toast.js';
import { navigate } from '../router.js';
import { pushFeedItem } from '../ws.js';
import { loadLives } from './library.js';

export const studio = {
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
  hashtags: [],
  activeDockTab: 'sync',
  activeSubPreset: 'mrbeast',
  hasFacecam: false,
  facecamBox: { x: 0.72, y: 0.04, width: 0.25, height: 0.28 },
  audioOffset: 0,
  audioCtx: null,
  captionStyle: { ...SUBTITLE_PRESETS.mrbeast },
};

let lastActiveWord = -1;

async function ensureAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!studio.audioCtx) {
    studio.audioCtx = new AudioContextClass();
  }
  if (studio.audioCtx.state === 'suspended') {
    try {
      await studio.audioCtx.resume();
    } catch (e) {
      console.warn('AudioContext resume failed:', e);
    }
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
  if (Math.abs(studio.audioOffset || 0) < 0.01) {
    if (v._delayNode && studio.audioCtx) {
      try {
        v._delayNode.delayTime.setTargetAtTime(0, studio.audioCtx.currentTime, 0.02);
      } catch (_) {}
    }
    return;
  }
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
      console.warn('[studio] Web Audio offset set error:', e);
    }
  }
}

export function setAudioOffset(val) {
  const parsed = parseFloat(val);
  const safeNum = Number.isFinite(parsed) ? parsed : 0;
  const num = Math.max(-2.0, Math.min(6.0, Math.round(safeNum * 100) / 100));
  studio.audioOffset = num;

  const sign = num > 0 ? '+' : '';
  const formatted = `${sign}${num.toFixed(2)}s`;

  const valEl = $('#stAudioOffsetVal');
  if (valEl) valEl.textContent = formatted;

  const inputEl = $('#stAudioOffset');
  if (inputEl) {
    inputEl.value = String(num);
    inputEl.style.setProperty('--attr-min', inputEl.min || '-2');
    inputEl.style.setProperty('--attr-max', inputEl.max || '6');
    inputEl.style.setProperty('--control-value', String(num));
    inputEl.setAttribute('aria-valuetext', formatted);
  }

  const modePill = $('#stAudioModePill');
  if (modePill) {
    const usesDelay = Math.abs(num) >= 0.01;
    modePill.textContent = usesDelay ? `DelayNode ${formatted}` : 'Passthrough';
    modePill.style.color = usesDelay ? 'var(--cyan)' : 'var(--text-2)';
  }

  $$('[data-audio-preset]').forEach((btn) => {
    const pv = parseFloat(btn.dataset.audioPreset);
    btn.classList.toggle('is-active', Math.abs(pv - num) < 0.01);
  });

  ensureAudioContext().then((ctx) => {
    const v = studio.video;
    if (v) {
      if (Math.abs(num) >= 0.01) {
        setupAudioDelay(v);
      } else if (v._delayNode && ctx) {
        try {
          v._delayNode.delayTime.setTargetAtTime(0, ctx.currentTime, 0.02);
        } catch (_) {}
      }
    }
  });

  buildTimeline();
  drawFrame();
}

export function pauseStudio() {
  studio.video?.pause();
  studio.camVideo?.pause();
  cancelAnimationFrame(studio.raf);
}

export function playStudio() {
  const v = studio.video;
  if (v && v.paused) {
    v.play().catch(() => {});
  }
}

export function teardownStudioVideos() {
  pauseStudio();
  const list = [studio.video, studio.camVideo, studio.fcVideo, $('#stVideoSingle'), $('#stVideoSplit')];
  list.forEach((v) => {
    if (v) {
      try {
        v.pause();
        v.removeAttribute('src');
        v.load();
      } catch (_) {}
    }
  });
  studio.video = null;
  studio.camVideo = null;
  studio.fcVideo = null;
  studio.videoUrl = null;
  studio.liveId = null;
}

export function openStudio(clipId) {
  const entry = getState().clipIndex?.get(clipId);
  if (!entry) return;
  navigate('studio', () => renderStudio(entry));
}

export function syncCamTransform() {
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
  const coordsEl = $('#fcCoords');
  if (coordsEl) {
    coordsEl.innerHTML = `<span>X:${b.x.toFixed(2)} Y:${b.y.toFixed(2)}</span><span>${Math.round(b.width * 100)}% × ${Math.round(b.height * 100)}%</span>`;
  }
}

function renderHashtagChips() {
  const container = $('#stTags');
  if (!container) return;
  const tags = dedupeHashtags(studio.hashtags);
  studio.hashtags = tags;
  if (!tags.length) {
    container.innerHTML = '<span class="dim">Sem hashtags</span>';
    return;
  }
  container.innerHTML = tags.map((h) => `
    <span class="tag-chip" data-tag="${esc(h)}">
      <span>${esc(h)}</span>
      <button type="button" class="tag-remove" data-remove-tag="${esc(h)}" aria-label="Remover ${esc(h)}">×</button>
    </span>`).join('');
}

function addHashtagFromInput(raw) {
  const incoming = dedupeHashtags(raw);
  if (!incoming.length) return;
  const before = studio.hashtags.length;
  const merged = dedupeHashtags([...studio.hashtags, ...incoming]);
  studio.hashtags = merged;
  renderHashtagChips();
  if (merged.length === before) {
    toast.info('Hashtag já existente', incoming.join(' '));
  }
}

function updateClipDurationReadout() {
  const el = $('#stClipDur');
  if (el) {
    const dur = Math.max(0, (studio.end || 0) - (studio.start || 0));
    el.textContent = `${dur.toFixed(2)}s`;
  }
}

function setDockTab(tabName) {
  studio.activeDockTab = tabName;
  $$('.dock-tab').forEach((btn) => {
    btn.setAttribute('aria-selected', String(btn.dataset.dockTab === tabName));
  });
  $$('.dock-pane').forEach((pane) => {
    pane.hidden = pane.dataset.dockPane !== tabName;
  });
}

function syncSubtitlePresetButtons() {
  $$('[data-sub-preset]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.subPreset === studio.activeSubPreset));
  });
}

export function renderStudio(entry) {
  const root = $('#studioRoot');
  if (!root) return;

  if (!entry && studio.clipId) {
    const existing = getState().clipIndex?.get(studio.clipId);
    if (existing) entry = existing;
  }

  if (!entry) {
    root.innerHTML = `
      <div class="view-inner" style="padding:28px">
        <div class="panel empty">
          <div class="ico">${icon('film', 22)}</div>
          <b>Nenhum corte aberto no Estúdio</b>
          <span>Selecione um momento na Biblioteca para ajustar enquadramento, legendas e sincronia.</span>
          <button type="button" class="btn btn-primary" onclick="navigate('library')">Abrir Biblioteca</button>
        </div>
      </div>`;
    return;
  }

  const { clip, live } = entry;

  // Fast in-place clip switch when sharing the same master VOD
  if ($('#stTrack') && studio.videoUrl === clip.rawVideoUrl) {
    pauseStudio();
    studio.clipId = clip.clipId;
    studio.start = Number(clip.startSec || 0);
    studio.end = Number(clip.endSec || 0);
    studio.words = clip.captions || [];
    studio.hashtags = dedupeHashtags(clip.metadata?.hashtags);
    studio.hasFacecam = Boolean(clip.tracking?.has_facecam || clip.tracking?.facecam || clip.tracking?.facecam_box);
    studio.facecamBox = normalizeBox(clip.tracking?.facecam_box || clip.tracking?.facecam);
    lastActiveWord = -1;

    const score = Math.round(clip.viralScore || 0);
    const tb = $('#stToolbarText');
    if (tb) tb.innerHTML = `${esc(live.video_title)} · <span class="mono dim">${esc(clip.clipId)}</span>`;

    const ring = $('#studioRoot .ring');
    if (ring) {
      ring.style.setProperty('--p', Math.min(100, score));
      ring.style.setProperty('--c', tierColor(clip.tier));
      ring.dataset.v = String(score);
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
    renderHashtagChips();

    if ($('#stStart')) $('#stStart').value = studio.start.toFixed(2);
    if ($('#stEnd')) $('#stEnd').value = studio.end.toFixed(2);
    updateClipDurationReadout();

    if ($('#stWhy')) {
      $('#stWhy').innerHTML = clip.metadata?.reasoning
        ? `<b style="color:var(--text-0)">Por que viraliza:</b> ${esc(clip.metadata.reasoning)}`
        : '';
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
    setAudioOffset(clip.audioOffsetSec || 0);

    if ($('#stWords')) {
      $('#stWords').innerHTML = studio.words.map((w, i) => `<button type="button" class="word" data-w="${i}">${esc(w.text)}</button>`).join('') || '<span class="dim">Sem legendas para este corte.</span>';
    }
    if ($('#stWordsCount')) {
      $('#stWordsCount').textContent = `${studio.words.length} palavras`;
    }

    root.querySelectorAll('.mini-clip').forEach((b) => {
      b.setAttribute('aria-current', String(b.dataset.clip === clip.clipId));
    });

    buildTimeline();
    loadEnergy(live.job_id);
    updateStudioRender(clip.clipId);

    if (studio.video) {
      if (Number.isFinite(studio.video.duration) && studio.video.duration > 0) {
        if (studio.start >= studio.video.duration) studio.start = 0;
        if (studio.end > studio.video.duration) studio.end = studio.video.duration;
      }
      try {
        studio.video.currentTime = studio.start;
        if (studio.hasFacecam && studio.camVideo) studio.camVideo.currentTime = studio.start;
        if (studio.fcVideo) studio.fcVideo.currentTime = studio.start + Math.min(2, (studio.end - studio.start) * 0.25);
      } catch (_) {}
    }
    drawFrame();
    return;
  }

  // Full NLE workspace mount
  if (studio.videoUrl && studio.videoUrl !== clip.rawVideoUrl) {
    teardownStudioVideos();
  }
  studio.liveId = live.job_id;
  studio.videoUrl = clip.rawVideoUrl;
  pauseStudio();
  studio.clipId = clip.clipId;
  studio.start = Number(clip.startSec || 0);
  studio.end = Number(clip.endSec || 0);
  studio.words = clip.captions || [];
  studio.hashtags = dedupeHashtags(clip.metadata?.hashtags);
  studio.hasFacecam = Boolean(clip.tracking?.has_facecam || clip.tracking?.facecam || clip.tracking?.facecam_box);
  studio.facecamBox = normalizeBox(clip.tracking?.facecam_box || clip.tracking?.facecam);
  studio.audioOffset = clip.audioOffsetSec || 0;
  lastActiveWord = -1;

  const score = Math.round(clip.viralScore || 0);
  const siblings = [...(live.clips || [])].sort((a, b) => (b.viralScore || 0) - (a.viralScore || 0));
  const clipDur = Math.max(0, studio.end - studio.start).toFixed(2);
  const offsetSign = studio.audioOffset > 0 ? '+' : '';
  const offsetText = `${offsetSign}${studio.audioOffset.toFixed(2)}s`;

  root.innerHTML = `
  <div class="studio-shell">
    <!-- TOP STUDIO BAR -->
    <div class="studio-topbar">
      <button type="button" class="btn btn-sm btn-ghost" onclick="navigate('library')">
        ${icon('back', 14)}<span>Biblioteca</span>
      </button>
      <span class="tier tier-${esc(clip.tier)}" id="stCardTier">${esc(clip.tier)}</span>
      <div class="ring ring-sm" style="--p:${Math.min(100, score)};--c:${tierColor(clip.tier)}" data-v="${score}" aria-label="Viral score ${score}"></div>
      <div class="studio-crumb" id="stToolbarText">${esc(live.video_title)} · <span class="mono dim">${esc(clip.clipId)}</span></div>
      <div class="studio-topbar-actions">
        <button type="button" class="btn btn-sm" id="stSave" title="Salvar alterações no corte (Ctrl+S)">
          ${icon('save', 14)}<span>Salvar</span>
        </button>
        <button type="button" class="btn btn-sm btn-primary" id="stExport">
          ${icon('film', 14)}<span>Renderizar 9:16</span>
        </button>
      </div>
    </div>

    <!-- 3-COLUMN NLE WORKSPACE -->
    <div class="studio-workspace">
      <!-- LEFT DOCK: TRANSCRIPT & SYNC / COPY & TAGS / SIBLINGS -->
      <aside class="studio-dock studio-dock-left" aria-label="Controles de edição">
        <div class="dock-tabs" role="tablist">
          <button type="button" class="dock-tab" role="tab" data-dock-tab="sync" aria-selected="true">Roteiro &amp; Sync</button>
          <button type="button" class="dock-tab" role="tab" data-dock-tab="copy" aria-selected="false">Copy &amp; Tags</button>
          <button type="button" class="dock-tab" role="tab" data-dock-tab="clips" aria-selected="false">Clipes (${siblings.length})</button>
        </div>

        <!-- TAB 1: TRANSCRIPT + KARAOKE + LIVE SYNC -->
        <div class="dock-pane" data-dock-pane="sync">
          <div class="dock-section">
            <div class="dock-section-head">
              <h3>Transcrição interativa</h3>
              <span class="mono" id="stWordsCount">${studio.words.length} palavras</span>
            </div>
            <div class="words" id="stWords">${studio.words.map((w, i) => `<button type="button" class="word" data-w="${i}">${esc(w.text)}</button>`).join('') || '<span class="dim">Sem legendas para este corte.</span>'}</div>
            <small class="dim">Clique para ir ao instante · duplo clique para corrigir palavra</small>
          </div>

          <div class="dock-section">
            <div class="dock-section-head">
              <h3>Estilo de legenda karaokê</h3>
            </div>
            <div class="subtitle-presets">
              <button type="button" class="subtitle-preset-btn" data-sub-preset="mrbeast" aria-pressed="true">
                <span class="preset-swatch" style="background:#FFE600"></span><span>MrBeast</span>
              </button>
              <button type="button" class="subtitle-preset-btn" data-sub-preset="neon" aria-pressed="false">
                <span class="preset-swatch" style="background:#00FFCC"></span><span>Neon</span>
              </button>
              <button type="button" class="subtitle-preset-btn" data-sub-preset="clean" aria-pressed="false">
                <span class="preset-swatch" style="background:#38BDF8"></span><span>Clean</span>
              </button>
              <button type="button" class="subtitle-preset-btn" data-sub-preset="bold" aria-pressed="false">
                <span class="preset-swatch" style="background:#EF4444"></span><span>Bold</span>
              </button>
            </div>
          </div>

          <div class="dock-section">
            <div class="dock-section-head">
              <h3>Live Sync de áudio</h3>
              <span class="mono" id="stAudioModePill">${Math.abs(studio.audioOffset) >= 0.01 ? `DelayNode ${offsetText}` : 'Passthrough'}</span>
            </div>
            <div class="sync-panel">
              <div class="sync-slider-row">
                <button type="button" class="btn btn-xs" id="stAudioMinus" aria-label="Reduzir offset 0.1s">−0.1</button>
                <input type="range" class="sync-slider" id="stAudioOffset" min="-2" max="6" step="0.05" value="${studio.audioOffset}" aria-label="Offset de sincronia de áudio em segundos" aria-valuetext="${offsetText}" />
                <button type="button" class="btn btn-xs" id="stAudioPlus" aria-label="Aumentar offset 0.1s">+0.1</button>
              </div>
              <div class="inline-row" style="justify-content:space-between">
                <span class="mono" id="stAudioOffsetVal" style="font-size:12.5px;font-weight:600">${offsetText}</span>
                <button type="button" class="btn btn-xs btn-ghost" id="stAudioReset">Zerar (0s)</button>
              </div>
              <div class="sync-presets">
                <button type="button" class="btn btn-xs" data-audio-preset="0">0s</button>
                <button type="button" class="btn btn-xs" data-audio-preset="1.5">+1.5s</button>
                <button type="button" class="btn btn-xs" data-audio-preset="2.5">+2.5s</button>
                <button type="button" class="btn btn-xs" data-audio-preset="3.0">+3.0s</button>
              </div>
            </div>
          </div>
        </div>

        <!-- TAB 2: METADATA & HASHTAG EDITOR -->
        <div class="dock-pane" data-dock-pane="copy" hidden>
          <div class="dock-section">
            <label class="field">
              <span>Título do corte</span>
              <input class="input" id="stTitle" value="${esc(clip.metadata?.title || '')}" />
            </label>
            <label class="field">
              <span>Descrição</span>
              <textarea class="input" id="stDesc" rows="3">${esc(clip.metadata?.description || '')}</textarea>
            </label>
          </div>

          <div class="dock-section">
            <div class="dock-section-head">
              <h3>Hashtags (sem duplicação)</h3>
              <button type="button" class="btn btn-xs btn-ghost" id="stCopyPostBtn">${icon('copy', 12)}<span>Copiar post</span></button>
            </div>
            <div class="tag-editor">
              <div class="tags" id="stTags"></div>
              <div class="tag-input-row">
                <input type="text" class="input" id="stTagInput" placeholder="#gaming #clutch (Enter para adicionar)" aria-label="Adicionar hashtag" />
                <button type="button" class="btn btn-sm" id="stAddTagBtn">Adicionar</button>
              </div>
            </div>
          </div>

          <div class="dock-section">
            <div id="stWhy" class="muted" style="font-size:12px">${clip.metadata?.reasoning ? `<b style="color:var(--text-0)">Por que viraliza:</b> ${esc(clip.metadata.reasoning)}` : 'Sem justificativa registrada.'}</div>
          </div>
        </div>

        <!-- TAB 3: SIBLING CLIPS -->
        <div class="dock-pane" data-dock-pane="clips" hidden>
          <div class="mini-clips">
            ${siblings.map((c) => `
              <button type="button" class="mini-clip" data-clip="${esc(c.clipId)}" aria-current="${c.clipId === clip.clipId}">
                <span class="tier tier-${esc(c.tier)}">${esc(c.tier)}</span>
                <span class="t">${esc(c.metadata?.title || c.clipId)}</span>
                <span class="s">${Math.round(c.viralScore || 0)}</span>
              </button>`).join('')}
          </div>
        </div>
      </aside>

      <!-- CENTER STAGE: 9:16 PHONE MOCKUP & TRANSPORT -->
      <div class="studio-stage">
        <div class="phone-mockup">
          <div class="phone-speaker-notch" aria-hidden="true"></div>
          <div class="phone-screen" id="phoneScreen">
            <span class="tier tier-${esc(clip.tier)} phone-badge" id="stPhoneBadge">${esc(clip.tier)}</span>
            <div class="phone-split" id="stSplitWrap" ${studio.hasFacecam ? '' : 'hidden'}>
              <div class="phone-split-top" id="stSplitTop">
                <video id="stCamVideo" muted playsinline preload="auto" crossorigin="anonymous" src="${esc(clip.rawVideoUrl)}"></video>
              </div>
              <div class="phone-split-bot">
                <video id="stVideoSplit" playsinline preload="auto" crossorigin="anonymous" src="${esc(clip.rawVideoUrl)}"></video>
              </div>
            </div>
            <video id="stVideoSingle" playsinline preload="auto" crossorigin="anonymous" src="${esc(clip.rawVideoUrl)}" ${studio.hasFacecam ? 'hidden' : ''}></video>
            <div class="karaoke karaoke-overlay" id="stKaraoke"></div>
            <div class="phone-loading" id="stLoading">Carregando vídeo…</div>
          </div>
        </div>

        <div class="transport">
          <button type="button" class="play-btn" id="stPlay" aria-label="Reproduzir ou pausar">${icon('play', 14)}</button>
          <span class="time" id="stTime">0:00 / 0:00</span>
          <button type="button" class="btn btn-icon btn-ghost btn-xs" id="stLoop" aria-pressed="true" title="Loop automático no corte">${icon('loop', 14)}</button>
          <button type="button" class="btn btn-icon btn-ghost btn-xs" id="stFit" title="Alternar preencher / encaixar">${icon('expand', 14)}</button>
        </div>
      </div>

      <!-- RIGHT DOCK: FACECAM CROP & RENDER DISPATCH -->
      <aside class="studio-dock studio-dock-right" aria-label="Facecam e exportação">
        <div class="dock-section">
          <div class="dock-section-head">
            <h3>${icon('crop', 13)}<span>Enquadramento Facecam</span></h3>
            <label class="switch" style="padding:0;gap:6px">
              <span style="font-size:11.5px">Split</span>
              <input type="checkbox" id="fcEnable" ${studio.hasFacecam ? 'checked' : ''} />
            </label>
          </div>

          <div id="fcEditorBody" style="display:grid;gap:8px" ${studio.hasFacecam ? '' : 'hidden'}>
            <div class="fc-stage" id="fcStage">
              <video id="fcVideo" muted playsinline preload="metadata" crossorigin="anonymous" src="${esc(clip.rawVideoUrl)}"></video>
              <div class="fc-box" id="fcBox"><div class="fc-handle" id="fcHandle"></div></div>
            </div>
            <div class="fc-coords mono" id="fcCoords"></div>
            <div class="fc-presets">
              <button type="button" class="btn btn-xs" data-fc-preset="tl" title="Topo Esquerda">TL</button>
              <button type="button" class="btn btn-xs" data-fc-preset="tr" title="Topo Direita">TR</button>
              <button type="button" class="btn btn-xs" data-fc-preset="bl" title="Base Esquerda">BL</button>
              <button type="button" class="btn btn-xs" data-fc-preset="br" title="Base Direita">BR</button>
            </div>
            <div class="range-row">
              <button type="button" class="btn btn-sm" id="fcSaveClip">Salvar corte</button>
              <button type="button" class="btn btn-sm btn-primary" id="fcSaveLive" title="Aplicar posição em todos os cortes desta live">Aplicar na live</button>
            </div>
          </div>
        </div>

        <div class="dock-section">
          <div class="dock-section-head">
            <h3>Opções de render 1080×1920</h3>
            <span class="mono">FFmpeg</span>
          </div>
          <label class="switch"><span>Fundo desfocado (blur)</span><input type="checkbox" id="optBlur" checked /></label>
          <label class="switch"><span>Normalizar áudio (−14 LUFS)</span><input type="checkbox" id="optNorm" checked /></label>
          <label class="switch"><span>Queimar legendas karaokê</span><input type="checkbox" id="optCaps" checked /></label>
          <div id="stRender"></div>
          <button type="button" class="btn btn-ghost btn-sm" onclick="navigate('exports')">Abrir Exportações</button>
        </div>
      </aside>
    </div>

    <!-- BOTTOM FULL-WIDTH TIMELINE DOCK -->
    <div class="studio-timeline-dock">
      <div class="tl-controls-bar">
        <div class="tl-trim-group">
          <label for="stStart">Início</label>
          <button type="button" class="btn btn-xs" data-nudge="start:-0.5" aria-label="Início −0,5s">−0.5</button>
          <input class="input" id="stStart" type="number" step="0.01" min="0" value="${studio.start.toFixed(2)}" />
          <button type="button" class="btn btn-xs" data-nudge="start:0.5" aria-label="Início +0,5s">+0.5</button>
        </div>

        <div class="tl-trim-group">
          <label for="stEnd">Fim</label>
          <button type="button" class="btn btn-xs" data-nudge="end:-0.5" aria-label="Fim −0,5s">−0.5</button>
          <input class="input" id="stEnd" type="number" step="0.01" min="0" value="${studio.end.toFixed(2)}" />
          <button type="button" class="btn btn-xs" data-nudge="end:0.5" aria-label="Fim +0,5s">+0.5</button>
        </div>

        <div class="tl-dur-badge mono">Duração: <b id="stClipDur" style="color:var(--text-0)">${clipDur}s</b></div>
      </div>

      <div class="timeline">
        <div class="tl-ruler" id="stRuler"></div>
        <div class="tl-track" id="stTrack" role="slider" aria-label="Linha do tempo do corte" tabindex="0">
          <div class="tl-energy" id="stEnergy"></div>
          <div id="stTlWords"></div>
          <div class="tl-head" id="stHead"></div>
        </div>
      </div>
    </div>
  </div>`;

  // Restore active dock tab & preset states
  setDockTab(studio.activeDockTab || 'sync');
  syncSubtitlePresetButtons();
  renderHashtagChips();

  // Dock tabs switcher
  root.querySelectorAll('.dock-tab').forEach((btn) => {
    btn.addEventListener('click', () => setDockTab(btn.dataset.dockTab));
  });

  // Wire video elements
  const vSingle = $('#stVideoSingle');
  const vSplit = $('#stVideoSplit');
  const vCam = $('#stCamVideo');
  const vFc = $('#fcVideo');

  studio.video = studio.hasFacecam ? vSplit : vSingle;
  studio.camVideo = vCam;
  studio.fcVideo = vFc;
  syncCamTransform();

  const wireMasterVideo = (v) => {
    if (!v) return;
    v.addEventListener('loadedmetadata', () => {
      if (v !== studio.video) return;
      if (Number.isFinite(v.duration) && v.duration > 0) {
        if (studio.start >= v.duration) {
          studio.start = 0;
          studio.end = v.duration;
          if ($('#stStart')) $('#stStart').value = '0.00';
          if ($('#stEnd')) $('#stEnd').value = v.duration.toFixed(2);
          updateClipDurationReadout();
          buildTimeline();
        } else if (studio.end > v.duration) {
          studio.end = v.duration;
          if ($('#stEnd')) $('#stEnd').value = v.duration.toFixed(2);
          updateClipDurationReadout();
          buildTimeline();
        }
      }
      try {
        v.currentTime = studio.start;
        if (studio.hasFacecam && vCam) vCam.currentTime = studio.start;
        if (vFc) vFc.currentTime = studio.start + Math.min(2, (studio.end - studio.start) * 0.25);
      } catch (_) {}
    });
    v.addEventListener('loadeddata', () => { if (v === studio.video && $('#stLoading')) $('#stLoading').hidden = true; });
    v.addEventListener('canplay', () => { if (v === studio.video && $('#stLoading')) $('#stLoading').hidden = true; });
    v.addEventListener('waiting', () => {
      if (v === studio.video && $('#stLoading')) {
        $('#stLoading').hidden = false;
        $('#stLoading').textContent = 'Buscando trecho…';
      }
    });
    v.addEventListener('playing', () => { if (v === studio.video && $('#stLoading')) $('#stLoading').hidden = true; });
    v.addEventListener('error', () => {
      if (v === studio.video && $('#stLoading')) {
        $('#stLoading').hidden = false;
        $('#stLoading').textContent = 'Não foi possível carregar o vídeo fonte.';
      }
    });
    v.addEventListener('play', () => {
      if (v !== studio.video) return;
      if ($('#stLoading')) $('#stLoading').hidden = true;
      if ($('#stPlay')) $('#stPlay').innerHTML = icon('pause', 14);
      setupAudioDelay(v);
      if (studio.hasFacecam && vCam) {
        vCam.currentTime = v.currentTime;
        vCam.play().catch(() => {});
      }
      tick();
    });
    v.addEventListener('pause', () => {
      if (v !== studio.video) return;
      if ($('#stPlay')) $('#stPlay').innerHTML = icon('play', 14);
      if (vCam) vCam.pause();
      cancelAnimationFrame(studio.raf);
      drawFrame();
    });
    v.addEventListener('seeked', () => {
      if (v !== studio.video) return;
      if ($('#stLoading')) $('#stLoading').hidden = true;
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
      v.play().catch((err) => {
        toast.err('Erro ao reproduzir vídeo', err?.message || 'Formato não suportado pelo navegador');
      });
    } else {
      v.pause();
    }
  };

  $('#stPlay')?.addEventListener('click', togglePlay);
  $('#phoneScreen')?.addEventListener('click', togglePlay);

  const stLoopBtn = $('#stLoop');
  if (stLoopBtn) {
    stLoopBtn.setAttribute('aria-pressed', String(studio.loop));
    stLoopBtn.onclick = (e) => {
      studio.loop = !studio.loop;
      e.currentTarget.setAttribute('aria-pressed', String(studio.loop));
    };
  }

  $('#stFit')?.addEventListener('click', () => {
    studio.fit = studio.fit === 'cover' ? 'contain' : 'cover';
    if (vSingle) vSingle.className = studio.fit === 'contain' ? 'contain' : '';
    if (vSplit) vSplit.className = studio.fit === 'contain' ? 'contain' : '';
  });

  // Facecam toggle & pointer drag/resize with [0..1] clamping
  $('#fcEnable')?.addEventListener('change', (e) => {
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
      const startX = e.clientX;
      const startY = e.clientY;
      const orig = { ...studio.facecamBox };
      const onMove = (ev) => {
        const dx = (ev.clientX - startX) / rect.width;
        const dy = (ev.clientY - startY) / rect.height;
        if (isResize) {
          studio.facecamBox.width = Math.min(1 - orig.x, Math.max(0.1, orig.width + dx));
          studio.facecamBox.height = Math.min(1 - orig.y, Math.max(0.1, orig.height + dy));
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

  root.querySelectorAll('[data-fc-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.fcPreset;
      const w = 0.30;
      const h = 0.30;
      const m = 0.02;
      if (p === 'tl' || p === 'top_left') studio.facecamBox = { x: m, y: m, width: w, height: h };
      if (p === 'tr' || p === 'top_right') studio.facecamBox = { x: 1 - w - m, y: m, width: w, height: h };
      if (p === 'bl') studio.facecamBox = { x: m, y: 1 - h - m, width: w, height: h };
      if (p === 'br') studio.facecamBox = { x: 1 - w - m, y: 1 - h - m, width: w, height: h };
      syncCamTransform();
    });
  });

  root.querySelectorAll('[data-sub-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.subPreset;
      const preset = SUBTITLE_PRESETS[key];
      if (preset) {
        studio.activeSubPreset = key;
        studio.captionStyle = { ...studio.captionStyle, ...preset };
        syncSubtitlePresetButtons();
        lastActiveWord = -1;
        drawFrame();
        toast.ok(`Legenda ${preset.name || key.toUpperCase()}`, 'Estilo aplicado ao preview e ao render.');
      }
    });
  });

  $('#fcSaveClip')?.addEventListener('click', saveClip);
  $('#fcSaveLive')?.addEventListener('click', async () => {
    try {
      const jobId = live?.job_id || live?.jobId || clip.jobId || clip.job_id;
      if (!jobId) throw new Error('ID da live não encontrado');
      const res = await api(`/api/lives/${encodeURIComponent(jobId)}/facecam`, {
        method: 'PATCH',
        body: studio.facecamBox,
      });
      const state = getState();
      for (const [, item] of state.clipIndex || []) {
        if (item.live?.job_id === jobId || item.live?.jobId === jobId || item.clip?.jobId === jobId) {
          item.clip.tracking = item.clip.tracking || {};
          item.clip.tracking.has_facecam = studio.hasFacecam;
          item.clip.tracking.layout_type = studio.hasFacecam ? 'split_gameplay_facecam' : 'standard';
          item.clip.tracking.facecam = { ...studio.facecamBox };
          item.clip.tracking.facecam_box = { ...studio.facecamBox };
        }
      }
      toast.ok('Facecam aplicada na live', `${res.updated_clips || 0} cortes atualizados.`);
      await loadLives();
    } catch (err) {
      toast.err('Falha ao aplicar Facecam', err.message);
    }
  });

  // Hashtag interactive editor
  $('#stTags')?.addEventListener('click', (e) => {
    const rmBtn = e.target.closest('[data-remove-tag]');
    if (!rmBtn) return;
    const tag = rmBtn.dataset.removeTag;
    studio.hashtags = studio.hashtags.filter((t) => t.toLowerCase() !== String(tag).toLowerCase());
    renderHashtagChips();
  });

  const tagInput = $('#stTagInput');
  tagInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (tagInput.value.trim()) {
        addHashtagFromInput(tagInput.value);
        tagInput.value = '';
      }
    } else if (e.key === 'Backspace' && !tagInput.value && studio.hashtags.length) {
      studio.hashtags.pop();
      renderHashtagChips();
    }
  });

  $('#stAddTagBtn')?.addEventListener('click', () => {
    if (tagInput?.value.trim()) {
      addHashtagFromInput(tagInput.value);
      tagInput.value = '';
      tagInput.focus();
    }
  });

  $('#stCopyPostBtn')?.addEventListener('click', () => copyClipPost(studio.clipId));

  // Timeline scrubbing & keyboard shortcuts
  const track = $('#stTrack');
  if (track) {
    const seekFromX = (x) => {
      const r = track.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (x - r.left) / r.width));
      const t = studio.start + p * (studio.end - studio.start);
      if (studio.video) studio.video.currentTime = t;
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
      if (!v) return;
      if (e.key === 'ArrowRight') v.currentTime = Math.min(studio.end, v.currentTime + 1);
      if (e.key === 'ArrowLeft') v.currentTime = Math.max(studio.start, v.currentTime - 1);
      if (e.key === ' ') {
        e.preventDefault();
        $('#stPlay')?.click();
      }
    });
  }

  // Transcript word seek & inline word edit
  const stWords = $('#stWords');
  if (stWords) {
    stWords.addEventListener('click', (e) => {
      const b = e.target.closest('[data-w]');
      if (!b) return;
      const w = studio.words[+b.dataset.w];
      if (w && studio.video) studio.video.currentTime = studio.start + w.start;
    });

    stWords.addEventListener('dblclick', (e) => {
      const b = e.target.closest('[data-w]');
      if (!b) return;
      const idx = +b.dataset.w;
      const w = studio.words[idx];
      if (!w) return;
      const currentText = w.text || '';
      const newText = prompt('Editar palavra da legenda:', currentText);
      if (newText !== null && newText.trim() !== '' && newText.trim() !== currentText) {
        w.text = newText.trim();
        b.textContent = w.text;
        lastActiveWord = -1;
        drawFrame();
        toast.ok('Legenda alterada', `"${w.text}" — salve para persistir.`);
      }
    });
  }

  // Trim & nudge (step="0.01")
  const syncRange = () => {
    studio.start = Math.max(0, parseFloat($('#stStart')?.value) || 0);
    studio.end = Math.max(studio.start + 0.1, parseFloat($('#stEnd')?.value) || studio.start + 1);
    updateClipDurationReadout();
    buildTimeline();
    drawFrame();
  };

  $('#stStart')?.addEventListener('change', syncRange);
  $('#stEnd')?.addEventListener('change', syncRange);

  root.querySelectorAll('[data-nudge]').forEach((b) => {
    b.addEventListener('click', () => {
      const [k, d] = b.dataset.nudge.split(':');
      const inp = k === 'start' ? $('#stStart') : $('#stEnd');
      if (inp) {
        inp.value = Math.max(0, (parseFloat(inp.value) || 0) + parseFloat(d)).toFixed(2);
        syncRange();
        if (studio.video) {
          studio.video.currentTime = k === 'start' ? studio.start : Math.max(studio.start, studio.end - 2);
        }
      }
    });
  });

  $('#stSave')?.addEventListener('click', saveClip);
  $('#stExport')?.addEventListener('click', exportClip);

  root.querySelectorAll('.mini-clip').forEach((b) => {
    b.addEventListener('click', () => {
      const nextEntry = getState().clipIndex?.get(b.dataset.clip);
      if (nextEntry) renderStudio(nextEntry);
    });
  });

  // Live Sync audio slider & controls
  const audioSlider = $('#stAudioOffset');
  if (audioSlider) {
    audioSlider.addEventListener('input', (e) => setAudioOffset(e.target.value));
    $('#stAudioMinus')?.addEventListener('click', () => setAudioOffset((studio.audioOffset || 0) - 0.1));
    $('#stAudioPlus')?.addEventListener('click', () => setAudioOffset((studio.audioOffset || 0) + 0.1));
    $('#stAudioReset')?.addEventListener('click', () => setAudioOffset(0));
    root.querySelectorAll('[data-audio-preset]').forEach((btn) => {
      btn.addEventListener('click', () => setAudioOffset(parseFloat(btn.dataset.audioPreset)));
    });
  }

  setAudioOffset(studio.audioOffset);
  buildTimeline();
  loadEnergy(live.job_id);
  updateStudioRender(clip.clipId);
  drawFrame();
}

export function buildTimeline() {
  const dur = Math.max(0.1, studio.end - studio.start);
  const marks = 6;
  const ruler = $('#stRuler');
  if (ruler) {
    ruler.innerHTML = Array.from({ length: marks + 1 }, (_, i) => `<span>${fmtTime((dur / marks) * i)}</span>`).join('');
  }
  const clip = getState().clipIndex?.get(studio.clipId)?.clip;
  const audioOffset = studio.audioOffset || 0;
  const offset = ((clip?.startSec ?? studio.start) - studio.start) + audioOffset;
  const tlWords = $('#stTlWords');
  if (tlWords) {
    tlWords.innerHTML = studio.words.map((w, i) => {
      const s = w.start + offset;
      const e = w.end + offset;
      if (e < 0 || s > dur) return '';
      return `<div class="tl-word" data-tw="${i}" style="left:${(s / dur) * 100}%;width:${Math.max(0.6, ((e - s) / dur) * 100)}%">${esc(w.text)}</div>`;
    }).join('');
  }
  renderEnergy();
}

async function loadEnergy(jobId) {
  const state = getState();
  if (!jobId || state.energyCache?.has(jobId)) {
    renderEnergy();
    return;
  }
  state.energyCache?.set(jobId, null);
  try {
    const job = await api('/api/jobs/' + encodeURIComponent(jobId));
    state.energyCache?.set(jobId, job?.audio_energy_map || null);
  } catch (_) {}
  renderEnergy();
}

function renderEnergy() {
  const el = $('#stEnergy');
  if (!el) return;
  const state = getState();
  const live = state.clipIndex?.get(studio.clipId)?.live;
  const map = live && state.energyCache?.get(live.job_id);
  if (!map?.points?.length) {
    el.innerHTML = '';
    return;
  }
  const pts = map.points.filter((p) => p.time >= studio.start && p.time <= studio.end);
  const bins = 90;
  const out = new Array(bins).fill(0);
  for (const p of pts) {
    const i = Math.min(bins - 1, Math.floor(((p.time - studio.start) / (studio.end - studio.start)) * bins));
    out[i] = Math.max(out[i], p.rms);
  }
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

export function drawFrame() {
  const v = studio.video;
  const head = $('#stHead');
  if (!v || !head) return;
  const dur = Math.max(0.1, studio.end - studio.start);
  const rel = v.currentTime - studio.start;
  head.style.left = Math.min(100, Math.max(0, (rel / dur) * 100)) + '%';

  const stTime = $('#stTime');
  if (stTime) {
    stTime.textContent = `${fmtTime(Math.max(0, rel))} / ${fmtTime(dur)}`;
  }

  const clip = getState().clipIndex?.get(studio.clipId)?.clip;
  const audioOffset = studio.audioOffset || 0;
  const t = (v.currentTime - (clip?.startSec ?? studio.start)) - audioOffset;
  const words = studio.words;
  let idx = words.findIndex((w) => t >= w.start && t < w.end);
  if (idx === -1) {
    const next = words.findIndex((w) => w.start > t);
    idx = next > 0 && t - words[next - 1].end < 0.6 ? next - 1 : -1;
  }

  const caps = $('#optCaps')?.checked !== false;
  if (idx !== lastActiveWord) {
    lastActiveWord = idx;
    const k = $('#stKaraoke');
    if (k) {
      if (idx < 0 || !caps) {
        k.innerHTML = '';
      } else {
        const style = studio.captionStyle || {};
        if (style.fontFamily) k.style.fontFamily = style.fontFamily;
        if (style.highlightColor) k.style.setProperty('--gold', style.highlightColor);
        if (style.primaryColor) k.style.color = style.primaryColor;
        const blockStart = Math.floor(idx / 3) * 3;
        k.innerHTML = words
          .slice(blockStart, blockStart + 3)
          .map((w, i) => `<span class="${blockStart + i === idx ? 'on' : ''}">${esc(w.text)}</span>`)
          .join('');
      }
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
          if (wRect.bottom > cRect.bottom || wRect.top < cRect.top) {
            wordsEl.scrollTop += (wRect.top - cRect.top) - (cRect.height / 2) + (wRect.height / 2);
          }
        }
      }
      $(`#stTlWords [data-tw="${idx}"]`)?.classList.add('on');
    }
  }
}

export async function saveClip() {
  const id = studio.clipId;
  if (!id) return;
  const state = getState();
  const clip = state.clipIndex?.get(id)?.clip;
  const tracking = {
    ...(clip?.tracking || { layout_type: 'standard', track_points: [] }),
    has_facecam: studio.hasFacecam,
    layout_type: studio.hasFacecam ? 'split_gameplay_facecam' : 'standard',
    facecam_box: studio.hasFacecam ? studio.facecamBox : null,
    facecam: studio.hasFacecam ? studio.facecamBox : null,
  };
  const cleanTags = dedupeHashtags(studio.hashtags);
  const body = {
    title: $('#stTitle')?.value || '',
    description: $('#stDesc')?.value || '',
    hashtags: cleanTags,
    startSec: studio.start,
    endSec: studio.end,
    audioOffsetSec: studio.audioOffset || 0,
    tracking,
    captions: studio.words,
  };
  try {
    await api('/api/clips/' + encodeURIComponent(id), { method: 'PATCH', body });
    toast.ok('Corte salvo', 'Metadados, hashtags e Facecam gravados no PostgreSQL.');
    await loadLives();
    const entry = getState().clipIndex?.get(id);
    if (entry) renderStudio(entry);
  } catch (e) {
    toast.err('Erro ao salvar', e.message);
  }
}

export async function exportClip() {
  const id = studio.clipId;
  if (!id) return;
  const state = getState();
  const clip = state.clipIndex?.get(id)?.clip;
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
    useBlurBg: Boolean($('#optBlur')?.checked),
    audioNormalize: Boolean($('#optNorm')?.checked),
    captionStyle: studio.captionStyle,
    tracking,
    captions: $('#optCaps')?.checked !== false ? (studio.words || []) : [{ text: ' ', start: 0, end: 0.01 }],
  };

  const renders = new Map(state.renders);
  renders.set(id, { pct: 1, msg: 'Enfileirando no go-niceclip-render…', status: 'QUEUED', ts: Date.now(), log: ['Enfileirando no go-niceclip-render…'] });
  setState({ renders });
  updateStudioRender(id);

  const clipTitleStr = clip?.metadata?.title || id;
  pushFeedItem({ kind: 'render', id, msg: `Render solicitado: ${clipTitleStr}` });

  try {
    await api(`/api/clips/${encodeURIComponent(id)}/render?async=true`, { method: 'POST', body });
  } catch (e) {
    const currentRenders = new Map(getState().renders);
    const r = currentRenders.get(id) || { log: [] };
    r.status = 'FAILED';
    r.msg = e.message;
    r.log.push(e.message);
    currentRenders.set(id, r);
    setState({ renders: currentRenders });
    updateStudioRender(id);
    toast.err('Não foi possível renderizar', e.message, 8000);
  }
}

export function updateStudioRender(clipId) {
  if (clipId !== studio.clipId) return;
  const box = $('#stRender');
  if (!box) return;
  const state = getState();
  const r = state.renders?.get(clipId);
  const mine = (state.exports || []).filter((x) => x.filename?.includes(clipId.replace(/[^a-zA-Z0-9_-]/g, '_'))).slice(0, 1)[0];
  const btn = $('#stExport');

  if (!r) {
    if (btn) btn.disabled = false;
    box.innerHTML = mine
      ? exportResult(mine, 'Última exportação')
      : '<div class="muted" style="font-size:12px">O render roda em segundo plano — acompanhe aqui ou em Exportações.</div>';
    return;
  }

  const done = (r.pct ?? 0) >= 100;
  const failed = r.status === 'FAILED';
  if (btn) btn.disabled = !done && !failed;
  box.innerHTML = `
    <div class="render-box">
      <div class="top"><span>${failed ? 'Falhou' : done ? 'Concluído' : 'Renderizando…'}</span><b class="mono">${Math.round(r.pct || 0)}%</b></div>
      <progress max="100" value="${Math.round(r.pct || 0)}" class="${failed ? 'err' : done ? 'ok' : ''}" aria-label="Progresso do render"></progress>
      <div class="render-log">${(r.log || []).slice(-8).map((l) => `<span>› ${esc(l)}</span>`).join('')}</div>
    </div>
    ${done && mine ? `<div style="margin-top:8px">${exportResult(mine, 'Resultado')}</div>` : ''}`;
}

function exportResult(x, label) {
  const clipId = studio.clipId || '';
  const downloadUrl = x.downloadUrl?.startsWith('http') ? x.downloadUrl : `${API}${x.downloadUrl}`;
  return `
    <div class="result">
      <div class="muted mono" style="font-size:11.5px">${label} · ${x.fileSizeMb || '—'} MB</div>
      <video controls preload="metadata" src="${esc(downloadUrl)}"></video>
      <div class="inline-row">
        <a class="btn btn-sm btn-primary" href="${esc(downloadUrl)}" download>${icon('down', 13)}<span>Baixar MP4</span></a>
        <button type="button" class="btn btn-sm" onclick="copyClipPost('${esc(clipId)}')">${icon('copy', 13)}<span>Copiar post</span></button>
      </div>
    </div>`;
}

export function copyClipPost(clipId) {
  const cId = clipId || studio.clipId;
  const entry = getState().clipIndex?.get(cId);
  const clip = entry?.clip;
  const title = $('#stTitle')?.value || clip?.metadata?.title || 'Momento destaque da live';
  const tagsSource = cId === studio.clipId && studio.hashtags.length ? studio.hashtags : (clip?.metadata?.hashtags || ['#shorts', '#viral', '#gaming']);
  const tags = dedupeHashtags(tagsSource).join(' ');
  const text = `${title}\n\n${tags}`;
  const copyDone = () => toast.ok('Post copiado', 'Título e hashtags na área de transferência.');
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(copyDone).catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
  toast.ok('Post copiado', 'Título e hashtags na área de transferência.');
}

export function initStudio() {
  window.copyClipPost = copyClipPost;
  window.openStudio = openStudio;

  window.addEventListener('niceclip:render-progress', (e) => {
    if (e.detail?.clipId) {
      updateStudioRender(e.detail.clipId);
    }
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && getState().view === 'studio' && studio.clipId) {
      e.preventDefault();
      saveClip();
    }
  });
}
