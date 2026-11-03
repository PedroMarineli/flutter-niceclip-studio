/**
 * NiceClip Studio v4.2 - Toast Notification System
 * Accessible, floating alert manager rendering into #toasts.
 * 
 * @module ui/toast
 */

import { esc } from '../utils.js';

const TOAST_ICONS = {
  ok: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
  err: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  warn: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  info: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>'
};

/**
 * Ensures the #toasts container exists in the DOM.
 * @returns {HTMLElement} The toast container element.
 */
function getToastContainer() {
  let container = document.getElementById('toasts');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toasts';
    container.className = 'toasts';
    container.setAttribute('role', 'status');
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }
  return container;
}

/**
 * Displays a self-dismissing, accessible toast notification.
 * 
 * @param {'ok'|'err'|'info'|'warn'} kind - Alert classification.
 * @param {string} title - Short headline text.
 * @param {string} [msg=''] - Optional descriptive body text.
 * @param {number} [ms=5000] - Duration in milliseconds before auto-dismissal.
 * @returns {{ el: HTMLElement, dismiss: () => void }} Toast controller handle.
 */
export function toast(kind = 'info', title = '', msg = '', ms = 5000) {
  const container = getToastContainer();
  const el = document.createElement('div');
  
  const normalizedKind = (kind in TOAST_ICONS) ? kind : 'info';
  el.className = `toast ${normalizedKind}`;
  el.setAttribute('role', normalizedKind === 'err' || normalizedKind === 'warn' ? 'alert' : 'status');

  const iconSvg = TOAST_ICONS[normalizedKind] || TOAST_ICONS.info;
  const safeTitle = esc(title);
  const safeMsg = msg ? `<p>${esc(msg)}</p>` : '';

  el.innerHTML = `
    <div class="ti">${iconSvg}</div>
    <div class="toast-body">
      <b>${safeTitle}</b>${safeMsg}
    </div>
  `;

  let dismissed = false;
  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    el.classList.add('out');
    setTimeout(() => {
      if (el.parentNode) el.remove();
    }, 300);
  };

  // Click to dismiss immediately
  el.addEventListener('click', dismiss);
  el.style.cursor = 'pointer';

  container.appendChild(el);

  if (ms > 0) {
    setTimeout(dismiss, ms);
  }

  return { el, dismiss };
}

// Convenience helper methods
toast.ok = (title, msg = '', ms = 5000) => toast('ok', title, msg, ms);
toast.err = (title, msg = '', ms = 5000) => toast('err', title, msg, ms);
toast.info = (title, msg = '', ms = 5000) => toast('info', title, msg, ms);
toast.warn = (title, msg = '', ms = 5000) => toast('warn', title, msg, ms);

export default toast;
