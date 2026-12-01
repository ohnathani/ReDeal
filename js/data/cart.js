/**
 * ReDeal — Shopping Cart (localStorage prototype)
 *
 * Stores product IDs only — never full product records. Prices are always
 * recalculated from the current catalog, so stale stored totals are impossible.
 *
 * Second-hand rule: every listing is a unique item, so the cart holds each
 * product ID at most once (quantity is always 1). Adding an ID that is already
 * present is a no-op, never a duplicate.
 */

import { getProduct } from './products.js';
import { createElement } from '../utils/dom.js';

const CART_KEY = 'redeal_cart';

/** Read + validate stored IDs: strings only, trimmed, deduped, order preserved */
function readIds() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    const seen = new Set();
    const ids = [];
    for (const id of parsed) {
      if (typeof id !== 'string') continue; // drop invalid entries
      const key = id.trim();
      if (!key || seen.has(key)) continue; // drop empties + duplicates
      seen.add(key);
      ids.push(key);
    }
    return ids;
  } catch {
    return [];
  }
}

function writeIds(ids) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(ids));
  } catch {
    // Storage full or blocked — the in-memory cart still works for this page view
  }
}

function emitChanged() {
  window.dispatchEvent(new CustomEvent('cart:changed', { detail: { count: getCartCount() } }));
}

/** @returns {string[]} product IDs currently in the cart */
export function getCartIds() {
  return readIds();
}

/** @returns {number} number of items in the cart */
export function getCartCount() {
  return readIds().length;
}

/**
 * @param {string|number} id
 * @returns {boolean} whether the product is in the cart
 */
export function isInCart(id) {
  return readIds().includes(String(id));
}

/**
 * Add a product to the cart. Duplicate adds are rejected (unique listings).
 * @param {string|number} id
 * @returns {{added: boolean, count: number}}
 */
export function addToCart(id) {
  const key = String(id);
  const ids = readIds();
  if (ids.includes(key)) return { added: false, count: ids.length };
  ids.push(key);
  writeIds(ids);
  emitChanged();
  return { added: true, count: ids.length };
}

/**
 * @param {string|number} id
 * @returns {{removed: boolean, count: number}}
 */
export function removeFromCart(id) {
  const key = String(id);
  const ids = readIds().filter((x) => x !== key);
  writeIds(ids);
  emitChanged();
  return { removed: true, count: ids.length };
}

export function clearCart() {
  writeIds([]);
  emitChanged();
}

/**
 * A listing is purchasable only if it still exists in the catalog and is not
 * marked sold/unavailable/removed.
 * @param {Object|null} product
 * @returns {boolean}
 */
export function isProductAvailable(product) {
  if (!product) return false;
  const status = String(product.status || '').toLowerCase();
  return status !== 'sold' && status !== 'unavailable' && status !== 'removed' && product.sold !== true;
}

/** Parse a price string like "₱1,450" into a number (pesos) */
export function parsePrice(priceStr) {
  const match = String(priceStr ?? '').match(/[\d,]+(?:\.\d+)?/);
  return match ? parseFloat(match[0].replace(/,/g, '')) : 0;
}

/** Format a number as a peso price string */
export function formatPrice(n) {
  return '₱' + Number(n).toLocaleString('en-PH', { maximumFractionDigits: 2 });
}

/**
 * Resolve cart IDs against the CURRENT catalog.
 * @returns {Array<{id: string, product: Object|null}>}
 */
export function getCartItems() {
  return readIds().map((id) => ({ id, product: getProduct(id) }));
}

/**
 * @returns {{items: Array, available: Array, unavailable: Array, subtotal: number}}
 */
export function getCartSummary() {
  const items = getCartItems();
  const available = items.filter((i) => isProductAvailable(i.product));
  const unavailable = items.filter((i) => !isProductAvailable(i.product));
  const subtotal = available.reduce((sum, i) => sum + parsePrice(i.product.price), 0);
  return { items, available, unavailable, subtotal };
}

/* ------------------------------------------------------------------ */
/* Nav badge mounting — injected once per page into header + bottom nav */
/* ------------------------------------------------------------------ */

const CART_ICON = '<svg class="icon icon--md" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>';

function updateBadges() {
  const count = getCartCount();
  document.querySelectorAll('[data-cart-count]').forEach((badge) => {
    badge.textContent = String(count);
    badge.hidden = count === 0;
  });
  document.querySelectorAll('[data-cart-link]').forEach((link) => {
    link.setAttribute('aria-label', count === 1 ? 'Cart, 1 item' : `Cart, ${count} items`);
  });
}

function injectCartLinks() {
  const isCartPage = /(^|\/)cart\.html$/.test(window.location.pathname);

  // Desktop header: cart icon pinned to the far right of the topbar,
  // after the auth area (survives renderAuthSection, which only clears .header__auth)
  const topbar = document.querySelector('.header__topbar');
  if (topbar && !topbar.querySelector('[data-cart-link]')) {
    const link = createElement('a', {
      href: 'cart.html',
      class: 'header__cart-link',
      'data-cart-link': '',
      'aria-label': 'Cart',
      ...(isCartPage ? { 'aria-current': 'page' } : {}),
    }, [
      createElement('span', { class: 'header__cart-icon', html: CART_ICON, 'aria-hidden': 'true' }),
      createElement('span', { class: 'visually-hidden' }, 'Cart'),
      createElement('span', { class: 'nav-badge', 'data-cart-count': '', hidden: true }, '0'),
    ]);
    const auth = topbar.querySelector('.header__auth');
    if (auth) auth.after(link);
    else topbar.appendChild(link);
  }

  // Mobile bottom nav: cart as the rightmost item
  document.querySelectorAll('.bottom-nav').forEach((nav) => {
    if (nav.querySelector('[data-cart-link]')) return;
    const link = createElement('a', {
      href: 'cart.html',
      class: 'bottom-nav__item',
      'data-cart-link': '',
      ...(isCartPage ? { 'aria-current': 'page' } : {}),
    }, [
      createElement('span', { class: 'bottom-nav__icon', html: CART_ICON, 'aria-hidden': 'true' }),
      createElement('span', {}, 'Cart'),
      createElement('span', { class: 'nav-badge', 'data-cart-count': '', hidden: true }, '0'),
    ]);
    nav.appendChild(link);
  });
}

let mounted = false;

/**
 * Inject the Cart nav link (header + bottom nav) and keep all badges in sync.
 * Idempotent — safe to call from every page initializer.
 */
export function mountCartBadges() {
  injectCartLinks();
  updateBadges();
  if (mounted) return;
  mounted = true;
  window.addEventListener('cart:changed', updateBadges);
  // Cross-tab sync: storage fires only in OTHER tabs
  window.addEventListener('storage', (event) => {
    if (event.key === CART_KEY) emitChanged();
  });
}
