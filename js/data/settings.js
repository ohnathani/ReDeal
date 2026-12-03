/**
 * ReDeal — Account settings with browser cache and Supabase persistence
 *
 * Only preferences that actually do something are stored here. Anything the
 * prototype cannot support is surfaced as "Planned / unavailable" in the UI
 * instead of a fake toggle.
 */

import { getCurrentUser } from './auth.js';
import { getSupabaseClient, isSupabaseConfigured } from './supabase.js';
import { reportSyncError } from './sync.js';

const SETTINGS_KEY = 'redeal_settings';

export const DEFAULT_SETTINGS = Object.freeze({
  motion: 'full', // 'full' | 'reduced' — manual override of animations site-wide
  theme: 'light', // 'light' | 'dark' | 'system'
  notifications: Object.freeze({
    toasts: true,    // master switch for showToast pop-ups
    messages: true,  // toast when a message arrives while the app is open
    // listings / savedItems have no notification events yet — the
    // Settings page shows them as Planned, they are not stored as fake toggles.
  }),
});

let systemThemeQuery = null;
let systemThemeListenerAttached = false;

function deepMerge(defaults, value) {
  if (Array.isArray(defaults) || typeof defaults !== 'object' || defaults === null) {
    return value === undefined ? defaults : value;
  }
  const out = {};
  for (const key of Object.keys(defaults)) {
    out[key] = deepMerge(defaults[key], value?.[key]);
  }
  return out;
}

function getStorageKey(userId) {
  const user = getCurrentUser();
  const id = userId || (user && !user.isDemo ? user.id : null);
  return id ? `${SETTINGS_KEY}_${id}` : SETTINGS_KEY;
}

function persistRemoteSettings(settings) {
  const user = getCurrentUser();
  if (!user || user.isDemo || !isSupabaseConfigured) return;

  getSupabaseClient().from('user_settings').upsert({
    user_id: user.id,
    preferences: settings,
  }, { onConflict: 'user_id' }).then(({ error }) => {
    if (error) throw new Error(error.message);
  }).catch((error) => reportSyncError('Settings', error));
}

export async function hydrateSettings(userId) {
  if (!isSupabaseConfigured) return getSettings();

  const { data, error } = await getSupabaseClient()
    .from('user_settings')
    .select('preferences')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(`Could not load your settings: ${error.message}`);

  const settings = deepMerge(DEFAULT_SETTINGS, data?.preferences || {});
  localStorage.setItem(getStorageKey(userId), JSON.stringify(settings));
  applySettings(settings);
  window.dispatchEvent(new CustomEvent('settings:changed', { detail: { settings } }));
  return settings;
}

/**
 * @returns {Object} current settings merged over defaults
 */
export function getSettings() {
  try {
    const raw = localStorage.getItem(getStorageKey());
    const parsed = raw ? JSON.parse(raw) : {};
    return deepMerge(DEFAULT_SETTINGS, parsed);
  } catch {
    return deepMerge(DEFAULT_SETTINGS, {});
  }
}

/**
 * Merge a patch into the stored settings, persist, apply, and notify.
 * @param {Object} patch - shallow/deep partial settings
 */
export function saveSettings(patch) {
  const next = deepMerge(getSettings(), patch);
  try {
    localStorage.setItem(getStorageKey(), JSON.stringify(next));
  } catch (error) {
    console.error('Could not save settings locally:', error);
    reportSyncError('Settings', error);
  }
  persistRemoteSettings(next);
  applySettings(next);
  window.dispatchEvent(new CustomEvent('settings:changed', { detail: { settings: next } }));
  return next;
}

/** Remove stored settings and re-apply defaults */
export function resetSettings() {
  try {
    localStorage.removeItem(getStorageKey());
  } catch (error) {
    console.error('Could not reset settings locally:', error);
  }
  persistRemoteSettings(DEFAULT_SETTINGS);
  applySettings(DEFAULT_SETTINGS);
  window.dispatchEvent(new CustomEvent('settings:changed', { detail: { settings: getSettings() } }));
  return getSettings();
}

/**
 * Apply settings to the document immediately.
 * `data-motion="reduced"` is handled by the high-specificity override in main.css.
 * @param {Object} [settings]
 */
export function applySettings(settings = getSettings()) {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.motion = settings.motion === 'reduced' ? 'reduced' : 'full';
    const theme = ['light', 'dark', 'system'].includes(settings.theme) ? settings.theme : 'light';
    const applyTheme = () => {
      document.documentElement.dataset.theme = theme === 'dark'
        || (theme === 'system' && Boolean(systemThemeQuery?.matches))
        ? 'dark'
        : 'light';
    };

    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      if (!systemThemeQuery) systemThemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
      if (!systemThemeListenerAttached) {
        systemThemeQuery.addEventListener('change', () => {
          if (getSettings().theme === 'system') applySettings();
        });
        systemThemeListenerAttached = true;
      }
    }

    applyTheme();
  }
}
