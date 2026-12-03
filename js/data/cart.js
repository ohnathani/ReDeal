/**
 * ReDeal — Account-synced shopping cart with a local browser cache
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
import { getCurrentUser } from './auth.js';
import { getSupabaseClient, isSupabaseConfigured } from './supabase.js';
import { reportSyncError } from './sync.js';

const CART_KEY = 'redeal_cart';

function getStorageKey(userId) {
  const user = getCurrentUser();
  const id = userId || (user && !user.isDemo ? user.id : null);
  return id ? `${CART_KEY}_${id}` : CART_KEY;
}

/** Read + validate stored IDs: strings only, trimmed, deduped, order preserved */
function readIds(userId) {
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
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

function writeIds(ids, userId) {
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(ids));
  } catch (error) {
    console.error('Could not save cart locally:', error);
    throw new Error('Could not save your cart in this browser.');
  }
}

function emitChanged() {
  window.dispatchEvent(new CustomEvent('cart:changed', {
    detail: { count: getCartCount(), ids: getCartIds() },
  }));
}

function persistRemoteCart({ add = [], remove = [], clear = false }, user) {
  if (!user || user.isDemo || !isSupabaseConfigured) return;
  const supabase = getSupabaseClient();
  const operations = [];
  if (add.length) {
    operations.push(supabase.from('cart_items').upsert(
      add.map((productId) => ({ user_id: user.id, product_id: productId })),
      { onConflict: 'user_id,product_id' },
    ));
  }
  if (clear) {
    operations.push(supabase.from('cart_items').delete().eq('user_id', user.id));
  } else if (remove.length) {
    operations.push(supabase.from('cart_items')
      .delete()
      .eq('user_id', user.id)
      .in('product_id', remove));
  }
  Promise.all(operations).then((results) => {
    const failed = results.find(({ error }) => error);
    if (failed) throw new Error(failed.error.message);
  }).catch((error) => reportSyncError('Cart', error));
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
  persistRemoteCart({ add: [key] }, getCurrentUser());
  emitChanged();
  return { added: true, count: ids.length };
}

/**
 * @param {string|number} id
 * @returns {{removed: boolean, count: number}}
 */
export function removeFromCart(id) {
  const key = String(id);
  const previous = readIds();
  const ids = previous.filter((x) => x !== key);
  writeIds(ids);
  persistRemoteCart({ remove: previous.includes(key) ? [key] : [] }, getCurrentUser());
  emitChanged();
  return { removed: true, count: ids.length };
}

export function clearCart() {
  writeIds([]);
  persistRemoteCart({ clear: true }, getCurrentUser());
  emitChanged();
}

export async function hydrateCart(userId) {
  if (!isSupabaseConfigured) return readIds(userId);
  const { data, error } = await getSupabaseClient()
    .from('cart_items')
    .select('product_id')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });
  if (error) throw new Error(`Could not load your cart: ${error.message}`);

  const ids = data.map((row) => row.product_id);
  writeIds(ids, userId);
  emitChanged();
  return ids;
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
/* Cart navigation, badges, and hover preview                           */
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

let cartPreview = null;
let cartPreviewLink = null;
let cartPreviewCloseTimer = null;
let cartPreviewPointerInside = false;
let cartPreviewFocusInside = false;

function getHeaderCartLink(target) {
  return target instanceof Element
    ? target.closest('.header__cart-link[data-cart-link]')
    : null;
}

function renderCartPreview() {
  if (!cartPreview) return;
  const { items, subtotal } = getCartSummary();
  const itemCount = items.length;
  const header = createElement('header', { class: 'cart-preview__header' },
    createElement('h2', {}, 'Your cart'),
    createElement('span', {}, `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`));

  if (!itemCount) {
    cartPreview.replaceChildren(
      header,
      createElement('p', { class: 'cart-preview__empty' }, 'Your cart is empty.'),
      createElement('a', { class: 'cart-preview__view-link', href: 'marketplace.html' }, 'Browse marketplace'),
    );
    return;
  }

  const list = createElement('ul', { class: 'cart-preview__list' },
    items.slice(0, 3).map(({ id, product }) => {
      const title = product?.title || 'Unavailable item';
      const thumbnail = product?.image
        ? createElement('img', { src: product.image, alt: '', loading: 'lazy' })
        : createElement('span', { class: 'cart-preview__placeholder', 'aria-hidden': 'true' }, '?');
      const itemLink = product
        ? createElement('a', {
          class: 'cart-preview__item-link',
          href: `product.html?id=${encodeURIComponent(id)}`,
        }, thumbnail, createElement('span', { class: 'cart-preview__item-title' }, title))
        : createElement('span', { class: 'cart-preview__item-link' },
          thumbnail, createElement('span', { class: 'cart-preview__item-title' }, title));
      const price = product
        ? createElement('span', { class: 'cart-preview__price' }, formatPrice(parsePrice(product.price)))
        : createElement('span', { class: 'cart-preview__price' }, 'No longer available');
      return createElement('li', { class: 'cart-preview__item' }, itemLink, price);
    }));

  const moreItems = itemCount > 3
    ? createElement('p', { class: 'cart-preview__more' }, `and ${itemCount - 3} more ${itemCount - 3 === 1 ? 'item' : 'items'}`)
    : null;
  const footer = createElement('footer', { class: 'cart-preview__footer' },
    createElement('span', {}, 'Subtotal'),
    createElement('strong', {}, formatPrice(subtotal)));

  cartPreview.replaceChildren(
    header,
    list,
    moreItems,
    footer,
    createElement('a', { class: 'cart-preview__view-link', href: 'cart.html' }, 'View cart'),
  );
}

function positionCartPreview() {
  if (!cartPreview || cartPreview.hidden || !cartPreviewLink?.isConnected) return;
  const trigger = cartPreviewLink.getBoundingClientRect();
  const box = cartPreview.getBoundingClientRect();
  const margin = 12;
  const left = Math.max(
    margin,
    Math.min(trigger.right - box.width, window.innerWidth - box.width - margin),
  );
  let top = trigger.bottom + 8;
  if (top + box.height > window.innerHeight - margin) {
    top = Math.max(margin, trigger.top - box.height - 8);
  }
  cartPreview.style.left = `${left}px`;
  cartPreview.style.top = `${top}px`;
}

function showCartPreview(link) {
  if (!cartPreview) {
    cartPreview = createElement('section', {
      class: 'cart-preview',
      id: 'cart-hover-preview',
      role: 'region',
      'aria-label': 'Cart preview',
      hidden: true,
    });
    cartPreview.addEventListener('pointerenter', () => {
      cartPreviewPointerInside = true;
      clearTimeout(cartPreviewCloseTimer);
    });
    cartPreview.addEventListener('pointerleave', () => {
      cartPreviewPointerInside = false;
      scheduleCartPreviewClose();
    });
    document.body.appendChild(cartPreview);
  }

  clearTimeout(cartPreviewCloseTimer);
  if (cartPreviewLink && cartPreviewLink !== link) {
    cartPreviewLink.setAttribute('aria-expanded', 'false');
  }
  cartPreviewLink = link;
  cartPreviewLink.setAttribute('aria-haspopup', 'true');
  cartPreviewLink.setAttribute('aria-controls', 'cart-hover-preview');
  cartPreviewLink.setAttribute('aria-expanded', 'true');
  renderCartPreview();
  cartPreview.hidden = false;
  positionCartPreview();
}

function hideCartPreview() {
  clearTimeout(cartPreviewCloseTimer);
  if (!cartPreview || cartPreview.hidden) return;
  cartPreview.hidden = true;
  cartPreviewLink?.setAttribute('aria-expanded', 'false');
  cartPreviewLink = null;
}

function scheduleCartPreviewClose() {
  clearTimeout(cartPreviewCloseTimer);
  cartPreviewCloseTimer = setTimeout(() => {
    if (!cartPreviewPointerInside && !cartPreviewFocusInside) hideCartPreview();
  }, 180);
}

function handleCartPreviewPointerOver(event) {
  const link = getHeaderCartLink(event.target);
  if (link) {
    if (event.relatedTarget instanceof Node && link.contains(event.relatedTarget)) return;
    cartPreviewPointerInside = true;
    showCartPreview(link);
  } else if (cartPreview?.contains(event.target)) {
    cartPreviewPointerInside = true;
    clearTimeout(cartPreviewCloseTimer);
  }
}

function handleCartPreviewPointerOut(event) {
  const link = getHeaderCartLink(event.target);
  if (link && !(event.relatedTarget instanceof Node && link.contains(event.relatedTarget))) {
    cartPreviewPointerInside = false;
    scheduleCartPreviewClose();
  } else if (cartPreview?.contains(event.target)
    && !(event.relatedTarget instanceof Node && cartPreview.contains(event.relatedTarget))) {
    cartPreviewPointerInside = false;
    scheduleCartPreviewClose();
  }
}

function handleCartPreviewFocusIn(event) {
  const link = getHeaderCartLink(event.target);
  if (link) {
    cartPreviewFocusInside = true;
    showCartPreview(link);
  } else if (cartPreview?.contains(event.target)) {
    cartPreviewFocusInside = true;
    clearTimeout(cartPreviewCloseTimer);
  }
}

function handleCartPreviewFocusOut(event) {
  if (cartPreview?.contains(event.target)
    && !(event.relatedTarget instanceof Node && cartPreview.contains(event.relatedTarget))) {
    cartPreviewFocusInside = false;
    scheduleCartPreviewClose();
  } else if (getHeaderCartLink(event.target)
    && !(event.relatedTarget instanceof Node && cartPreview?.contains(event.relatedTarget))) {
    cartPreviewFocusInside = false;
    scheduleCartPreviewClose();
  }
}

function handleCartPreviewKeydown(event) {
  const link = getHeaderCartLink(event.target);
  if (link && event.key === 'ArrowDown') {
    event.preventDefault();
    showCartPreview(link);
    cartPreview.querySelector('a')?.focus();
  } else if (event.key === 'Escape' && cartPreview && !cartPreview.hidden) {
    event.preventDefault();
    const activeLink = cartPreviewLink;
    cartPreviewPointerInside = false;
    cartPreviewFocusInside = false;
    hideCartPreview();
    activeLink?.focus();
  }
}

function injectCartLinks() {
  const isCartPage = /(^|\/)cart\.html$/.test(window.location.pathname);

  // Desktop header: cart icon belongs in the right-side auth/action cluster.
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
    if (auth) {
      const authActions = auth.querySelector('.auth-actions');
      const profileTrigger = authActions?.querySelector('.user-menu__trigger');
      if (authActions) {
        authActions.insertBefore(link, profileTrigger ?? authActions.firstChild);
      } else {
        auth.appendChild(link);
      }
    } else {
      topbar.appendChild(link);
    }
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
 * Inject cart links, sync badges, and enable the header cart preview.
 * Idempotent — safe to call from every page initializer.
 */
export function mountCartBadges() {
  injectCartLinks();
  updateBadges();
  if (mounted) return;
  mounted = true;
  window.addEventListener('cart:changed', updateBadges);
  window.addEventListener('cart:changed', () => {
    if (!cartPreview?.hidden) {
      renderCartPreview();
      positionCartPreview();
    }
  });
  document.addEventListener('pointerover', handleCartPreviewPointerOver);
  document.addEventListener('pointerout', handleCartPreviewPointerOut);
  document.addEventListener('focusin', handleCartPreviewFocusIn);
  document.addEventListener('focusout', handleCartPreviewFocusOut);
  document.addEventListener('keydown', handleCartPreviewKeydown);
  window.addEventListener('resize', positionCartPreview);
  window.addEventListener('scroll', positionCartPreview, true);
  // Cross-tab sync: storage fires only in OTHER tabs
  window.addEventListener('storage', (event) => {
    if (event.key === getStorageKey()) emitChanged();
  });
}
