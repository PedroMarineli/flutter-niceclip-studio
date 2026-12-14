/**
 * NiceClip Studio v4.4 - Safe Tab Navigation Router & Responsive Drawer Control
 * File: web_dist/js/router.js
 */
import { VIEW_META, STEP_MAP } from './config.js';
import { setState } from './state.js';

const viewRegistry = new Map();
const routeListeners = new Set();
let currentView = 'overview';

export function registerView(viewName, hooks = {}) {
  viewRegistry.set(viewName, hooks);
}

export function onRouteChange(callback) {
  routeListeners.add(callback);
  return () => routeListeners.delete(callback);
}

export function getCurrentView() {
  return currentView;
}

export function updateStepper(view) {
  const curStep = STEP_MAP[view] || 1;
  document.querySelectorAll('.step-btn, .step').forEach((b) => {
    const stepNum = Number(b.dataset.step);
    if (!stepNum) return;
    b.classList.toggle('active', stepNum === curStep);
    b.classList.toggle('completed', stepNum < curStep);
  });
}

function closeMobileSidebar() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  const navBtn = document.getElementById('mobileNavBtn');
  sidebar?.classList.remove('is-open');
  if (backdrop) backdrop.hidden = true;
  if (navBtn) navBtn.setAttribute('aria-expanded', 'false');
}

function applyViewDOM(view) {
  setState({ view });

  document.querySelectorAll('.nav-btn').forEach((b) => {
    if (b.dataset.view === view) {
      b.setAttribute('aria-current', 'page');
    } else {
      b.removeAttribute('aria-current');
    }
  });

  updateStepper(view);

  document.querySelectorAll('.view').forEach((v) => {
    v.hidden = v.id !== `view-${view}`;
  });

  const meta = VIEW_META[view] || ['NiceClip Studio', ''];
  const titleEl = document.getElementById('viewTitle');
  if (titleEl) {
    titleEl.textContent = meta[0];
  }
  const subEl = document.getElementById('viewSub');
  if (subEl) {
    subEl.textContent = meta[1];
  }

  if (location.hash !== `#${view}`) {
    history.replaceState(null, '', `#${view}`);
  }
}

export function navigate(view, after) {
  if (!VIEW_META[view]) {
    console.warn(`[router] Unknown view "${view}", ignoring.`);
    return Promise.resolve();
  }

  closeMobileSidebar();
  const previousView = currentView;

  if (previousView && previousView !== view) {
    const prevHooks = viewRegistry.get(previousView);
    if (prevHooks?.onLeave) {
      try {
        prevHooks.onLeave();
      } catch (err) {
        console.error(`[router] Error in onLeave for "${previousView}":`, err);
      }
    }
    window.dispatchEvent(new CustomEvent('niceclip:view-leave', { detail: { view: previousView } }));
  }

  const commitTransition = () => {
    currentView = view;
    applyViewDOM(view);

    const newHooks = viewRegistry.get(view);
    if (newHooks?.onEnter) {
      try {
        newHooks.onEnter();
      } catch (err) {
        console.error(`[router] Error in onEnter for "${view}":`, err);
      }
    }

    if (typeof after === 'function') {
      try {
        after();
      } catch (err) {
        console.error('[router] Error in after callback:', err);
      }
    }

    routeListeners.forEach((fn) => {
      try {
        fn(view, previousView);
      } catch (err) {
        console.error('[router] Error in route listener:', err);
      }
    });

    window.dispatchEvent(new CustomEvent('niceclip:view-enter', { detail: { view, previousView } }));
  };

  const focusTarget = () => {
    const viewSection = document.getElementById(`view-${view}`);
    if (viewSection) {
      viewSection.focus({ preventScroll: true });
    }
  };

  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  if (!document.startViewTransition || prefersReduced) {
    commitTransition();
    focusTarget();
    return Promise.resolve();
  }

  try {
    const transition = document.startViewTransition(() => {
      commitTransition();
    });
    transition.ready?.catch?.(() => {});
    transition.finished?.catch?.(() => {});
    return (transition.updateCallbackDone || Promise.resolve())
      .catch(() => {})
      .finally(focusTarget);
  } catch (_) {
    commitTransition();
    focusTarget();
    return Promise.resolve();
  }
}

export function initRouter(options = {}) {
  const defaultView = options.defaultView || 'overview';

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const targetView = btn.dataset.view;
      if (targetView) navigate(targetView);
    });
  });

  const STEP_TO_VIEW = { 1: 'overview', 2: 'library', 3: 'studio', 4: 'exports' };
  document.querySelectorAll('.step-btn, .step').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const stepNum = Number(btn.dataset.step);
      const targetView = STEP_TO_VIEW[stepNum];
      if (targetView) navigate(targetView);
    });
  });

  window.addEventListener('popstate', () => {
    const hash = location.hash.replace(/^#/, '');
    if (hash && VIEW_META[hash] && hash !== currentView) {
      navigate(hash);
    }
  });

  const initialHash = location.hash.replace(/^#/, '').toLowerCase();
  const startView = VIEW_META[initialHash] ? initialHash : defaultView;
  navigate(startView);
}
