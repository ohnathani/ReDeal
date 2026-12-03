/**
 * ReDeal — Marketplace Page Logic
 * Handles search, filters, sorting, and product grid rendering
 */

import { $, $$, createElement, escapeHtml } from '../utils/dom.js';
import { onReady, delegate, debounce } from '../utils/events.js';
import { products, getProducts, mergeRemoteProducts } from '../data/products.js';
import { fetchRemoteListings } from '../data/listings.js';
import { categories, conditions, sortOptions, getCategoryName, getConditionName, getSortName } from '../data/categories.js';
import { ProductCard } from '../components/Card.js';
import { alert } from '../components/Modal.js';
import { getFavorites, initProductFavorites } from '../utils/favorites.js';
import { initHeader, setCurrentPage } from '../components/Header.js';
import { restoreSession } from '../data/auth.js';

const state = {
  query: '',
  category: 'all',
  condition: 'all',
  sortBy: 'newest',
};

/**
 * Initialize filter dropdowns
 */
function initFilters() {
  const categorySelect = $('#category-filter');
  const conditionSelect = $('#condition-filter');
  const sortSelect = $('#sort-filter');

  // Populate category filter
  if (categorySelect) {
    categories.forEach(cat => {
      if (cat.id !== 'all') {
        categorySelect.appendChild(createElement('option', { value: cat.id }, cat.name));
      }
    });
  }

  // Populate condition filter
  if (conditionSelect) {
    conditions.forEach(cond => {
      if (cond.id !== 'all') {
        conditionSelect.appendChild(createElement('option', { value: cond.id }, cond.name));
      }
    });
  }

  // Sort options already in HTML
}

/**
 * Read URL query parameters and update state
 */
function readUrlParams() {
  const params = new URLSearchParams(window.location.search);

  if (params.has('q')) {
    state.query = params.get('q');
    const searchInput = $('#search-input');
    if (searchInput) searchInput.value = state.query;
  }
  if (params.has('category')) state.category = params.get('category');
  if (params.has('condition')) state.condition = params.get('condition');
  if (params.has('sort')) state.sortBy = params.get('sort');

  // Update select values
  if ($('#category-filter')) $('#category-filter').value = state.category;
  if ($('#condition-filter')) $('#condition-filter').value = state.condition;
  if ($('#sort-filter')) $('#sort-filter').value = state.sortBy;
}

/**
 * Update URL with current state (without reload)
 */
function updateUrl() {
  const params = new URLSearchParams();
  if (state.query) params.set('q', state.query);
  if (state.category !== 'all') params.set('category', state.category);
  if (state.condition !== 'all') params.set('condition', state.condition);
  if (state.sortBy !== 'newest') params.set('sort', state.sortBy);

  const newUrl = params.toString() ? `marketplace.html?${params.toString()}` : 'marketplace.html';
  window.history.replaceState({}, '', newUrl);
}

/**
 * Render product grid
 */
function renderProducts() {
  const grid = $('#listings-grid');
  const emptyState = $('#empty-state');
  const emptyMessage = $('#empty-message');
  const resultsCount = $('#results-count');

  if (!grid) return;
  grid.setAttribute('aria-busy', 'false');

  const filteredProducts = getProducts(state);

  // Update results count
  if (resultsCount) {
    const total = products.length;
    const showing = filteredProducts.length;
    if (state.query || state.category !== 'all' || state.condition !== 'all') {
      resultsCount.textContent = `Showing ${showing} of ${total} results`;
    } else {
      resultsCount.textContent = `${total} listings`;
    }
  }

  if (filteredProducts.length === 0) {
    grid.innerHTML = '';
    if (emptyState) emptyState.hidden = false;
    if (emptyMessage) {
      let msg = 'No listings match your criteria';
      if (state.query) msg += ` for "${escapeHtml(state.query)}"`;
      if (state.category !== 'all') msg += ` in ${escapeHtml(getCategoryName(state.category))}`;
      if (state.condition !== 'all') msg += ` with condition ${escapeHtml(getConditionName(state.condition))}`;
      emptyMessage.textContent = msg;
    }
    return;
  }

  if (emptyState) emptyState.hidden = true;

  grid.innerHTML = '';
  filteredProducts.forEach(product => {
    const card = new ProductCard({
      ...product,
      onClick: (id) => {
        window.location.href = `product.html?id=${id}`;
      },
      onFavorite: (id, isFavorite) => {
        // Favorites handled by ProductCard internally + localStorage
      },
    });
    grid.appendChild(card.render());
  });
}

/* ---------- Search suggestions & recent searches ---------- */

const RECENT_SEARCHES_KEY = 'redeal_recent_searches';
const MAX_SUGGESTIONS = 6;
const MAX_RECENTS = 5;

function getRecentSearches() {
  try { return JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY)) || []; } catch { return []; }
}

function saveRecentSearch(q) {
  if (!q) return;
  const list = [q, ...getRecentSearches().filter((r) => r !== q)].slice(0, MAX_RECENTS);
  try { localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(list)); } catch { /* storage full */ }
}

function hideSuggestions() {
  const box = $('#search-suggestions');
  const input = $('#search-input');
  if (box) { box.hidden = true; box.replaceChildren(); }
  if (input) input.setAttribute('aria-expanded', 'false');
}

function renderSuggestions(items, label) {
  const box = $('#search-suggestions');
  const input = $('#search-input');
  if (!box || !input) return;
  box.replaceChildren();
  if (!items.length) { hideSuggestions(); return; }
  if (label) box.appendChild(createElement('span', { class: 'search-suggestions__label' }, label));
  items.forEach((item, i) => {
    const btn = createElement('button', {
      type: 'button',
      class: 'search-suggestions__item',
      role: 'option',
      id: `suggestion-${i}`,
      dataset: { value: item.value },
    }, item.label, createElement('span', { class: 'search-suggestions__kind' }, item.kind));
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); applySearch(item.value); });
    box.appendChild(btn);
  });
  box.hidden = false;
  input.setAttribute('aria-expanded', 'true');
}

function computeSuggestions(q) {
  const query = q.trim().toLowerCase();
  if (!query) return [];
  const matches = [];
  for (const p of getProducts()) {
    if (matches.length >= MAX_SUGGESTIONS) break;
    if (p.title.toLowerCase().includes(query)) matches.push({ value: p.title, label: p.title, kind: 'Listing' });
  }
  for (const c of categories) {
    if (matches.length >= MAX_SUGGESTIONS) break;
    if (c.id !== 'all' && c.name.toLowerCase().includes(query)) matches.push({ value: c.name, label: c.name, kind: 'Category' });
  }
  return matches;
}

function applySearch(q) {
  const input = $('#search-input');
  if (input) input.value = q;
  state.query = q;
  updateUrl();
  renderProducts();
  saveRecentSearch(q.trim());
  hideSuggestions();
}

function setupSuggestions() {
  const input = $('#search-input');
  const box = $('#search-suggestions');
  if (!input || !box) return;
  let activeIndex = -1;

  const showFor = (q) => {
    if (!q.trim()) {
      const recents = getRecentSearches();
      renderSuggestions(recents.map((r) => ({ value: r, label: r, kind: 'Recent' })), recents.length ? 'Recent searches' : null);
    } else {
      renderSuggestions(computeSuggestions(q));
    }
  };

  input.addEventListener('input', debounce((e) => showFor(e.target.value), 150));
  input.addEventListener('focus', () => showFor(input.value));

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { hideSuggestions(); activeIndex = -1; return; }
    const items = $$('.search-suggestions__item', box);
    if (!items.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      activeIndex = e.key === 'ArrowDown'
        ? (activeIndex + 1) % items.length
        : (activeIndex - 1 + items.length) % items.length;
      items.forEach((el, i) => {
        el.classList.toggle('is-active', i === activeIndex);
        if (i === activeIndex) el.setAttribute('aria-selected', 'true');
        else el.removeAttribute('aria-selected');
      });
      input.setAttribute('aria-activedescendant', items[activeIndex]?.id || '');
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      applySearch(items[activeIndex].dataset.value);
      activeIndex = -1;
    }
  });

  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.header__search')) { hideSuggestions(); activeIndex = -1; }
  });
}

/**
 * Handle search input
 */
function setupSearch() {
  const searchInput = $('#search-input');
  if (!searchInput) return;

  const debouncedSearch = debounce((e) => {
    state.query = e.target.value.trim();
    updateUrl();
    renderProducts();
  }, 300);

  searchInput.addEventListener('input', debouncedSearch);

  // Also handle Enter key for immediate search
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      debouncedSearch.cancel?.(); // Clear pending debounce if available
      applySearch(e.target.value.trim());
    }
  });
}

/**
 * Setup filter change handlers
 */
function setupFilters() {
  const categoryFilter = $('#category-filter');
  const conditionFilter = $('#condition-filter');
  const sortFilter = $('#sort-filter');
  const clearFiltersBtn = $('#clear-filters-btn');

  if (categoryFilter) {
    categoryFilter.addEventListener('change', (e) => {
      state.category = e.target.value;
      updateUrl();
      renderProducts();
    });
  }

  if (conditionFilter) {
    conditionFilter.addEventListener('change', (e) => {
      state.condition = e.target.value;
      updateUrl();
      renderProducts();
    });
  }

  if (sortFilter) {
    sortFilter.addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      updateUrl();
      renderProducts();
    });
  }

  if (clearFiltersBtn) {
    clearFiltersBtn.addEventListener('click', () => {
      state.query = '';
      state.category = 'all';
      state.condition = 'all';
      state.sortBy = 'newest';

      const searchInput = $('#search-input');
      if (searchInput) searchInput.value = '';
      if (categoryFilter) categoryFilter.value = 'all';
      if (conditionFilter) conditionFilter.value = 'all';
      if (sortFilter) sortFilter.value = 'newest';

      updateUrl();
      renderProducts();
    });
  }
}

/**
 * Initialize the marketplace page
 */
async function init() {

  await restoreSession();
  initHeader({});
  setCurrentPage('marketplace');

  try {
    mergeRemoteProducts(await fetchRemoteListings());
  } catch (error) {
    console.error('Could not load online listings:', error);
    await alert({
      title: 'Online Listings Unavailable',
      message: `${error.message} Showing the sample listings instead.`,
    });
  }

  // Listen for auth changes
  window.addEventListener('auth:login', () => {
    initHeader({});
    setCurrentPage('marketplace');
  });
  window.addEventListener('auth:logout', () => {
    initHeader({});
    setCurrentPage('marketplace');
  });
  window.addEventListener('auth:restore', () => {
    initHeader({});
    setCurrentPage('marketplace');
  });

  // Initialize favorites from localStorage
  initProductFavorites(products);

  initFilters();
  readUrlParams();
  setupSearch();
  setupSuggestions();
  setupFilters();
  renderProducts();
}

onReady(() => {
  init().catch(async (error) => {
    console.error('Could not initialize the marketplace:', error);
    await alert({
      title: 'Marketplace Unavailable',
      message: error.message || 'Please try again.',
    });
  });
});