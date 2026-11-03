/**
 * NiceClip Studio v4.2 - Studio 9:16 View Module
 * Visual Facecam reframing, ASS karaoke subtitle editor, split 9:16 preview, and render controls.
 * 
 * Includes Bug 2 Fix: step="0.01" on #stStart and #stEnd inputs to eliminate validity.stepMismatch
 * Includes Bug 3 Fix: dedupeHashtags on clip tags and viral post clipboard
 * 
 * @module views/studio
 */

import { API, SUBTITLE_PRESETS, FACECAM_PRESETS } from '../config.js';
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
  hasFacecam: false,
  facecamBox: { x: 0.72, y: 0.04, width: 0.25, height: 0.28 },
  audioOffset: 0,
  audioCtx: null,
  captionStyle: { fontFamily: 'Montserrat', fontSize: 76, primaryColor: '#FFFFFF', highlightColor: '#FFE600', strokeWidth: 8 },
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
    studio.audioCtx.resume().catch(() => { });
  }
}, { passive: true });

async function setupAudioDelay(v) {
  if (!v) return;
  if (Math.abs(studio.audioOffset || 0) < 0.01) {
    if (v._delayNode && studio.audioCtx) {
      try { v._delayNode.delayTime.setTargetAtTime(0, studio.audioCtx.currentTime, 0.02); } catch (_) { }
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
        try { v._delayNode.delayTime.setTargetAtTime(0, ctx.currentTime, 0.02); } catch (_) { }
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
    v.play().catch(() => { });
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
      } catch { }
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
}

export function renderStudio(entry) {
  const root = $('#studioRoot');
  if (!root) return;

  if (!entry) {
    const currentClipId = studio.clipId;
    if (currentClipId) {
      const existing = getState().clipIndex?.get(currentClipId);
      if (existing) {
        entry = existing;
      }
    }
  }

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
    if ($('#stTags')) {
      const tags = dedupeHashtags(clip.metadata?.hashtags);
      $('#stTags').innerHTML = tags.map((h) => `<span class="tag">${esc(h)}</span>`).join('') || '<span class="dim">—</span>';
    }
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
  const uniqueTags = dedupeHashtags(clip.metadata?.hashtags);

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
          <div class="field"><span>Hashtags</span><div class="tags" id="stTags">${uniqueTags.map((h) => `<span class="tag">${esc(h)}</span>`).join('') || '<span class="dim">—</span>'}</div></div>
          <div class="range-row">
            <label class="field"><span>Início (s)</span><div class="num">
              <button class="btn btn-icon btn-sm" data-nudge="start:-0.5" aria-label="Início −0,5s">−</button>
              <input class="input" id="stStart" type="number" step="0.01" min="0" value="${clip.startSec.toFixed(2)}" />
              <button class="btn btn-icon btn-sm" data-nudge="start:0.5" aria-label="Início +0,5s">+</button></div></label>
            <label class="field"><span>Fim (s)</span><div class="num">
              <button class="btn btn-icon btn-sm" data-nudge="end:-0.5" aria-label="Fim −0,5s">−</button>
              <input class="input" id="stEnd" type="number" step="0.01" min="0" value="${clip.endSec.toFixed(2)}" />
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
    if (!v) return;
    v.addEventListener('loadedmetadata', () => {
      if (v !== studio.video) return;
      if (Number.isFinite(v.duration) && v.duration > 0) {
        if (studio.start >= v.duration) {
          studio.start = 0;
          studio.end = v.duration;
          if ($('#stStart')) $('#stStart').value = '0.00';
          if ($('#stEnd')) $('#stEnd').value = v.duration.toFixed(2);
          buildTimeline();
        } else if (studio.end > v.duration) {
          studio.end = v.duration;
          if ($('#stEnd')) $('#stEnd').value = v.duration.toFixed(2);
          buildTimeline();
        }
      }
      try {
        v.currentTime = studio.start;
        if (studio.hasFacecam && vCam) vCam.currentTime = studio.start;
        if (vFc) vFc.currentTime = studio.start + Math.min(2, (studio.end - studio.start) * 0.25);
      } catch (_) { }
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
      if ($('#stPlay')) $('#stPlay').innerHTML = icon('pause', 16);
      setupAudioDelay(v);
      if (studio.hasFacecam && vCam) { vCam.currentTime = v.currentTime; vCam.play().catch(() => { }); }
      tick();
    });
    v.addEventListener('pause', () => {
      if (v !== studio.video) return;
      if ($('#stPlay')) $('#stPlay').innerHTML = icon('play', 16);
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
        try { v.currentTime = studio.start; } catch (_) { }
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
                toast.err('Erro ao reproduzir vídeo', e2?.message || 'Formato não suportado pelo navegador');
              });
              return;
            } catch (_) { }
          }
          toast.err('Erro ao reproduzir vídeo', err?.message || 'Formato não suportado pelo navegador');
        });
      }
    } else {
      v.pause();
    }
  };

  const stPlayBtn = $('#stPlay');
  if (stPlayBtn) stPlayBtn.onclick = togglePlay;
  const phoneScreen = $('#phoneScreen');
  if (phoneScreen) phoneScreen.addEventListener('click', togglePlay);

  const stLoopBtn = $('#stLoop');
  if (stLoopBtn) {
    stLoopBtn.onclick = (e) => {
      studio.loop = !studio.loop;
      e.currentTarget.setAttribute('aria-pressed', studio.loop);
      e.currentTarget.style.color = studio.loop ? 'var(--violet-2)' : '';
    };
    stLoopBtn.style.color = 'var(--violet-2)';
  }

  const stFitBtn = $('#stFit');
  if (stFitBtn) {
    stFitBtn.onclick = () => {
      studio.fit = studio.fit === 'cover' ? 'contain' : 'cover';
      if (vSingle) vSingle.className = studio.fit === 'contain' ? 'contain' : '';
    };
  }

  // ---- Toggle e Interação do Seletor de Facecam ----
  const fcEnable = $('#fcEnable');
  if (fcEnable) {
    fcEnable.addEventListener('change', (e) => {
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
      } catch (_) { }
      syncCamTransform();
    });
  }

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
      toast.ok(`Legenda: ${key.toUpperCase()}`, `Preset aplicado com destaque ${preset.highlightColor}`);
      drawFrame();
    }
  }));

  const fcSaveClip = $('#fcSaveClip');
  if (fcSaveClip) {
    fcSaveClip.onclick = async () => {
      await saveClip();
    };
  }

  const fcSaveLive = $('#fcSaveLive');
  if (fcSaveLive) {
    fcSaveLive.onclick = async () => {
      try {
        const jobId = live?.job_id || live?.jobId || clip.jobId || clip.job_id;
        if (!jobId) throw new Error('ID da live não encontrado');
        const res = await api(`/api/lives/${encodeURIComponent(jobId)}/facecam`, {
          method: 'PATCH',
          body: studio.facecamBox,
        });
        const state = getState();
        for (const [, entry] of (state.clipIndex || [])) {
          if (entry.live?.job_id === jobId || entry.live?.jobId === jobId || entry.clip?.jobId === jobId) {
            entry.clip.tracking = entry.clip.tracking || {};
            entry.clip.tracking.has_facecam = studio.hasFacecam;
            entry.clip.tracking.layout_type = studio.hasFacecam ? 'split_gameplay_facecam' : 'standard';
            entry.clip.tracking.facecam = { ...studio.facecamBox };
            entry.clip.tracking.facecam_box = { ...studio.facecamBox };
          }
        }
        toast.ok('Facecam aplicada na live inteira!', `${res.updated_clips || 0} cortes atualizados.`);
        await loadLives();
      } catch (err) {
        toast.err('Falha ao aplicar Facecam na live', err.message);
      }
    };
  }

  // ---- Timeline & Busca ----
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
      if (e.key === ' ') { e.preventDefault(); $('#stPlay')?.click(); }
    });
  }

  const stWords = $('#stWords');
  if (stWords) {
    stWords.addEventListener('click', (e) => {
      const b = e.target.closest('[data-w]'); if (!b) return;
      const w = studio.words[+b.dataset.w];
      if (w && studio.video) studio.video.currentTime = studio.start + w.start;
    });

    stWords.addEventListener('dblclick', (e) => {
      const b = e.target.closest('[data-w]'); if (!b) return;
      const idx = +b.dataset.w;
      const w = studio.words[idx];
      if (!w) return;
      const currentText = w.text || '';
      const newText = prompt('Editar palavra da legenda (v4.2):', currentText);
      if (newText !== null && newText.trim() !== '' && newText.trim() !== currentText) {
        w.text = newText.trim();
        b.textContent = w.text;
        toast.ok('Legenda alterada!', `Palavra ajustada para "${w.text}". Clique em "Salvar Corte" para persistir.`);
        drawFrame();
      }
    });
  }

  // ---- Trim com step="0.01" para evitar validity.stepMismatch (Bug 2) ----
  const syncRange = () => {
    studio.start = Math.max(0, parseFloat($('#stStart')?.value) || 0);
    studio.end = Math.max(studio.start + 0.1, parseFloat($('#stEnd')?.value) || studio.start + 1);
    buildTimeline();
    drawFrame();
  };

  const stStart = $('#stStart');
  if (stStart) stStart.addEventListener('change', syncRange);
  const stEnd = $('#stEnd');
  if (stEnd) stEnd.addEventListener('change', syncRange);

  root.querySelectorAll('[data-nudge]').forEach((b) => b.addEventListener('click', () => {
    const [k, d] = b.dataset.nudge.split(':');
    const inp = k === 'start' ? $('#stStart') : $('#stEnd');
    if (inp) {
      inp.value = Math.max(0, (parseFloat(inp.value) || 0) + parseFloat(d)).toFixed(2);
      syncRange();
      if (studio.video) {
        studio.video.currentTime = k === 'start' ? studio.start : Math.max(studio.start, studio.end - 2);
      }
    }
  }));

  const stSave = $('#stSave');
  if (stSave) stSave.onclick = saveClip;
  const stExport = $('#stExport');
  if (stExport) stExport.onclick = exportClip;

  root.querySelectorAll('.mini-clip').forEach((b) => b.addEventListener('click', () => {
    const entry = getState().clipIndex?.get(b.dataset.clip);
    if (entry) renderStudio(entry);
  }));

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
      const s = w.start + offset, e = w.end + offset;
      if (e < 0 || s > dur) return '';
      return `<div class="tl-word" data-tw="${i}" style="left:${(s / dur) * 100}%;width:${Math.max(0.6, ((e - s) / dur) * 100)}%">${esc(w.text)}</div>`;
    }).join('');
  }
  renderEnergy();
}

async function loadEnergy(jobId) {
  const state = getState();
  if (!jobId || state.energyCache?.has(jobId)) { renderEnergy(); return; }
  state.energyCache?.set(jobId, null);
  try {
    const job = await api('/api/jobs/' + encodeURIComponent(jobId));
    state.energyCache?.set(jobId, job?.audio_energy_map || null);
  } catch { }
  renderEnergy();
}

function renderEnergy() {
  const el = $('#stEnergy'); if (!el) return;
  const state = getState();
  const live = state.clipIndex?.get(studio.clipId)?.live;
  const map = live && state.energyCache?.get(live.job_id);
  if (!map?.points?.length) { el.innerHTML = ''; return; }
  const pts = map.points.filter((p) => p.time >= studio.start && p.time <= studio.end);
  const bins = 90, out = new Array(bins).fill(0);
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

let lastActiveWord = -1;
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
      if (idx < 0 || !caps) k.innerHTML = '';
      else {
        const style = studio.captionStyle || {};
        if (style.fontFamily) k.style.fontFamily = style.fontFamily;
        if (style.highlightColor) k.style.setProperty('--gold', style.highlightColor);
        if (style.primaryColor) k.style.color = style.primaryColor;
        const blockStart = Math.floor(idx / 3) * 3;
        k.innerHTML = words.slice(blockStart, blockStart + 3).map((w, i) => `<span class="${blockStart + i === idx ? 'on' : ''}">${esc(w.text)}</span>`).join('');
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
  const body = {
    title: $('#stTitle')?.value || '',
    description: $('#stDesc')?.value || '',
    startSec: studio.start,
    endSec: studio.end,
    audioOffsetSec: studio.audioOffset || 0,
    tracking,
    captions: studio.words,
  };
  try {
    await api('/api/clips/' + encodeURIComponent(id), { method: 'PATCH', body });
    toast.ok('Corte salvo', 'Metadados e enquadramento da Facecam gravados no PostgreSQL');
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
  const box = $('#stRender'); if (!box) return;
  const state = getState();
  const r = state.renders?.get(clipId);
  const mine = (state.exports || []).filter((x) => x.filename?.includes(clipId.replace(/[^a-zA-Z0-9_-]/g, '_'))).slice(0, 1)[0];
  const btn = $('#stExport');
  if (!r) {
    if (btn) btn.disabled = false;
    box.innerHTML = mine ? exportResult(mine, 'Última exportação') : '<div class="muted" style="font-size:12.5px">O render roda em segundo plano — você pode navegar à vontade e acompanhar pelo painel.</div>';
    return;
  }
  const done = (r.pct ?? 0) >= 100, failed = r.status === 'FAILED';
  if (btn) btn.disabled = !done && !failed;
  box.innerHTML = `
    <div class="render-box">
      <div class="top"><span>${failed ? 'Falhou' : done ? 'Concluído' : 'Renderizando…'}</span><b>${Math.round(r.pct || 0)}%</b></div>
      <progress max="100" value="${Math.round(r.pct || 0)}" class="${failed ? 'err' : done ? 'ok' : ''}" aria-label="Progresso do render"></progress>
      <div class="render-log">${(r.log || []).slice(-8).map((l) => `<span>› ${esc(l)}</span>`).join('')}</div>
    </div>
    ${done && mine ? `<div style="margin-top:12px">${exportResult(mine, 'Resultado')}</div>` : ''}`;
}

function exportResult(x, label) {
  const clipId = studio.clipId || '';
  const downloadUrl = x.downloadUrl?.startsWith('http') ? x.downloadUrl : `${API}${x.downloadUrl}`;
  return `
    <div class="result">
      <div class="muted" style="font-size:12px">${label} · ${x.fileSizeMb || '—'} MB</div>
      <video controls preload="metadata" src="${esc(downloadUrl)}"></video>
      <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap">
        <a class="btn btn-sm btn-primary" href="${esc(downloadUrl)}" download>${icon('down', 14)}Baixar MP4</a>
        <button class="btn btn-sm" onclick="copyClipPost('${clipId}')">${icon('star', 14)}Copiar Post Viral</button>
      </div>
    </div>`;
}

export function copyClipPost(clipId) {
  const cId = clipId || studio.clipId;
  const entry = getState().clipIndex?.get(cId);
  const clip = entry?.clip;
  const title = clip?.metadata?.title || $('#stTitle')?.value || 'Momento épico da live!';
  const tags = dedupeHashtags(clip?.metadata?.hashtags || ['#shorts', '#viral', '#gaming', '#twitch', '#clutch']).join(' ');
  const text = `${title}\n\n${tags}`;
  const copyDone = () => toast.ok('Metadados Copiados!', 'Título e hashtags copiados com sucesso.');
  if (navigator.clipboard && navigator.clipboard.writeText) {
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
  toast.ok('Copiado!', 'Título e hashtags na área de transferência.');
}

export function initStudio() {
  window.copyClipPost = copyClipPost;
  window.openStudio = openStudio;

  window.addEventListener('niceclip:render-progress', (e) => {
    if (e.detail?.clipId) {
      updateStudioRender(e.detail.clipId);
    }
  });
}
