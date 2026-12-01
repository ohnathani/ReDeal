/**
 * ReDeal — User Settings (localStorage prototype)
 *
 * Only preferences that actually do something are stored here. Anything the
 * prototype cannot support is surfaced as "Planned / unavailable" in the UI
 * instead of a fake toggle.
 */

const SETTINGS_KEY = 'redeal_settings';

export const DEFAULT_SETTINGS = Object.freeze({
  motion: 'full', // 'full' | 'reduced' — manual override of animations site-wide
  notifications: Object.freeze({
    toasts: true,    // master switch for showToast pop-ups
    messages: true,  // toast when a (simulated) message reply arrives
    // listings / savedItems have no backend events in the prototype — the
    // Settings page shows them as Planned, they are not stored as fake toggles.
  }),
});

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

/**
 * @returns {Object} current settings merged over defaults
 */
export function getSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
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
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // Storage blocked — settings still apply for this page view
  }
  applySettings(next);
  window.dispatchEvent(new CustomEvent('settings:changed', { detail: { settings: next } }));
  return next;
}

/** Remove stored settings and re-apply defaults */
export function resetSettings() {
  try {
    localStorage.removeItem(SETTINGS_KEY);
  } catch { /* ignore */ }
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
  }
}
