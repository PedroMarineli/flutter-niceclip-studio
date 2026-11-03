/**
 * NiceClip Studio v4.2 - Lazy Video Preview Controller (Permanent Bug 4 Resolution)
 * 
 * Prevents HTTP Range socket pool exhaustion and scroll freeze by:
 * 1. Rendering lightweight placeholders (viral score ring / poster / play icon) instead of active videos.
 * 2. Mounting <video> with preload="none" only upon hovered debounce (180ms) or click.
 * 3. Enforcing single-active-video playback across the entire application viewport.
 * 4. Completely closing sockets and releasing hardware decoders on mouseleave/blur:
 *    `video.pause(); video.removeAttribute('src'); video.src = ''; video.load(); video.remove();`
 * 
 * @module ui/player
 */

import { $, $$, esc } from '../utils.js';

/** @type {HTMLElement|null} Active container currently previewing video */
let currentActiveWrap = null;

/** @type {number|null} Timeout ID for hover debounce */
let hoverTimer = null;

/**
 * Maps clip tier letter (S, A, B) to design system CSS color variable.
 * @param {string} [tier='B'] 
 * @returns {string}
 */
export function getTierColor(tier = 'B') {
  const t = String(tier).toUpperCase();
  if (t === 'S') return 'var(--cyan)';
  if (t === 'A') return 'var(--green)';
  return 'var(--violet)';
}

/**
 * Renders a lightweight placeholder for a library clip card.
 * Does NOT instantiate any video tags or initiate network requests.
 * 
 * @param {object} clip - Clip metadata object with startSec, endSec, viralScore, tier, clipId.
 * @param {string} vidUrl - Base video stream URL (without range fragments).
 * @param {string} [customTierColor] - Optional explicit CSS color override.
 * @returns {string} HTML string representing the preview container.
 */
export function renderClipPreview(clip, vidUrl, customTierColor) {
  const score = Math.round(clip.viralScore || 0);
  const start = clip.startSec || 0;
  const end = clip.endSec || 0;
  const duration = Math.round(clip.durationSec || (end - start));
  const tierColor = customTierColor || getTierColor(clip.tier);

  return `
    <div class="card-preview-wrap lazy-preview"
         data-video-url="${esc(vidUrl)}"
         data-start="${start.toFixed(2)}"
         data-end="${end.toFixed(2)}"
         data-clip-id="${esc(clip.clipId)}"
         aria-label="Pré-visualizar corte ${score} pontos">
      <div class="lazy-placeholder">
        <div class="preview-ring-wrap">
          <div class="ring" style="--p:${Math.min(100, score)};--c:${tierColor}" data-v="${score}" aria-label="Score ${score}"></div>
          <div class="preview-play-icon" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
          </div>
        </div>
        <div class="preview-meta-pill">
          <span class="preview-dur">${duration}s</span>
          <span class="preview-action-hint">Passar mouse</span>
        </div>
      </div>
    </div>
  `;
}

/**
 * Renders a lightweight placeholder for an exports gallery card.
 * 
 * @param {object} exportItem - Exported video item with downloadUrl, filename, resolution.
 * @returns {string} HTML string representing the export preview container.
 */
export function renderExportPreview(exportItem) {
  return `
    <div class="card-preview-wrap lazy-preview export-preview"
         data-video-url="${esc(exportItem.downloadUrl)}"
         data-export-id="${esc(exportItem.filename || '')}"
         aria-label="Pré-visualizar vídeo exportado">
      <div class="lazy-placeholder">
        <div class="preview-play-icon" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
        </div>
        <div class="preview-meta-pill">
          <span class="preview-badge">1080x1920 (9:16)</span>
        </div>
      </div>
    </div>
  `;
}

/**
 * Attaches media stream to a lazy preview container and begins looped playback.
 * 
 * @param {HTMLElement} wrap - Target .lazy-preview container.
 */
export function attachPreview(wrap) {
  if (!wrap || wrap === currentActiveWrap) return;

  // Single-active policy: Tear down previously playing card video immediately
  if (currentActiveWrap) {
    detachPreview(currentActiveWrap);
  }

  const rawUrl = wrap.dataset.videoUrl;
  if (!rawUrl) return;

  const start = parseFloat(wrap.dataset.start) || 0;
  const end = parseFloat(wrap.dataset.end) || 0;

  // Build fragmented stream URL only when start/end bounds are specified
  const mediaUrl = end > start
    ? `${rawUrl}#t=${start.toFixed(2)},${end.toFixed(2)}`
    : rawUrl;

  const video = document.createElement('video');
  video.className = 'card-preview-video active-preview';
  video.playsInline = true;
  video.muted = true;
  video.preload = 'none';
  video.crossOrigin = 'anonymous';

  // Loop bounded playback within the slice
  const loopListener = () => {
    if (end > start && video.currentTime >= end) {
      video.currentTime = start;
    }
  };
  video.addEventListener('timeupdate', loopListener);

  // Set src and initiate playback
  video.src = mediaUrl;
  wrap.classList.add('is-previewing');
  wrap.appendChild(video);

  video.play().catch((err) => {
    // Autoplay policy or abort exceptions are non-fatal for previews
    if (err.name !== 'AbortError') {
      console.debug('[player] Preview playback suppressed:', err);
    }
  });

  currentActiveWrap = wrap;
}

/**
 * Completely releases video element, aborting HTTP 206 range requests and freeing sockets.
 * 
 * @param {HTMLElement} wrap - Target .lazy-preview container.
 */
export function detachPreview(wrap) {
  if (!wrap) return;

  const video = wrap.querySelector('video');
  if (video) {
    try {
      video.pause();
      video.removeAttribute('src');
      video.src = '';
      // W3C HTML5 media standard to abort underlying network socket connections
      video.load();
    } catch (e) {
      // Ignore teardown edge cases
    }
    video.remove();
  }

  wrap.classList.remove('is-previewing');

  if (currentActiveWrap === wrap) {
    currentActiveWrap = null;
  }
}

/**
 * Tears down all active previews in the document.
 * Crucial lifecycle cleanup hook when navigating between router tabs.
 */
export function teardownAllPreviews() {
  if (hoverTimer) {
    clearTimeout(hoverTimer);
    hoverTimer = null;
  }

  if (currentActiveWrap) {
    detachPreview(currentActiveWrap);
  }

  // Safety sweep for any unmanaged video tags left in lazy preview containers
  const leftoverVideos = document.querySelectorAll('.lazy-preview video');
  leftoverVideos.forEach((v) => {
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
 * Initializes delegated event listeners for lazy video previews on a root container.
 * 
 * @param {HTMLElement|Document} [root=document] - Root container (e.g. document or #lives).
 */
export function setupLazyPreviews(root = document) {
  // Clear any existing timer on mouse enter
  root.addEventListener('pointerenter', (e) => {
    const wrap = e.target.closest?.('.lazy-preview');
    if (!wrap) return;

    if (hoverTimer) clearTimeout(hoverTimer);
    // 180ms debounce avoids opening range requests when user scrolls past cards
    hoverTimer = setTimeout(() => {
      attachPreview(wrap);
    }, 180);
  }, true);

  // Release range requests immediately when pointer leaves card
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

  // Click on placeholder immediately plays without waiting for hover debounce
  root.addEventListener('click', (e) => {
    const wrap = e.target.closest?.('.lazy-preview');
    if (wrap && !wrap.classList.contains('is-previewing')) {
      if (hoverTimer) clearTimeout(hoverTimer);
      attachPreview(wrap);
    }
  });

  // Handle visibility / window blur changes to immediately close connections
  window.addEventListener('blur', () => {
    teardownAllPreviews();
  });
}
