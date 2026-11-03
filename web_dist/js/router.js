/**
 * =====================================================================
 * NiceClip Studio — Safe Tab Navigation Router (ES Module)
 * File: web_dist/js/router.js
 * =====================================================================
 */
import { VIEW_META, STEP_MAP } from './config.js';
import { getState, setState } from './state.js';

/**
 * Registry of view lifecycle hooks: viewName -> { onEnter, onLeave }
 */
const viewRegistry = new Map();

/**
 * Set of global route change listener callbacks: (newView, oldView) => void
 */
const routeListeners = new Set();

let currentView = 'overview';

/**
 * Register lifecycle hooks for a view.
 *
 * @param {string} viewName - One of: 'overview', 'library', 'studio', 'exports', 'settings', 'system'
 * @param {Object} hooks - Lifecycle hooks.
 * @param {Function} [hooks.onEnter] - Called when the view becomes active.
 * @param {Function} [hooks.onLeave] - Called when navigating away from the view.
 */
export function registerView(viewName, hooks = {}) {
  viewRegistry.set(viewName, hooks);
}

/**
 * Register a global route change listener.
 *
 * @param {Function} callback - (newView, oldView) => void
 * @returns {Function} Unsubscribe function.
 */
export function onRouteChange(callback) {
  routeListeners.add(callback);
  return () => routeListeners.delete(callback);
}

/**
 * Get current active view name.
 * @returns {string}
 */
export function getCurrentView() {
  return currentView;
}

/**
 * Update the 4-step stepper bar indicators.
 *
 * @param {string} view - Target view name.
 */
export function updateStepper(view) {
  const curStep = STEP_MAP[view] || 1;
  const stepButtons = document.querySelectorAll('.step-btn, .step');

  stepButtons.forEach((b) => {
    const stepNum = Number(b.dataset.step);
    if (!stepNum) return;

    if (stepNum === curStep) {
      b.classList.add('active');
    } else {
      b.classList.remove('active');
    }

    if (stepNum < curStep) {
      b.classList.add('completed');
    } else {
      b.classList.remove('completed');
    }
  });
}

/**
 * Safely update DOM elements and visibility during view transition.
 * Permanently resolves Bug 1 by ensuring null-safe access to #viewTitle and #viewSub.
 *
 * @param {string} view - View name.
 */
function applyViewDOM(view) {
  // Update state store
  setState({ view });

  // Update navigation buttons active state (aria-current)
  document.querySelectorAll('.nav-btn').forEach((b) => {
    if (b.dataset.view === view) {
      b.setAttribute('aria-current', 'page');
    } else {
      b.removeAttribute('aria-current');
    }
  });

  // Update guided stepper
  updateStepper(view);

  // Toggle view visibility using native HTML 'hidden' attribute
  document.querySelectorAll('.view').forEach((v) => {
    const isTarget = v.id === `view-${view}`;
    v.hidden = !isTarget;
  });

  // Defensive, null-safe topbar header updates (Permanently fixes Bug 1!)
  const meta = VIEW_META[view] || ['NiceClip Studio', ''];
  const titleEl = document.getElementById('viewTitle');
  if (titleEl) {
    titleEl.textContent = meta[0];
  }
  const subEl = document.getElementById('viewSub');
  if (subEl) {
    subEl.textContent = meta[1];
  }

  // Update URL hash without causing page jump or unwanted scrolling
  if (location.hash !== `#${view}`) {
    history.replaceState(null, '', `#${view}`);
  }
}

/**
 * Navigate to a specific view with optional lifecycle transitions and after-hook.
 *
 * @param {string} view - View to navigate to ('overview', 'library', 'studio', 'exports', 'settings', 'system').
 * @param {Function} [after] - Optional callback executed after DOM update and view mount.
 */
export function navigate(view, after) {
  if (!VIEW_META[view]) {
    console.warn(`[router] Unknown view "${view}", ignoring.`);
    return;
  }

  const previousView = currentView;

  // Execute onLeave hook of previous view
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

    // Execute onEnter hook of new view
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

    // Notify global route listeners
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

  // Support View Transitions API when available and user has no prefers-reduced-motion
  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  if (!document.startViewTransition || prefersReduced) {
    commitTransition();
    focusTarget();
    return Promise.resolve();
  } else {
    try {
      const transition = document.startViewTransition(() => {
        commitTransition();
      });
      // Suppress unhandled AbortError when rapid tab navigation interrupts a running transition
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
}

/**
 * Initialize the router: binds event listeners to navigation buttons,
 * steppers, popstate, and activates the initial route based on URL hash.
 *
 * @param {Object} [options={}] - Config options.
 * @param {string} [options.defaultView='overview'] - Fallback view.
 */
export function initRouter(options = {}) {
  const defaultView = options.defaultView || 'overview';

  // Bind clicks on navigation buttons in sidebar
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const targetView = btn.dataset.view;
      if (targetView) {
        navigate(targetView);
      }
    });
  });

  // Bind clicks on stepper buttons
  const STEP_TO_VIEW = { 1: 'overview', 2: 'library', 3: 'studio', 4: 'exports' };
  document.querySelectorAll('.step-btn, .step').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const stepNum = Number(btn.dataset.step);
      const targetView = STEP_TO_VIEW[stepNum];
      if (targetView) {
        navigate(targetView);
      }
    });
  });

  // Handle browser back/forward buttons
  window.addEventListener('popstate', () => {
    const hash = location.hash.replace(/^#/, '');
    if (hash && VIEW_META[hash] && hash !== currentView) {
      navigate(hash);
    }
  });

  // Determine initial view from location hash or default
  const initialHash = location.hash.replace(/^#/, '').toLowerCase();
  const startView = VIEW_META[initialHash] ? initialHash : defaultView;

  navigate(startView);
}
