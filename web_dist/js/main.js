/**
 * NiceClip Studio v4.4 - Core Application Bootloader
 *
 * @module main
 */

import { API, DEFAULT_CONFIG } from './config.js';
import { $, fmtClock } from './utils.js';
import { getState, setState, subscribe } from './state.js';
import { api } from './api.js';
import { initWebSocket } from './ws.js';
import { initRouter, navigate, registerView } from './router.js';
import { toast } from './ui/toast.js';
import { initSettingsModal, initOnboardingModal, openOnboarding } from './ui/modal.js';
import { setupLazyPreviews, teardownAllPreviews } from './ui/player.js';

import { initOverview, renderOverview, renderServiceDots } from './views/overview.js';
import { initLibrary, renderLibrary } from './views/library.js';
import { initStudio, renderStudio, teardownStudioVideos, openStudio } from './views/studio.js';
import { initExports, renderExports, loadExports } from './views/exports.js';
import { initSettings, renderSettings } from './views/settings.js';
import { initSystem, renderSystem } from './views/system.js';

window.navigate = navigate;
window.openStudio = openStudio;

function initClock() {
  const clockEl = $('#clock');
  if (!clockEl) return;
  const update = () => {
    clockEl.textContent = fmtClock();
  };
  update();
  setInterval(update, 1000);
}

function initShellInteractions() {
  // Mobile Sidebar Drawer
  const mobileBtn = $('#mobileNavBtn');
  const sidebar = $('#sidebar');
  const backdrop = $('#sidebarBackdrop');

  const toggleDrawer = (forceOpen) => {
    if (!sidebar) return;
    const isOpen = typeof forceOpen === 'boolean' ? forceOpen : !sidebar.classList.contains('is-open');
    sidebar.classList.toggle('is-open', isOpen);
    if (backdrop) backdrop.hidden = !isOpen;
    if (mobileBtn) mobileBtn.setAttribute('aria-expanded', String(isOpen));
  };

  mobileBtn?.addEventListener('click', () => toggleDrawer());
  backdrop?.addEventListener('click', () => toggleDrawer(false));

  // Cluster Health Popover
  const clusterBtn = $('#clusterHealthBtn');
  const clusterPanel = $('#clusterHealthPanel');
  if (clusterBtn && clusterPanel) {
    clusterBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = clusterPanel.hidden;
      clusterPanel.hidden = !willOpen;
      clusterBtn.setAttribute('aria-expanded', String(willOpen));
    });

    document.addEventListener('click', (e) => {
      if (!clusterPanel.hidden && !e.target.closest('.sidebar-foot')) {
        clusterPanel.hidden = true;
        clusterBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // Keep sidebar nav counters synced globally
  const syncNavCounts = () => {
    const s = getState();
    const clipsCount = s.clipIndex?.size || 0;
    const exportsCount = s.exports?.length || 0;
    const navClips = $('#navClips');
    if (navClips) navClips.textContent = String(clipsCount);
    const navExports = $('#navExports');
    if (navExports) navExports.textContent = String(exportsCount);
  };

  subscribe('lives', syncNavCounts);
  subscribe('clipIndex', syncNavCounts);
  subscribe('exports', syncNavCounts);
}

async function loadInitialState() {
  try {
    const [cfg, lives, exportsData, snapshot] = await Promise.all([
      api('/api/config').catch(() => null),
      api('/api/lives').catch(() => []),
      api('/api/exports').catch(() => []),
      api('/api/system/pipeline').catch(() => null),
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
        for (const clip of live.clips || []) {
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
    toast.err('Erro de conexão', 'Não foi possível carregar os dados iniciais do gateway.');
  }
}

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

async function boot() {
  console.info(`[NiceClip Studio v4.4] Booting · Gateway: ${API}`);

  initClock();
  initShellInteractions();
  initSettingsModal();
  initOnboardingModal();
  setupLazyPreviews(document);

  initOverview();
  initLibrary();
  initStudio();
  initExports();
  initSettings();
  initSystem();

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

  await loadInitialState();
  renderServiceDots();

  initRouter({ defaultView: 'overview' });
  initWebSocket();
  initBackgroundPolling();

  const state = getState();
  if (!state.config?.onboarding_completed) {
    openOnboarding(1);
  }
}

window.addEventListener('unhandledrejection', (event) => {
  console.warn('[unhandledrejection]', event.reason);
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
