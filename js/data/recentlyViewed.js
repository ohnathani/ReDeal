/**
 * ReDeal — Recently Viewed Products
 * localStorage ring buffer of product IDs viewed on the product detail page.
 * Most-recent first, deduplicated, capped at MAX_RECENTLY_VIEWED.
 */

const STORAGE_KEY = 'redeal_recently_viewed';
export const MAX_RECENTLY_VIEWED = 8;

/**
 * Get the recently viewed product IDs (most recent first)
 * @returns {string[]} Product IDs
 */
export function getRecentlyViewed() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const ids = stored ? JSON.parse(stored) : [];
    return Array.isArray(ids) ? ids.map(String) : [];
  } catch (e) {
    return [];
  }
}

/**
 * Record a product view: moves the id to the front, dedupes, caps at MAX_RECENTLY_VIEWED
 * @param {string|number} id - Product ID
 * @returns {string[]} The updated list
 */
export function addRecentlyViewed(id) {
  const ids = getRecentlyViewed().filter((x) => String(x) !== String(id));
  ids.unshift(String(id));
  const trimmed = ids.slice(0, MAX_RECENTLY_VIEWED);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch (e) {
    // Storage full/blocked — recently viewed is non-critical, fail silently
  }
  return trimmed;
}
