/**
 * ReDeal — Favorites Utility
 * Manages favorite products persistence via localStorage (per-user)
 */

import { getCurrentUser } from '../data/auth.js';
import { getSupabaseClient, isSupabaseConfigured } from '../data/supabase.js';
import { reportSyncError } from '../data/sync.js';

const BASE_STORAGE_KEY = 'redeal_favorites';

/**
 * Get the storage key for a specific user
 * @param {string} [userId] - User ID (uses current user from session if not provided)
 * @returns {string} Storage key
 */
function getStorageKey(userId) {
  // If userId not provided, derive from current session
  if (!userId) {
    const user = getCurrentUser();
    if (user) {
      userId = user.id;
    }
  }
  if (userId) {
    return `${BASE_STORAGE_KEY}_${userId}`;
  }
  // Fallback to legacy key for migration
  return BASE_STORAGE_KEY;
}

/**
 * Get all favorite product IDs from localStorage for a user
 * @param {string} [userId] - User ID
 * @returns {Set<string>} Set of product IDs
 */
export function getFavorites(userId) {
  try {
    const key = getStorageKey(userId);
    const stored = localStorage.getItem(key);
    if (stored) {
      return new Set(JSON.parse(stored));
    }
  } catch (e) {
    console.warn('Failed to read favorites from localStorage:', e);
  }
  return new Set();
}

/**
 * Save favorite product IDs to localStorage for a user
 * @param {Set<string>} favorites - Set of product IDs
 * @param {string} [userId] - User ID
 */
export function setFavorites(favorites, userId) {
  try {
    const key = getStorageKey(userId);
    localStorage.setItem(key, JSON.stringify([...favorites]));
  } catch (e) {
    console.warn('Failed to save favorites to localStorage:', e);
  }
}

/**
 * Check if a product is favorited
 * @param {string} id - Product ID
 * @param {string} [userId] - User ID
 * @returns {boolean}
 */
export function isFavorite(id, userId) {
  return getFavorites(userId).has(id);
}

/**
 * Toggle favorite state for a product
 * @param {string} id - Product ID
 * @param {string} [userId] - User ID
 * @returns {boolean} New favorite state
 */
export function toggleFavorite(id, userId) {
  const favorites = getFavorites(userId);
  const newState = !favorites.has(id);

  if (newState) {
    favorites.add(id);
  } else {
    favorites.delete(id);
  }

  setFavorites(favorites, userId);

  const user = getCurrentUser();
  if (user && !user.isDemo && isSupabaseConfigured) {
    const sync = newState
      ? getSupabaseClient().from('favorites').upsert(
        { user_id: user.id, product_id: String(id) },
        { onConflict: 'user_id,product_id' },
      )
      : getSupabaseClient().from('favorites')
        .delete()
        .eq('user_id', user.id)
        .eq('product_id', String(id));
    sync.then(({ error }) => {
      if (error) throw new Error(error.message);
    }).catch((error) => reportSyncError('Favorite', error));
  }

  // Dispatch custom event for UI updates (includes userId for cross-tab sync)
  window.dispatchEvent(new CustomEvent('favorites:changed', {
    detail: { id, isFavorite: newState, userId }
  }));

  return newState;
}

export async function hydrateFavorites(userId) {
  if (!isSupabaseConfigured) return getFavorites(userId);

  const { data, error } = await getSupabaseClient()
    .from('favorites')
    .select('product_id')
    .eq('user_id', userId);
  if (error) throw new Error(`Could not load favorites: ${error.message}`);

  const favorites = new Set(data.map((row) => row.product_id));
  setFavorites(favorites, userId);
  window.dispatchEvent(new CustomEvent('favorites:changed', {
    detail: { userId, hydrated: true },
  }));
  return favorites;
}

/**
 * Initialize favorites from product data (for initial render)
 * @param {Array} products - Product array to update with favorite status
 * @param {string} [userId] - User ID
 */
export function initProductFavorites(products, userId) {
  const favorites = getFavorites(userId);
  products.forEach(product => {
    product.isFavorite = favorites.has(product.id);
  });
}

// Note: legacy-favorites migration lives in js/data/auth.js (migrateLegacyFavorites)
// to avoid a circular import — favorites.js imports auth.js, not the reverse.

// Cross-tab sync: the storage event fires only in OTHER tabs, so re-dispatch
// favorites:changed locally for each id that changed there.
window.addEventListener('storage', (event) => {
  if (!event.key || !event.key.startsWith(`${BASE_STORAGE_KEY}_`)) return;
  const userId = event.key.slice(BASE_STORAGE_KEY.length + 1);
  let prev = [];
  let next = [];
  try { prev = JSON.parse(event.oldValue || '[]'); } catch { prev = []; }
  try { next = JSON.parse(event.newValue || '[]'); } catch { next = []; }
  const changed = [
    ...next.filter((id) => !prev.includes(id)).map((id) => ({ id, isFavorite: true })),
    ...prev.filter((id) => !next.includes(id)).map((id) => ({ id, isFavorite: false })),
  ];
  changed.forEach((c) => {
    window.dispatchEvent(new CustomEvent('favorites:changed', {
      detail: { ...c, userId, crossTab: true },
    }));
  });
});