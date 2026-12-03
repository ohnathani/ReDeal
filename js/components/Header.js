/**
 * ReDeal — Header Component
 * Renders header with auth state awareness
 */

import { $, $$, createElement, escapeHtml, empty } from '../utils/dom.js';
import { onReady } from '../utils/events.js';
import { getCurrentUser, restoreSession, logout, isDemoUser, consumeLegacyMigrationNotice } from '../data/auth.js';
import { mountCartBadges } from '../data/cart.js';
import { applySettings } from '../data/settings.js';
import '../utils/page-reveal.js';
import { initUserMenu } from './UserMenu.js';
import { mountMessageDock } from './MessageDock.js';
import { showToast } from '../utils/toast.js';

const MESSAGE_DOCK_EXCLUDED_PAGES = new Set(['login', 'signup', 'legal', 'messages']);
const AUTH_PRESENTATION_NOT_RENDERED = Symbol('not-rendered');
let headerElement = null;
let userMenuController = null;
let messageDockController = null;
let initialized = false;
let renderedAuthPresentation = AUTH_PRESENTATION_NOT_RENDERED;

/**
 * Initialize header component
 * @param {Object} options
 * @param {HTMLElement} options.container - Container to render header into (optional, defaults to existing .header)
 * @returns {HTMLElement} Header element
 */
export function initHeader({ container } = {}) {
  if (initialized) {
    return headerElement;
  }

  // Try to find existing header or use container
  headerElement = container?.querySelector('.header') || $('.header');

  if (!headerElement) {
    console.warn('Header element not found');
    return null;
  }

  const user = getCurrentUser();
  renderAuthSection(user);

  // Apply persisted settings (motion preference) and mount the cart nav badge
  applySettings();
  mountCartBadges();
  renderMessageDock(user);

  // Wire the header search box on pages that don't handle it themselves
  // (marketplace/messages/requests use their own ids and handlers)
  const headerSearchInput = headerElement.querySelector('#header-search');
  if (headerSearchInput) {
    headerSearchInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        const q = headerSearchInput.value.trim();
        window.location.href = q
          ? `marketplace.html?q=${encodeURIComponent(q)}`
          : 'marketplace.html';
      }
    });
  }

  // Listen for auth events (auth:restore handled by direct call in initHeader)
  window.addEventListener('auth:login', handleAuthChange);
  window.addEventListener('auth:logout', handleAuthChange);
  window.addEventListener('auth:restore', handleAuthChange);

  // Initialize user menu if user exists
  if (user) {
    initUserMenuComponent();
  }

  restoreSession()
    .then(() => {
      if (consumeLegacyMigrationNotice()) {
        showToast('Old local accounts were signed out. Their profile details were kept, but passwords were removed. Create a new account to use online listings.');
      }
    })
    .catch((error) => {
      console.error('Could not restore the account in the header:', error);
      showToast('Could not verify your account. Some account actions may be unavailable.');
      if (consumeLegacyMigrationNotice()) {
        showToast('Old local accounts were signed out. Their profile details were kept, but passwords were removed. Create a new account to use online listings.');
      }
    });

  initialized = true;
  return headerElement;
}

/**
 * Handle auth state change
 * @param {CustomEvent} event
 */
function handleAuthChange(event) {
  const user = event.detail?.user ?? getCurrentUser();
  renderAuthSection(user);
  mountCartBadges();
  renderMessageDock(user);

  if (user) {
    initUserMenuComponent();
  } else {
    destroyUserMenu();
  }
}

function renderMessageDock(user) {
  const page = window.location.pathname.split('/').pop().replace(/\.html$/, '');
  if (MESSAGE_DOCK_EXCLUDED_PAGES.has(page)) {
    messageDockController?.destroy();
    messageDockController = null;
    return;
  }

  if (!messageDockController) {
    messageDockController = mountMessageDock(user);
  } else {
    messageDockController.setUser(user);
  }
}

/**
 * Render auth section based on user state
 * @param {Object|null} user
 */
function renderAuthSection(user) {
  const authContainer = headerElement?.querySelector('.header__auth');
  if (!authContainer) return;

  const nextPresentation = user
    ? { id: user.id, name: user.name, initials: user.initials, isDemo: Boolean(user.isDemo) }
    : null;
  const samePresentation = renderedAuthPresentation === null
    ? nextPresentation === null
    : renderedAuthPresentation !== AUTH_PRESENTATION_NOT_RENDERED
      && nextPresentation !== null
      && renderedAuthPresentation.id === nextPresentation.id
      && renderedAuthPresentation.name === nextPresentation.name
      && renderedAuthPresentation.initials === nextPresentation.initials
      && renderedAuthPresentation.isDemo === nextPresentation.isDemo;
  if (samePresentation) return;

  const bootstrapActions = authContainer.querySelector('[data-auth-bootstrap]');
  if (user && bootstrapActions) {
    const trigger = bootstrapActions.querySelector('[data-user-menu-trigger]');
    const avatar = trigger?.querySelector('.avatar');
    if (trigger) trigger.setAttribute('aria-label', `Account menu for ${escapeHtml(user.name)}`);
    if (avatar) avatar.textContent = user.initials;
    bootstrapActions.removeAttribute('data-auth-bootstrap');
    renderedAuthPresentation = nextPresentation;
    return;
  }

  if (user) {
    // Authenticated state

    authContainer.innerHTML = '';
    const authActions = createElement('div', { class: 'auth-actions auth-actions--authenticated' }, [
      // New Listing button (only show on desktop, not on create-listing page)
      createElement('a', {
        href: 'create-listing.html',
        class: 'btn btn--primary header__new-listing',
        'aria-label': 'Create new listing',
      }, '➕ New Listing'),
      // User menu trigger
      createElement('button', {
        class: 'user-menu__trigger',
        'data-user-menu-trigger': '',
        'aria-label': `Account menu for ${escapeHtml(user.name)}`,
        'aria-expanded': 'false',
        'aria-haspopup': 'true',
      }, [
        createElement('div', { class: 'avatar avatar--sm' }, user.initials),
      ]),
    ]);

    authContainer.appendChild(authActions);
  } else {
    // Unauthenticated state
    authContainer.innerHTML = '';
    const authActions = createElement('div', { class: 'auth-actions' }, [
      createElement('a', {
        href: 'login.html',
        class: 'btn btn--ghost btn--sm',
      }, 'Log In'),
      createElement('a', {
        href: 'signup.html',
        class: 'btn btn--primary btn--sm',
      }, 'Sign Up'),
    ]);

    authContainer.appendChild(authActions);
  }

  renderedAuthPresentation = nextPresentation;
}

/**
 * Initialize user menu component
 */
function initUserMenuComponent() {
  destroyUserMenu();
  userMenuController = initUserMenu('[data-user-menu-trigger]');
}

/**
 * Destroy user menu component
 */
function destroyUserMenu() {
  if (userMenuController) {
    userMenuController.destroy();
    userMenuController = null;
  }
}

/**
 * Update header for current page (set active nav, etc.)
 * @param {string} currentPage - Current page identifier
 */
export function setCurrentPage(currentPage) {
  if (!headerElement) return;

  // Update any page-specific header elements
  const newListingBtn = headerElement.querySelector('.header__new-listing');
  if (newListingBtn) {
    // Show on marketplace, hide on create-listing
    newListingBtn.classList.toggle('is-hidden', currentPage === 'create-listing');
  }
}

/**
 * Get header element
 * @returns {HTMLElement|null}
 */
export function getHeader() {
  return headerElement;
}

/**
 * Cleanup header (remove event listeners)
 */
export function destroyHeader() {
  window.removeEventListener('auth:login', handleAuthChange);
  window.removeEventListener('auth:logout', handleAuthChange);
  window.removeEventListener('auth:restore', handleAuthChange);
  destroyUserMenu();
  messageDockController?.destroy();
  messageDockController = null;
  headerElement = null;
}