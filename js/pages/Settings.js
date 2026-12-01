/**
 * ReDeal — Settings Page Logic
 *
 * Every control on this page either works (persisted to localStorage via
 * js/data/settings.js and applied immediately) or is honestly marked
 * Planned / Unavailable. Nothing here pretends to do something it doesn't.
 */

import { $ } from '../utils/dom.js';
import { delegate, onReady } from '../utils/events.js';
import { requireAuth } from '../utils/auth-guard.js';
import { getCurrentUser, logout } from '../data/auth.js';
import { getSettings, saveSettings, resetSettings } from '../data/settings.js';
import { initHeader, setCurrentPage } from '../components/Header.js';
import { alert, confirm } from '../components/Modal.js';
import { showToast } from '../utils/toast.js';

let currentUser = requireAuth({ redirectTo: 'settings.html' });

function init() {
  initHeader({});
  setCurrentPage('settings');
  document.title = 'Settings — ReDeal';

  if (!currentUser) {
    showUnauthenticated();
    return;
  }

  $('#settings-content').hidden = false;
  renderAccount();
  syncControls();
  wireControls();

  window.addEventListener('auth:login', handleAuthChange);
  window.addEventListener('auth:logout', handleAuthChange);
  window.addEventListener('auth:restore', handleAuthChange);
}

function handleAuthChange() {
  currentUser = getCurrentUser();
  if (!currentUser) {
    showUnauthenticated();
    return;
  }
  $('#settings-unauthenticated').hidden = true;
  $('#settings-content').hidden = false;
  renderAccount();
  syncControls();
}

function showUnauthenticated() {
  $('#settings-content').hidden = true;
  $('#settings-unauthenticated').hidden = false;
}

function renderAccount() {
  if (!currentUser) return;
  $('#acc-name').textContent = currentUser.name || '—';
  $('#acc-username').textContent = currentUser.username ? `@${currentUser.username}` : 'Not set';
  $('#acc-email').textContent = currentUser.email || '—';

  const time = $('#acc-created-at');
  const date = currentUser.createdAt ? new Date(currentUser.createdAt) : null;
  if (time && date && Number.isFinite(date.getTime())) {
    time.dateTime = date.toISOString();
    time.textContent = new Intl.DateTimeFormat(undefined, {
      year: 'numeric', month: 'long', day: 'numeric',
    }).format(date);
  } else if (time) {
    time.textContent = '—';
  }
}

/** Push current stored settings into the form controls */
function syncControls() {
  const settings = getSettings();
  $('#settings-motion').value = settings.motion === 'reduced' ? 'reduced' : 'full';
  $('#notif-toasts').checked = settings.notifications.toasts !== false;
  $('#notif-messages').checked = settings.notifications.messages !== false;
}

function wireControls() {
  const settings = getSettings();

  delegate(document, '#settings-motion', 'change', (event, el) => {
    saveSettings({ motion: el.value === 'reduced' ? 'reduced' : 'full' });
    showToast(el.value === 'reduced' ? 'Reduced motion enabled' : 'Full motion enabled');
  });

  delegate(document, '#notif-toasts', 'change', (event, el) => {
    saveSettings({ notifications: { ...getSettings().notifications, toasts: el.checked } });
    if (el.checked) showToast('Notification toasts enabled');
  });

  delegate(document, '#notif-messages', 'change', (event, el) => {
    saveSettings({ notifications: { ...getSettings().notifications, messages: el.checked } });
    showToast('Preference saved');
  });

  delegate(document, '#about-btn', 'click', () => alert({
    title: 'About ReDeal',
    message:
      'ReDeal is a student marketplace prototype for buying and selling second-hand items. ' +
      'It is a front-end-only project: all data (account, listings, cart, favorites, messages) ' +
      'lives in your browser\'s localStorage and never leaves this device.',
    confirmLabel: 'Got it',
  }));

  delegate(document, '#help-btn', 'click', () => alert({
    title: 'Help & Support',
    message:
      'Common questions: listings are unique second-hand items (quantity is always 1); your cart ' +
      'and favorites are stored locally in this browser; checkout is not connected to a payment ' +
      'system in this prototype. For anything else, contact the course team — there is no live ' +
      'support channel in this prototype.',
    confirmLabel: 'Got it',
  }));

  delegate(document, '#terms-btn', 'click', () => alert({
    title: 'Terms & Privacy',
    message:
      'Prototype terms: ReDeal stores account credentials in plaintext in localStorage (this is a ' +
      'class project, not a production service — never reuse a real password here). No data is sent ' +
      'to any server, no payment details are collected, and block/report features are unavailable. ' +
      'See ARCHITECTURE.md for details.',
    confirmLabel: 'Got it',
  }));

  delegate(document, '#reset-settings-btn', 'click', async () => {
    const ok = await confirm({
      title: 'Reset settings',
      message: 'Reset all settings (motion, notifications) back to their defaults?',
      confirmLabel: 'Reset',
      cancelLabel: 'Cancel',
      variant: 'primary',
    });
    if (!ok) return;
    resetSettings();
    syncControls();
    showToast('Settings reset to defaults');
  });

  delegate(document, '#logout-btn', 'click', async () => {
    const ok = await confirm({
      title: 'Log Out',
      message: 'Are you sure you want to log out?',
      confirmLabel: 'Log Out',
      cancelLabel: 'Cancel',
      variant: 'secondary',
    });
    if (ok) {
      logout();
      window.location.href = 'index.html';
    }
  });
}

onReady(init);
