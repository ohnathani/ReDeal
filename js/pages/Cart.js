/**
 * ReDeal — Cart Page Logic
 * Renders the shopping cart from localStorage product IDs, recalculating all
 * prices from the live catalog. ReDeal is a second-hand marketplace: each
 * listing is a unique item, so quantity is always 1 and duplicates are
 * impossible. Checkout is an honest prototype placeholder — no payment
 * processing exists and no payment details are collected.
 */

import { $, createElement, escapeHtml } from '../utils/dom.js';
import { onReady, delegate } from '../utils/events.js';
import { initHeader, setCurrentPage } from '../components/Header.js';
import {
  getCartSummary,
  removeFromCart,
  clearCart,
  isProductAvailable,
  formatPrice,
} from '../data/cart.js';
import { getConditionName } from '../data/categories.js';
import { alert, confirm } from '../components/Modal.js';
import { showToast } from '../utils/toast.js';
import { fetchRemoteListings } from '../data/listings.js';
import { mergeRemoteProducts } from '../data/products.js';
import { restoreSession } from '../data/auth.js';

const CART_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>';

async function init() {
  await restoreSession();
  initHeader({});
  setCurrentPage('cart');
  document.title = 'Cart — ReDeal';

  try {
    mergeRemoteProducts(await fetchRemoteListings());
  } catch (error) {
    console.error('Could not load online cart items:', error);
    await alert({
      title: 'Online Listings Unavailable',
      message: `${error.message} Some cart items may be unavailable.`,
    });
  }

  render();

  delegate(document, '[data-action="remove-cart-item"]', 'click', (event, btn) => {
    const id = btn.dataset.id;
    removeFromCart(id);
    const item = getCartSummary().items.find((i) => i.id === id);
    showToast(`${item?.product?.title ?? 'Item'} removed from cart`);
  });

  delegate(document, '#clear-cart-btn', 'click', async () => {
    const ok = await confirm({
      title: 'Clear cart',
      message: 'Remove all items from your cart?',
      confirmLabel: 'Clear cart',
      cancelLabel: 'Cancel',
      variant: 'primary',
    });
    if (ok) {
      clearCart();
      showToast('Cart cleared');
    }
  });

  delegate(document, '#checkout-btn', 'click', async () => {
    await alert({
      title: 'Checkout unavailable in prototype',
      message:
        'ReDeal is a front-end prototype: there is no payment processing and no order system. ' +
        'No payment details are collected and no order is placed. Your cart is saved locally in this browser ' +
        'and will still be here when real checkout is integrated.',
      confirmLabel: 'Got it',
    });
  });

  // Re-render whenever the cart changes (this tab or another)
  window.addEventListener('cart:changed', render);
}

function render() {
  const container = $('#cart-container');
  if (!container) return;
  container.setAttribute('aria-busy', 'false');
  container.replaceChildren();

  const { items, available, unavailable, subtotal } = getCartSummary();

  const heading = createElement('h1', { class: 'cart-page__title' },
    `Your Cart${items.length ? ` (${items.length})` : ''}`);
  container.appendChild(heading);

  if (items.length === 0) {
    container.appendChild(renderEmptyState());
    return;
  }

  const layout = createElement('div', { class: 'cart-layout' });
  layout.appendChild(renderItems(items));
  layout.appendChild(renderSummary(available, unavailable, subtotal));
  container.appendChild(layout);
}

function renderEmptyState() {
  return createElement('div', { class: 'empty-state cart-empty' }, [
    createElement('span', { class: 'empty-state__icon', html: CART_ICON, 'aria-hidden': 'true' }),
    createElement('h2', { class: 'empty-state__title' }, 'Your cart is empty'),
    createElement('p', { class: 'empty-state__description' }, 'Browse the marketplace and add listings you want to buy.'),
    createElement('a', { href: 'marketplace.html', class: 'btn btn--primary' }, 'Browse Marketplace'),
  ]);
}

function renderItems(items) {
  const section = createElement('section', { class: 'cart-items', 'aria-label': 'Cart items' }, [
    createElement('div', { class: 'cart-items__header' }, [
      createElement('h2', { class: 'cart-items__title' }, `Items (${items.length})`),
      createElement('button', {
        type: 'button',
        id: 'clear-cart-btn',
        class: 'btn btn--ghost btn--sm',
      }, 'Clear cart'),
    ]),
  ]);

  const list = createElement('ul', { class: 'cart-list' });
  for (const item of items) list.appendChild(renderItem(item));
  section.appendChild(list);
  return section;
}

function renderItem({ id, product }) {
  const available = isProductAvailable(product);
  const li = createElement('li', {
    class: `cart-item${available ? '' : ' cart-item--unavailable'}`,
    'data-id': id,
  });

  // Image
  if (available && product.image) {
    const img = createElement('img', {
      class: 'cart-item__image',
      src: product.image,
      alt: escapeHtml(product.title),
      loading: 'lazy',
      width: '96',
      height: '96',
    });
    img.addEventListener('error', () => {
      img.replaceWith(createElement('div', {
        class: 'cart-item__image cart-item__image--placeholder',
        role: 'img',
        'aria-label': `${product.title} image unavailable`,
      }, 'Image unavailable'));
    }, { once: true });
    li.appendChild(createElement('a', {
      href: `product.html?id=${encodeURIComponent(id)}`,
      class: 'cart-item__image-link',
      'aria-label': `View ${product.title}`,
      tabindex: '-1',
    }, img));
  } else {
    li.appendChild(createElement('div', {
      class: 'cart-item__image cart-item__image--placeholder',
      role: 'img',
      'aria-label': 'Listing unavailable',
    }, '?'));
  }

  // Info
  const info = createElement('div', { class: 'cart-item__info' });
  if (available) {
    info.appendChild(createElement('h3', { class: 'cart-item__title' }, [
      createElement('a', { href: `product.html?id=${encodeURIComponent(id)}` }, escapeHtml(product.title)),
    ]));
    info.appendChild(createElement('p', { class: 'cart-item__seller' }, escapeHtml(product.sellerName)));
    info.appendChild(createElement('p', { class: 'cart-item__meta' },
      `Condition: ${escapeHtml(getConditionName(product.condition))} • Qty 1 (unique listing)`));
    info.appendChild(createElement('p', { class: 'cart-item__price' }, escapeHtml(product.price)));
  } else {
    info.appendChild(createElement('h3', { class: 'cart-item__title' }, 'Unavailable listing'));
    info.appendChild(createElement('p', { class: 'cart-item__meta' },
      `This listing (ID ${escapeHtml(id)}) no longer exists or was sold.`));
    info.appendChild(createElement('span', { class: 'badge badge--warning' }, 'Unavailable'));
  }
  li.appendChild(info);

  // Remove
  const removeBtn = createElement('button', {
    type: 'button',
    class: 'btn btn--ghost btn--sm cart-item__remove',
    'data-action': 'remove-cart-item',
    'data-id': id,
    'aria-label': available ? `Remove ${product.title} from cart` : `Remove unavailable listing ${id} from cart`,
  }, 'Remove');
  li.appendChild(removeBtn);

  return li;
}

function renderSummary(available, unavailable, subtotal) {
  const aside = createElement('aside', {
    class: 'cart-summary card',
    'aria-labelledby': 'cart-summary-heading',
  }, [
    createElement('h2', { id: 'cart-summary-heading', class: 'cart-summary__title' }, 'Order summary'),
  ]);

  const rows = createElement('dl', { class: 'cart-summary__rows' }, [
    createElement('div', { class: 'cart-summary__row' }, [
      createElement('dt', {}, `Subtotal (${available.length} ${available.length === 1 ? 'item' : 'items'})`),
      createElement('dd', { class: 'cart-summary__amount', id: 'cart-subtotal' }, formatPrice(subtotal)),
    ]),
    // No fees are defined in this prototype, so no fee rows are shown.
    createElement('div', { class: 'cart-summary__row cart-summary__row--total' }, [
      createElement('dt', {}, 'Total'),
      createElement('dd', { class: 'cart-summary__amount', id: 'cart-total' }, formatPrice(subtotal)),
    ]),
  ]);
  aside.appendChild(rows);

  if (unavailable.length > 0) {
    aside.appendChild(createElement('p', { class: 'cart-summary__notice', role: 'status' },
      `${unavailable.length} unavailable ${unavailable.length === 1 ? 'item is' : 'items are'} excluded from the total and checkout.`));
  }

  const checkoutBtn = createElement('button', {
    type: 'button',
    id: 'checkout-btn',
    class: 'btn btn--primary btn--block cart-summary__checkout',
  }, 'Checkout');
  if (unavailable.length > 0 || available.length === 0) {
    checkoutBtn.disabled = true;
    checkoutBtn.setAttribute('aria-disabled', 'true');
    checkoutBtn.title = 'Resolve unavailable items before checkout';
  }
  aside.appendChild(checkoutBtn);

  aside.appendChild(createElement('p', { class: 'cart-summary__note' },
    'Prototype: checkout is not connected to any payment system.'));
  aside.appendChild(createElement('a', {
    href: 'marketplace.html',
    class: 'btn btn--secondary btn--block cart-summary__continue',
  }, 'Continue shopping'));

  return aside;
}

onReady(() => {
  init().catch(async (error) => {
    console.error('Could not initialize cart:', error);
    await alert({
      title: 'Cart Unavailable',
      message: error.message || 'Please try again.',
    });
  });
});
