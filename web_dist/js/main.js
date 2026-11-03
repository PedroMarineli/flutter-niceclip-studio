/**
 * NiceClip Studio v4.2 - Core Application Bootloader
 * 
 * Orchestrates ES module initialization, reactive state hydration,
 * WebSocket lifecycle, router activation, and global listeners.
 * 
 * @module main
 */

import { API, DEFAULT_CONFIG } from './config.js';
import { $, fmtClock } from './utils.js';
import { getState, setState } from './state.js';
import { api } from './api.js';
import { initWebSocket } from './ws.js';
import { initRouter, navigate, registerView } from './router.js';
import { toast } from './ui/toast.js';
import { initSettingsModal, initOnboardingModal, openOnboarding } from './ui/modal.js';
import { setupLazyPreviews, teardownAllPreviews } from './ui/player.js';

// Modular Views
import { initOverview, renderOverview } from './views/overview.js';
import { initLibrary, renderLibrary } from './views/library.js';
import { initStudio, renderStudio, teardownStudioVideos, openStudio } from './views/studio.js';
import { initExports, renderExports, loadExports } from './views/exports.js';
import { initSettings, renderSettings } from './views/settings.js';
import { initSystem, renderSystem } from './views/system.js';

// Expose navigation to global window for inline onclick attributes in HTML
window.navigate = navigate;
window.openStudio = openStudio;

/**
 * Initializes the header clock timer.
 */
function initClock() {
  const clockEl = $('#clock');
  if (!clockEl) return;
  const update = () => {
    clockEl.textContent = fmtClock();
  };
  update();
  setInterval(update, 1000);
}

/**
 * Fetches initial data from the gateway and hydrates the reactive state store.
 */
async function loadInitialState() {
  try {
    const [cfg, lives, exportsData, snapshot] = await Promise.all([
      api('/api/config').catch((err) => {
        console.warn('[main] Config fetch fallback:', err);
        return null;
      }),
      api('/api/lives').catch((err) => {
        console.warn('[main] Lives fetch fallback:', err);
        return [];
      }),
      api('/api/exports').catch((err) => {
        console.warn('[main] Exports fetch fallback:', err);
        return [];
      }),
      api('/api/system/pipeline').catch((err) => {
        console.warn('[main] Pipeline fetch fallback:', err);
        return null;
      }),
    ]);

    const patch = { gatewayOk: true };

    if (cfg) {
      const mergedConfig = {
        onboarding_completed: Boolean(cfg.onboarding_completed),
        llm: { ...DEFAULT_CONFIG.llm, ...(cfg.llm || {}) },
        whisper: { ...DEFAULT_CONFIG.whisper, ...(cfg.whisper || {}) },
        ingest: { ...DEFAULT_CONFIG.ingest, ...(cfg.ingest || {}) },
        curator: { ...DEFAULT_CONFIG.curator, ...(cfg.curator || {}) },
        studio: { ...DEFAULT_CONFIG.studio, ...(cfg.studio || {}) },
        youtube_cookies_path: cfg.youtube_cookies_path || null,
      };

      const rawRes = String(mergedConfig.ingest?.max_resolution || '1080p');
      mergedConfig.ingest.max_resolution = rawRes.endsWith('p') ? rawRes : `${rawRes}p`;

      if (mergedConfig.llm.provider === 'ollama' && !mergedConfig.onboarding_completed && !mergedConfig.llm.gemini_api_key) {
        mergedConfig.llm.provider = 'gemini';
      }

      patch.config = mergedConfig;
    }

    if (Array.isArray(lives)) {
      patch.lives = lives;
      const clipIndex = new Map();
      for (const live of lives) {
        for (const clip of (live.clips || [])) {
          clipIndex.set(clip.clipId, { clip, live });
        }
      }
      patch.clipIndex = clipIndex;
    }

    if (Array.isArray(exportsData)) {
      patch.exports = exportsData;
    }

    if (snapshot) {
      patch.snapshot = snapshot;
    }

    setState(patch);
  } catch (err) {
    console.error('[main] State initialization failure:', err);
    toast.err('Erro de Conexão', 'Não foi possível carregar os dados iniciais do gateway.');
  }
}

/**
 * Periodically polls the gateway pipeline status for live node metrics.
 */
function initBackgroundPolling() {
  setInterval(async () => {
    try {
      const snapshot = await api('/api/system/pipeline');
      if (snapshot) {
        setState({ snapshot, gatewayOk: true });
      }
    } catch (_) {
      setState({ gatewayOk: false });
    }
  }, 3000);
}

/**
 * Main application bootloader entry point.
 */
async function boot() {
  console.info(`[NiceClip Studio v4.2] Booting modular ES application · Gateway: ${API}`);

  // 1. Initialize topbar clock
  initClock();

  // 2. Initialize UI controllers & modal listeners
  initSettingsModal();
  initOnboardingModal();

  // 3. Initialize lazy video preview listener (Bug 4 fix)
  setupLazyPreviews(document);

  // 4. Initialize views event listeners
  initOverview();
  initLibrary();
  initStudio();
  initExports();
  initSettings();
  initSystem();

  // 5. Register view lifecycle hooks with router
  registerView('overview', {
    onEnter: () => renderOverview(),
  });
  registerView('library', {
    onEnter: () => renderLibrary(),
    onLeave: teardownAllPreviews,
  });
  registerView('studio', {
    onEnter: () => renderStudio(),
    onLeave: () => {
      teardownStudioVideos();
      teardownAllPreviews();
    },
  });
  registerView('exports', {
    onEnter: () => {
      loadExports();
      renderExports();
    },
    onLeave: teardownAllPreviews,
  });
  registerView('settings', {
    onEnter: () => renderSettings(),
  });
  registerView('system', {
    onEnter: () => renderSystem(),
  });

  // 6. Hydrate initial state from backend
  await loadInitialState();

  // 7. Initialize tab navigation router (binds buttons, hash history, and initial route)
  initRouter({ defaultView: 'overview' });

  // 8. Connect real-time WebSocket events hub
  initWebSocket();

  // 9. Start periodic background polling for pipeline metrics
  initBackgroundPolling();

  // 10. Prompt initial setup wizard if first-time user
  const state = getState();
  if (!state.config?.onboarding_completed) {
    openOnboarding(1);
  }
}

// Global unhandled promise rejection logging
window.addEventListener('unhandledrejection', (event) => {
  console.warn('[unhandledrejection]', event.reason);
});

// Boot upon DOMContentLoaded or immediately if already loaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
