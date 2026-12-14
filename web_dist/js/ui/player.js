/**
 * NiceClip Studio v4.4 - Lazy Video Preview Controller + Web Audio Unmute
 *
 * Prevents HTTP Range socket pool exhaustion and scroll freeze by:
 * 1. Rendering lightweight placeholders (viral score ring / play badge) instead of eager <video>.
 * 2. Mounting <video preload="none" crossorigin="anonymous"> only on hover (180ms debounce) or click.
 * 3. Enforcing a strict single-active-preview policy across the viewport.
 * 4. Unlocking audio playback on demand via Web AudioContext (unmute toggle button).
 * 5. Releasing underlying sockets cleanly on pointerleave/navigation/blur.
 *
 * @module ui/player
 */

import { esc, icon } from '../utils.js';

/** @type {HTMLElement|null} */
let currentActiveWrap = null;

/** @type {number|null} */
let hoverTimer = null;

/** @type {AudioContext|null} */
let previewAudioCtx = null;

/** @type {WeakSet<HTMLVideoElement>} */
const wiredAudioVideos = new WeakSet();

/**
 * Ensures a resumed Web AudioContext for preview unmute.
 * @returns {Promise<AudioContext|null>}
 */
async function ensurePreviewAudioContext() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!previewAudioCtx) {
    previewAudioCtx = new Ctx();
  }
  if (previewAudioCtx.state === 'suspended') {
    try {
      await previewAudioCtx.resume();
    } catch (_) {}
  }
  return previewAudioCtx;
}

/**
 * Connects video element to Web AudioContext GainNode so unmuting works cleanly
 * across Chromium/Firefox autoplay policies without double-wiring.
 * @param {HTMLVideoElement} video
 */
async function enablePreviewWebAudio(video) {
  const ctx = await ensurePreviewAudioContext();
  if (!ctx || !video) return;
  if (!wiredAudioVideos.has(video)) {
    try {
      const source = ctx.createMediaElementSource(video);
      const gain = ctx.createGain();
      gain.gain.value = 1.0;
      source.connect(gain);
      gain.connect(ctx.destination);
      wiredAudioVideos.add(video);
    } catch (_) {
      // Fallback gracefully to native video audio if element was already attached
    }
  }
}

/**
 * Maps clip tier letter (S, A, B) to design system CSS color variable.
 * @param {string} [tier='B']
 * @returns {string}
 */
export function getTierColor(tier = 'B') {
  const t = String(tier).toUpperCase();
  if (t === 'S') return 'var(--tier-s, #F59E0B)';
  if (t === 'A') return 'var(--tier-a, #8B5CF6)';
  return 'var(--tier-b, #06B6D4)';
}

/**
 * Renders a lightweight placeholder for a library clip card (0 network requests on idle).
 *
 * @param {object} clip
 * @param {string} vidUrl
 * @param {string} [customTierColor]
 * @returns {string}
 */
export function renderClipPreview(clip, vidUrl, customTierColor) {
  const score = Math.round(clip.viralScore || 0);
  const start = Number(clip.startSec || 0);
  const end = Number(clip.endSec || 0);
  const duration = Math.round(clip.durationSec || Math.max(0, end - start));
  const tierColor = customTierColor || getTierColor(clip.tier);

  return `
    <div class="card-preview-wrap lazy-preview"
         data-video-url="${esc(vidUrl)}"
         data-start="${start.toFixed(2)}"
         data-end="${end.toFixed(2)}"
         data-clip-id="${esc(clip.clipId)}"
         aria-label="Pré-visualizar corte com score ${score}">
      <div class="lazy-placeholder">
        <div class="preview-ring-wrap">
          <div class="ring" style="--p:${Math.min(100, score)};--c:${tierColor}" data-v="${score}" aria-label="Score ${score}"></div>
          <div class="preview-play-icon" aria-hidden="true">${icon('play', 14)}</div>
        </div>
        <div class="preview-meta-pill">
          <span class="preview-dur">${duration}s</span>
          <span class="preview-action-hint">Hover para preview</span>
        </div>
      </div>
      <button type="button"
              class="preview-unmute-btn"
              data-preview-unmute
              aria-pressed="false"
              aria-label="Ativar áudio do preview"
              title="Ativar ou silenciar áudio via Web AudioContext">
        ${icon('volumeOff', 13)}
        <span>Som</span>
      </button>
    </div>
  `;
}

/**
 * Renders a lightweight placeholder for an exports gallery card.
 *
 * @param {object} exportItem
 * @returns {string}
 */
export function renderExportPreview(exportItem) {
  return `
    <div class="card-preview-wrap lazy-preview export-preview"
         data-video-url="${esc(exportItem.downloadUrl)}"
         data-export-id="${esc(exportItem.filename || '')}"
         aria-label="Pré-visualizar vídeo exportado">
      <div class="lazy-placeholder">
        <div class="preview-play-icon" style="opacity:1" aria-hidden="true">${icon('play', 16)}</div>
        <div class="preview-meta-pill">
          <span class="preview-badge">1080×1920 · 9:16</span>
        </div>
      </div>
      <button type="button"
              class="preview-unmute-btn"
              data-preview-unmute
              aria-pressed="false"
              aria-label="Ativar áudio do vídeo"
              title="Ativar ou silenciar áudio via Web AudioContext">
        ${icon('volumeOff', 13)}
        <span>Som</span>
      </button>
    </div>
  `;
}

/**
 * Updates the unmute button visual state inside a preview container.
 * @param {HTMLElement} wrap
 * @param {boolean} unmuted
 */
function updateUnmuteButton(wrap, unmuted) {
  const btn = wrap?.querySelector('[data-preview-unmute]');
  if (!btn) return;
  btn.setAttribute('aria-pressed', String(unmuted));
  btn.setAttribute('aria-label', unmuted ? 'Silenciar áudio do preview' : 'Ativar áudio do preview');
  btn.innerHTML = `${icon(unmuted ? 'volume' : 'volumeOff', 13)}<span>${unmuted ? 'Ativo' : 'Som'}</span>`;
}

/**
 * Attaches media stream to a lazy preview container and begins looped playback.
 *
 * @param {HTMLElement} wrap
 * @param {boolean} [startUnmuted=false]
 */
export function attachPreview(wrap, startUnmuted = false) {
  if (!wrap) return;
  if (wrap === currentActiveWrap) {
    if (startUnmuted) {
      const existing = wrap.querySelector('video');
      if (existing) toggleVideoUnmute(wrap, existing, true);
    }
    return;
  }

  if (currentActiveWrap) {
    detachPreview(currentActiveWrap);
  }

  const rawUrl = wrap.dataset.videoUrl;
  if (!rawUrl) return;

  const start = parseFloat(wrap.dataset.start) || 0;
  const end = parseFloat(wrap.dataset.end) || 0;
  const mediaUrl = end > start ? `${rawUrl}#t=${start.toFixed(2)},${end.toFixed(2)}` : rawUrl;

  const video = document.createElement('video');
  video.className = 'card-preview-video active-preview';
  video.playsInline = true;
  video.muted = !startUnmuted;
  video.preload = 'none';
  video.crossOrigin = 'anonymous';

  video.addEventListener('timeupdate', () => {
    if (end > start && video.currentTime >= end) {
      video.currentTime = start;
    }
  });

  video.src = mediaUrl;
  wrap.classList.add('is-previewing');
  wrap.prepend(video);
  updateUnmuteButton(wrap, startUnmuted);

  if (startUnmuted) {
    enablePreviewWebAudio(video);
  }

  video.play().catch((err) => {
    if (err.name !== 'AbortError') {
      // If unmuted autoplay was blocked, retry muted
      if (!video.muted) {
        video.muted = true;
        updateUnmuteButton(wrap, false);
        video.play().catch(() => {});
      }
    }
  });

  currentActiveWrap = wrap;
}

/**
 * Toggles mute state via Web AudioContext for an active preview video.
 * @param {HTMLElement} wrap
 * @param {HTMLVideoElement} video
 * @param {boolean} [forceUnmute]
 */
async function toggleVideoUnmute(wrap, video, forceUnmute) {
  const nextUnmuted = typeof forceUnmute === 'boolean' ? forceUnmute : video.muted;
  if (nextUnmuted) {
    await enablePreviewWebAudio(video);
    video.muted = false;
    if (video.paused) {
      video.play().catch(() => {});
    }
  } else {
    video.muted = true;
  }
  updateUnmuteButton(wrap, nextUnmuted);
}

/**
 * Completely releases video element, aborting HTTP 206 range requests and freeing sockets.
 *
 * @param {HTMLElement} wrap
 */
export function detachPreview(wrap) {
  if (!wrap) return;

  const video = wrap.querySelector('video');
  if (video) {
    try {
      video.pause();
      video.removeAttribute('src');
      video.src = '';
      video.load();
    } catch (_) {}
    video.remove();
  }

  wrap.classList.remove('is-previewing');
  updateUnmuteButton(wrap, false);

  if (currentActiveWrap === wrap) {
    currentActiveWrap = null;
  }
}

/**
 * Tears down all active previews in the document.
 */
export function teardownAllPreviews() {
  if (hoverTimer) {
    clearTimeout(hoverTimer);
    hoverTimer = null;
  }

  if (currentActiveWrap) {
    detachPreview(currentActiveWrap);
  }

  document.querySelectorAll('.lazy-preview video').forEach((v) => {
    try {
      v.pause();
      v.removeAttribute('src');
      v.src = '';
      v.load();
    } catch (_) {}
    v.remove();
  });
}

/**
 * Initializes delegated event listeners for lazy video previews and Web Audio unmute.
 *
 * @param {HTMLElement|Document} [root=document]
 */
export function setupLazyPreviews(root = document) {
  root.addEventListener('pointerenter', (e) => {
    const wrap = e.target.closest?.('.lazy-preview');
    if (!wrap) return;

    if (hoverTimer) clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => {
      attachPreview(wrap, false);
    }, 180);
  }, true);

  root.addEventListener('pointerleave', (e) => {
    const wrap = e.target.closest?.('.lazy-preview');
    if (!wrap) return;

    if (hoverTimer) {
      clearTimeout(hoverTimer);
      hoverTimer = null;
    }

    if (currentActiveWrap === wrap) {
      detachPreview(wrap);
    }
  }, true);

  root.addEventListener('click', (e) => {
    const unmuteBtn = e.target.closest?.('[data-preview-unmute]');
    if (unmuteBtn) {
      e.preventDefault();
      e.stopPropagation();
      const wrap = unmuteBtn.closest('.lazy-preview');
      if (!wrap) return;
      const video = wrap.querySelector('video');
      if (!video) {
        attachPreview(wrap, true);
      } else {
        toggleVideoUnmute(wrap, video);
      }
      return;
    }

    const wrap = e.target.closest?.('.lazy-preview');
    if (wrap && !wrap.classList.contains('is-previewing')) {
      e.stopPropagation();
      if (hoverTimer) clearTimeout(hoverTimer);
      attachPreview(wrap, false);
    }
  });

  window.addEventListener('blur', () => {
    teardownAllPreviews();
  });
}
