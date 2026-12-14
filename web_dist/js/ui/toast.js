/**
 * NiceClip Studio v4.4 - Toast Notification System
 * Interruptible CSS transitions, hover timer pause, and accessible live region.
 *
 * @module ui/toast
 */

import { esc, icon } from '../utils.js';

const TOAST_ICONS = {
  ok: icon('check', 14, 2.2),
  err: icon('x', 14, 2.2),
  warn: icon('alert', 14, 2.2),
  info: icon('info', 14, 2.2),
};

const MAX_VISIBLE_TOASTS = 5;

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
 * @param {'ok'|'err'|'info'|'warn'} kind
 * @param {string} title
 * @param {string} [msg='']
 * @param {number} [ms=5000]
 * @returns {{ el: HTMLElement, dismiss: () => void }}
 */
export function toast(kind = 'info', title = '', msg = '', ms = 5000) {
  const container = getToastContainer();
  const el = document.createElement('div');

  const normalizedKind = kind in TOAST_ICONS ? kind : 'info';
  el.className = `toast ${normalizedKind}`;
  el.setAttribute('role', normalizedKind === 'err' || normalizedKind === 'warn' ? 'alert' : 'status');

  const safeTitle = esc(title);
  const safeMsg = msg ? `<p>${esc(msg)}</p>` : '';

  el.innerHTML = `
    <div class="ti">${TOAST_ICONS[normalizedKind] || TOAST_ICONS.info}</div>
    <div class="toast-body">
      <b>${safeTitle}</b>${safeMsg}
    </div>
  `;

  let dismissed = false;
  let timer = null;
  let remaining = ms;
  let startedAt = Date.now();

  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    if (timer) clearTimeout(timer);
    el.classList.add('out');
    setTimeout(() => {
      if (el.parentNode) el.remove();
    }, 180);
  };

  if (ms > 0) {
    timer = setTimeout(dismiss, remaining);
    el.addEventListener('pointerenter', () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
        remaining = Math.max(800, remaining - (Date.now() - startedAt));
      }
    });
    el.addEventListener('pointerleave', () => {
      if (!dismissed && !timer) {
        startedAt = Date.now();
        timer = setTimeout(dismiss, remaining);
      }
    });
  }

  el.addEventListener('click', dismiss);

  while (container.children.length >= MAX_VISIBLE_TOASTS) {
    container.firstElementChild?.remove();
  }
  container.appendChild(el);

  return { el, dismiss };
}

toast.ok = (title, msg = '', ms = 5000) => toast('ok', title, msg, ms);
toast.err = (title, msg = '', ms = 5000) => toast('err', title, msg, ms);
toast.info = (title, msg = '', ms = 5000) => toast('info', title, msg, ms);
toast.warn = (title, msg = '', ms = 5000) => toast('warn', title, msg, ms);

export default toast;
