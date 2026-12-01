/**
 * ReDeal — Shared Toast Utility
 * Single accessible toast notification (role="status", aria-live="polite").
 * Styles live in css/components.css (.toast / .toast--show).
 */

import { createElement } from './dom.js';
import { getSettings } from '../data/settings.js';

let toastEl = null;
let hideTimer = null;
let removeTimer = null;

/**
 * Show a temporary toast notification. Replaces any visible toast.
 * @param {string} message - Message to show
 * @param {Object} [options]
 * @param {number} [options.duration=3000] - Visible duration in ms
 */
export function showToast(message, { duration = 3000 } = {}) {
  // Respect the user's notification preference (Settings → Notifications)
  if (getSettings().notifications.toasts === false) return;

  // Remove existing toast immediately
  if (toastEl) {
    clearTimeout(hideTimer);
    clearTimeout(removeTimer);
    toastEl.remove();
    toastEl = null;
  }

  toastEl = createElement('div', { class: 'toast', role: 'status', 'aria-live': 'polite' }, message);
  document.body.appendChild(toastEl);

  // Animate in on next frame
  requestAnimationFrame(() => toastEl?.classList.add('toast--show'));

  hideTimer = setTimeout(() => {
    toastEl?.classList.remove('toast--show');
    removeTimer = setTimeout(() => {
      toastEl?.remove();
      toastEl = null;
    }, 300);
  }, duration);
}
