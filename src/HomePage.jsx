import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getCategoryName } from '../js/data/categories.js';
import { getCurrentUser, logout } from '../js/data/auth.js';
import { mergeRemoteProducts, products } from '../js/data/products.js';
import { fetchRemoteListings } from '../js/data/listings.js';
import { getFavorites, toggleFavorite } from '../js/utils/favorites.js';
import { isInCart, addToCart, getCartCount, mountCartBadges } from '../js/data/cart.js';
import { showToast } from '../js/utils/toast.js';
import { trapFocus } from '../js/utils/events.js';
import { mountMessageDock } from '../js/components/MessageDock.js';

const homeCategories = ['electronics', 'clothing', 'furniture', 'books', 'sports', 'accessories'];

function hasReducedMotionPreference() {
  return document.documentElement.dataset.motion === 'reduced'
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const features = [
  {
    title: 'Browse & Discover',
    content: 'Search thousands of listings from verified student sellers.',
    icon: <><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></>,
  },
  {
    title: 'Chat Securely',
    content: 'Message sellers directly in-app. No phone numbers needed.',
    icon: <><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/><path d="M12 15h.01"/></>,
  },
  {
    title: 'Post a Request',
    content: "Can't find it? Let sellers know what you're looking for.",
    icon: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/></>,
  },
  {
    title: 'Safe Transactions',
    content: 'Meet on campus or use verified pickup points. Your safety first.',
    icon: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>,
  },
];

function readTourComplete() {
  try {
    return window.localStorage.getItem('redeal-home-tour') === 'done';
  } catch (error) {
    console.warn('Could not read the homepage tour state:', error);
    return true;
  }
}

const CART_ICON = (
  <svg className="icon icon--md" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="9" cy="21" r="1" />
    <circle cx="20" cy="21" r="1" />
    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
  </svg>
);

/**
 * Cart link rendered by React itself (header topbar right side / bottom nav
 * rightmost item) so React re-renders can never drop or duplicate it.
 * Count syncs via cart:changed + cross-tab storage events.
 */
function CartNavLink({ variant }) {
  const [count, setCount] = useState(() => getCartCount());

  useEffect(() => {
    mountCartBadges();
    const sync = () => setCount(getCartCount());
    const onStorage = (event) => {
      const currentUser = getCurrentUser();
      if (event.key === 'redeal_cart' || (currentUser && event.key === `redeal_cart_${currentUser.id}`)) sync();
    };
    window.addEventListener('cart:changed', sync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('cart:changed', sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const isCartPage = /(^|\/)cart\.html$/.test(window.location.pathname);
  const label = count === 1 ? 'Cart, 1 item' : `Cart, ${count} items`;
  const current = isCartPage ? { 'aria-current': 'page' } : {};

  if (variant === 'bottom') {
    return (
      <a href="cart.html" className="bottom-nav__item" data-cart-link="" aria-label={label} {...current}>
        <span className="bottom-nav__icon" aria-hidden="true">{CART_ICON}</span>
        <span>Cart</span>
        <span className="nav-badge" data-cart-count="" hidden={count === 0}>{count}</span>
      </a>
    );
  }
  return (
    <a href="cart.html" className="header__cart-link" data-cart-link="" aria-label={label} {...current}>
      <span className="header__cart-icon" aria-hidden="true">{CART_ICON}</span>
      <span className="visually-hidden">Cart</span>
      <span className="nav-badge" data-cart-count="" hidden={count === 0}>{count}</span>
    </a>
  );
}

function HomeHeader({ user }) {
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRoot = useRef(null);
  const trigger = useRef(null);
  const [menuPosition, setMenuPosition] = useState({ left: 12, top: 0 });

  useEffect(() => {
    if (!user || !menuOpen) return undefined;

    const positionMenu = () => {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(280, window.innerWidth - 24);
      setMenuPosition({
        left: Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12)),
        top: rect.bottom + 8,
      });
    };
    const closeOnOutsideClick = (event) => {
      if (!menuRoot.current?.contains(event.target)) setMenuOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        trigger.current?.focus();
      }
    };
    const dropdown = menuRoot.current?.querySelector('.user-menu__dropdown');
    const releaseFocusTrap = dropdown ? trapFocus(dropdown) : () => {};

    positionMenu();
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    window.addEventListener('resize', positionMenu);
    window.addEventListener('scroll', positionMenu, { passive: true });

    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('resize', positionMenu);
      window.removeEventListener('scroll', positionMenu);
      releaseFocusTrap();
    };
  }, [menuOpen, user]);

  const handleSearch = (event) => {
    event.preventDefault();
    const value = query.trim();
    if (value) window.location.href = `marketplace.html?q=${encodeURIComponent(value)}`;
  };

  useEffect(() => {
    const value = query.trim();
    if (!value) return undefined;
    const timeoutId = window.setTimeout(() => {
      window.location.href = `marketplace.html?q=${encodeURIComponent(value)}`;
    }, 300);
    return () => window.clearTimeout(timeoutId);
  }, [query]);

  const handleLogout = async () => {
    try {
      await logout();
      window.location.href = 'index.html';
    } catch (error) {
      console.error('Failed to log out:', error);
      showToast(error.message || 'Could not log out. Please try again.');
    }
  };

  return (
    <header className="header" role="banner">
      <div className="header__topbar">
        <a className="header__brand" href="index.html" aria-label="ReDeal home">
          <img className="header__brand-logo header__brand-logo--light" src="assets/images/redeal-logo-light.png" alt="" width="287" height="88" />
          <img className="header__brand-logo header__brand-logo--dark" src="assets/images/redeal-logo-dark.png" alt="" width="287" height="88" />
        </a>
        <nav className="header__nav" aria-label="Primary navigation">
          <a href="index.html" className="header__nav-link" aria-current="page">Home</a>
          <a href="marketplace.html" className="header__nav-link">Marketplace</a>
          <a href="requests.html" className="header__nav-link">Requests</a>
          <a href="messages.html" className="header__nav-link">Messages</a>
          <a href="profile.html" className="header__nav-link">Profile</a>
        </nav>
        <div className="header__auth">
          {user ? (
            <div className="auth-actions auth-actions--authenticated" ref={menuRoot}>
              <a href="create-listing.html" className="btn btn--primary header__new-listing" aria-label="Create new listing">
                ➕ New Listing
              </a>
              <CartNavLink variant="header" />
              <button
                className="user-menu__trigger"
                type="button"
                ref={trigger}
                aria-label={`Account menu for ${user.name}`}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                onClick={() => setMenuOpen((isOpen) => !isOpen)}
              >
                <span className="avatar avatar--sm">{user.initials}</span>
              </button>
              {menuOpen && (
                <div
                  className="user-menu__dropdown user-menu__dropdown--open"
                  role="menu"
                  aria-orientation="vertical"
                  style={menuPosition}
                >
                  <div className="user-menu__header">
                    <div className="user-menu__avatar"><span className="avatar avatar--md">{user.initials}</span></div>
                    <div className="user-menu__user-info">
                      <div className="user-menu__name">{user.name}</div>
                      <div className="user-menu__email">{user.email}</div>
                      {user.isDemo && <span className="badge badge--guest">Guest Mode</span>}
                    </div>
                  </div>
                  <div className="user-menu__divider" role="separator" />
                  <a className="user-menu__item" href="profile.html" role="menuitem">My Listings</a>
                  <a className="user-menu__item" href="profile.html#favorites" role="menuitem">Favorites</a>
                  <a className="user-menu__item" href="cart.html" role="menuitem">Cart</a>
                  <a className="user-menu__item" href="settings.html" role="menuitem">Settings</a>
                  <div className="user-menu__divider" role="separator" />
                  <button className="user-menu__item user-menu__item--destructive" type="button" role="menuitem" onClick={handleLogout}>
                    Log Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="auth-actions">
              <CartNavLink variant="header" />
              <a href="login.html" className="btn btn--ghost btn--sm">Log In</a>
              <a href="signup.html" className="btn btn--primary btn--sm">Sign Up</a>
            </div>
          )}
        </div>
      </div>
      <form className="header__search" role="search" onSubmit={handleSearch}>
        <svg className="header__search-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="8" />
          <path d="M21 21l-4.35-4.35" />
        </svg>
        <input
          type="search"
          className="header__search-input"
          placeholder="Search items, brands, or requests..."
          aria-label="Search items, brands, or requests"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </form>
    </header>
  );
}

function HeroCarousel({ featuredProducts }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [failedImages, setFailedImages] = useState(() => new Set());

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => setReducedMotion(mediaQuery.matches);
    updatePreference();
    mediaQuery.addEventListener('change', updatePreference);
    return () => mediaQuery.removeEventListener('change', updatePreference);
  }, []);

  useEffect(() => {
    if (paused || reducedMotion) return undefined;
    const intervalId = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % featuredProducts.length);
    }, 5000);
    return () => window.clearInterval(intervalId);
  }, [paused, reducedMotion]);

  const move = (offset) => {
    setActiveIndex((index) => (index + offset + featuredProducts.length) % featuredProducts.length);
  };

  return (
    <div
      className="hero-carousel"
      aria-label="Featured listings"
      aria-roledescription="carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') move(-1);
        if (event.key === 'ArrowRight') move(1);
      }}
    >
      <div className="hero-carousel__viewport">
        {featuredProducts.map((product, index) => (
          <a
            className={`hero-carousel__slide${index === activeIndex ? ' is-active' : ''}`}
            href={`product.html?id=${product.id}`}
            aria-label={`${product.title}, ${product.price}`}
            aria-hidden={index !== activeIndex}
            tabIndex={index === activeIndex ? 0 : -1}
            key={product.id}
          >
            {failedImages.has(product.id) ? (
              <div className="hero-carousel__placeholder" role="img" aria-label={`${product.title} image unavailable`}>
                Image unavailable
              </div>
            ) : (
              <img
                src={product.image}
                alt={product.title}
                loading={index === 0 ? 'eager' : 'lazy'}
                onError={() => setFailedImages((prev) => new Set(prev).add(product.id))}
              />
            )}
            <span className="hero-carousel__details">
              <span className="hero-carousel__category">{getCategoryName(product.category)}</span>
              <span className="hero-carousel__title">{product.title}</span>
              <span className="hero-carousel__price">{product.price}</span>
            </span>
          </a>
        ))}
      </div>
      <div className="hero-carousel__controls">
        <button className="hero-carousel__button" type="button" aria-label="Previous featured listing" data-carousel-direction="-1" onClick={() => move(-1)}>‹</button>
        <div className="hero-carousel__dots" aria-label="Choose featured listing">
          {featuredProducts.map((product, index) => (
            <button
              className={`hero-carousel__dot${index === activeIndex ? ' is-active' : ''}`}
              type="button"
              data-carousel-index={index}
              aria-label={`Show listing ${index + 1}`}
              aria-current={index === activeIndex ? 'true' : undefined}
              key={product.id}
              onClick={() => setActiveIndex(index)}
            />
          ))}
        </div>
        <button className="hero-carousel__button" type="button" aria-label="Next featured listing" data-carousel-direction="1" onClick={() => move(1)}>›</button>
      </div>
    </div>
  );
}

function ProductCard({ product, favoriteIds, onFavorite }) {
  const [imageFailed, setImageFailed] = useState(false);
  const [inCart, setInCart] = useState(() => isInCart(String(product.id)));
  const isFavorite = favoriteIds.has(String(product.id));
  const likes = (Number(product.likes) || 0) + (isFavorite ? 1 : 0);

  useEffect(() => {
    const sync = () => setInCart(isInCart(String(product.id)));
    window.addEventListener('cart:changed', sync);
    return () => window.removeEventListener('cart:changed', sync);
  }, [product.id]);

  const openProduct = () => {
    window.location.href = `product.html?id=${product.id}`;
  };

  return (
    <article
      className="product-card"
      data-id={product.id}
      role="link"
      tabIndex="0"
      aria-label={`View ${product.title}, ${product.price}`}
      onClick={openProduct}
      onKeyDown={(event) => {
        if (event.target.closest('.product-card__favorite, .product-card__cart-btn')) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openProduct();
        }
      }}
    >
      <div className="product-card__image-container">
        {product.image && !imageFailed ? (
          <img
            className="product-card__image"
            src={product.image}
            alt={product.title}
            loading="lazy"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="product-card__placeholder" role="img" aria-label={`${product.title} image unavailable`}>
            Image unavailable
          </div>
        )}
        <div className="product-card__price-tag">{product.price}</div>
        {product.openToOffers && (
          <span className="product-card__offer">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
              <path d="M7 7h.01" />
            </svg>
            <span className="product-card__offer-text">Open to offers</span>
          </span>
        )}
        <button
          className={`product-card__favorite${isFavorite ? ' product-card__favorite--active' : ''}`}
          type="button"
          aria-label={`${isFavorite ? 'Remove from' : 'Add to'} favorites (${likes} ${likes === 1 ? 'like' : 'likes'})`}
          aria-pressed={isFavorite}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onFavorite(product.id);
          }}
        >
          <svg viewBox="0 0 24 24" fill={isFavorite ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
          <span className="product-card__likes" aria-hidden="true">{likes}</span>
        </button>
      </div>
      <div className="product-card__details">
        <div className="product-card__title-row">
          <h3 className="product-card__title">{product.title}</h3>
        </div>
        <p className="product-card__meta">{getCategoryName(product.category)} • {product.timeAgo}</p>
        <div className="product-card__seller-row">
          <div className="product-card__avatar">{product.sellerInitials}</div>
          <span className="product-card__seller-name">{product.sellerName}</span>
        </div>
        <button
          type="button"
          className={`btn btn--secondary btn--sm product-card__cart-btn${inCart ? ' is-in-cart' : ''}`}
          aria-pressed={inCart}
          aria-label={inCart ? `${product.title} is in your cart. Open cart` : `Add ${product.title} to cart`}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            const result = addToCart(String(product.id));
            if (result.added) showToast(`${product.title} added to cart`);
            else window.location.href = 'cart.html';
          }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
          </svg>
          <span>{inCart ? 'In Cart' : 'Add to Cart'}</span>
        </button>
      </div>
    </article>
  );
}

function Tutorial() {
  const [complete, setComplete] = useState(readTourComplete);
  const [activeStep, setActiveStep] = useState(0);
  const spotlight = useRef(null);
  const card = useRef(null);
  const steps = [
    {
      target: '.hero__actions .btn--primary',
      title: 'Browse listings',
      description: 'Start here to find items offered by students nearby.',
    },
    {
      target: window.innerWidth < 768 ? '.fab' : '.hero__actions .btn--ghost',
      title: 'Create a listing',
      description: 'Have something to sell? Post it and reach nearby students.',
    },
    {
      target: '.product-card__favorite',
      title: 'Save an item',
      description: 'Tap the heart to keep listings you like in Favorites.',
    },
  ];

  useEffect(() => {
    if (complete) return undefined;

    const target = document.querySelector(steps[activeStep].target);
    if (!target || !spotlight.current || !card.current) return undefined;

    target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    let frameId = 0;
    const position = () => {
      if (frameId) return;
      frameId = requestAnimationFrame(() => {
        frameId = 0;
        const rect = target.getBoundingClientRect();
        const padding = 8;
        spotlight.current.style.left = `${rect.left - padding}px`;
        spotlight.current.style.top = `${rect.top - padding}px`;
        spotlight.current.style.width = `${rect.width + padding * 2}px`;
        spotlight.current.style.height = `${rect.height + padding * 2}px`;

        const cardWidth = card.current.offsetWidth;
        const cardHeight = card.current.offsetHeight;
        const gap = 16;
        let left = rect.left;
        let top = rect.bottom + gap;
        if (top + cardHeight > window.innerHeight) top = rect.top - cardHeight - gap;
        if (top < gap) top = gap;
        if (left + cardWidth > window.innerWidth - gap) left = window.innerWidth - cardWidth - gap;
        if (left < gap) left = gap;
        card.current.style.left = `${left}px`;
        card.current.style.top = `${top}px`;

        let ancestor = target;
        while (ancestor) {
          if (ancestor.getAnimations().some(({ playState }) => playState === 'running' || playState === 'pending')) {
            position();
            break;
          }
          ancestor = ancestor.parentElement;
        }
      });
    };

    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, { passive: true });
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position);
    };
  }, [activeStep, complete]);

  const finish = () => {
    setComplete(true);
    try {
      window.localStorage.setItem('redeal-home-tour', 'done');
    } catch (error) {
      console.warn('Could not save the homepage tour state:', error);
    }
  };

  if (complete) return null;
  const step = steps[activeStep];

  return (
    <div className="tutorial">
      <div className="tutorial__spotlight" aria-hidden="true" ref={spotlight} />
      <aside className="tutorial__card" role="dialog" aria-modal="true" aria-labelledby="tutorial-title" aria-describedby="tutorial-description" ref={card}>
        <span className="tutorial__step">Step {activeStep + 1} of {steps.length}</span>
        <h2 className="tutorial__title" id="tutorial-title">{step.title}</h2>
        <p className="tutorial__description" id="tutorial-description">{step.description}</p>
        <div className="tutorial__actions">
          <button className="tutorial__skip" type="button" onClick={finish}>Skip tour</button>
          <button
            className="tutorial__next btn btn--primary"
            type="button"
            onClick={() => (activeStep === steps.length - 1 ? finish() : setActiveStep((current) => current + 1))}
          >
            {activeStep === steps.length - 1 ? 'Finish' : 'Next'}
          </button>
        </div>
      </aside>
    </div>
  );
}

function BottomNavigation() {
  return (
    <footer className="footer" role="contentinfo">
      <nav className="bottom-nav" aria-label="Primary navigation">
        <a href="index.html" className="bottom-nav__item bottom-nav__item--active" aria-current="page">
          <svg className="bottom-nav__icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/></svg>
          <span>Home</span>
        </a>
        <a href="marketplace.html" className="bottom-nav__item">
          <svg className="bottom-nav__icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
          <span>Marketplace</span>
        </a>
        <a href="requests.html" className="bottom-nav__item">
          <svg className="bottom-nav__icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/></svg>
          <span>Requests</span>
        </a>
        <a href="messages.html" className="bottom-nav__item">
          <svg className="bottom-nav__icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
          <span>Messages</span>
        </a>
        <a href="profile.html" className="bottom-nav__item">
          <svg className="bottom-nav__icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          <span>Profile</span>
        </a>
        <CartNavLink variant="bottom" />
      </nav>
      <p className="footer__copyright">&copy; 2026 ReDeal. All rights reserved.</p>
    </footer>
  );
}

function ScrollProgress() {
  const progress = useRef(null);

  useEffect(() => {
    let frameId = null;
    const updateProgress = () => {
      if (frameId !== null) return;

      frameId = window.requestAnimationFrame(() => {
        frameId = null;
        const element = progress.current;
        if (!element) return;

        const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
        const value = scrollableHeight > 0
          ? Math.min(1, Math.max(0, window.scrollY / scrollableHeight))
          : 0;
        const percentage = Math.round(value * 100);

        element.style.setProperty('--scroll-progress', String(value));
        element.setAttribute('aria-valuenow', String(percentage));
        element.setAttribute('aria-valuetext', `${percentage}%`);
      });
    };

    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);
    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
    };
  }, []);

  return (
    <div
      className="scroll-progress"
      role="progressbar"
      aria-label="Page scroll progress"
      aria-valuemin="0"
      aria-valuemax="100"
      aria-valuenow="0"
      aria-valuetext="0%"
      ref={progress}
    />
  );
}

export default function HomePage() {
  const [user, setUser] = useState(() => getCurrentUser());
  const [favoriteIds, setFavoriteIds] = useState(() => getFavorites());
  const [homeProducts, setHomeProducts] = useState(() => products.slice(0, 6));
  const [featuredProducts, setFeaturedProducts] = useState(() => products.slice(0, 3));
  const messageDockRef = useRef(null);

  useEffect(() => {
    setFavoriteIds(getFavorites());

    const syncAuth = (event) => {
      const nextUser = event.detail?.user ?? getCurrentUser();
      setUser((currentUser) => {
        if (currentUser === nextUser) return currentUser;
        if (
          currentUser
          && nextUser
          && currentUser.id === nextUser.id
          && currentUser.name === nextUser.name
          && currentUser.email === nextUser.email
          && currentUser.initials === nextUser.initials
          && Boolean(currentUser.isDemo) === Boolean(nextUser.isDemo)
        ) return currentUser;
        if (!currentUser && !nextUser) return currentUser;
        return nextUser;
      });
    };
    const syncFavorites = () => setFavoriteIds(getFavorites());
    window.addEventListener('auth:login', syncAuth);
    window.addEventListener('auth:logout', syncAuth);
    window.addEventListener('auth:restore', syncAuth);
    window.addEventListener('favorites:changed', syncFavorites);
    window.addEventListener('storage', syncFavorites);

    return () => {
      window.removeEventListener('auth:login', syncAuth);
      window.removeEventListener('auth:logout', syncAuth);
      window.removeEventListener('auth:restore', syncAuth);
      window.removeEventListener('favorites:changed', syncFavorites);
      window.removeEventListener('storage', syncFavorites);
    };
  }, []);

  useLayoutEffect(() => {
    const messageDock = mountMessageDock(user);
    messageDockRef.current = messageDock;
    return () => {
      messageDock.destroy();
      messageDockRef.current = null;
    };
  }, []);

  useEffect(() => {
    messageDockRef.current?.setUser(user);
  }, [user]);

  useEffect(() => {
    let active = true;
    fetchRemoteListings()
      .then((remoteProducts) => {
        if (!active) return;
        mergeRemoteProducts(remoteProducts);
        setHomeProducts(products.slice(0, 6));
        setFeaturedProducts(products.slice(0, 3));
      })
      .catch((error) => {
        console.error('Could not load online homepage listings:', error);
        showToast('Online listings could not be loaded. Showing sample listings instead.');
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!('IntersectionObserver' in window) || !('animate' in Element.prototype)) return undefined;
    if (hasReducedMotionPreference()) return undefined;

    const motionStyles = getComputedStyle(document.documentElement);
    const duration = Number.parseFloat(motionStyles.getPropertyValue('--motion-duration-slow'));
    const stagger = Number.parseFloat(motionStyles.getPropertyValue('--motion-stagger'));
    const easing = motionStyles.getPropertyValue('--motion-easing-enter').trim();
    const revealOffset = motionStyles.getPropertyValue('--motion-distance-reveal').trim();

    const targets = Array.from(document.querySelectorAll(
      '.category-shortcuts, .how-it-works .card, .product-card, .trust-card',
    ));
    const revealDelays = new Map();
    targets.forEach((target) => {
      const selector = target.matches('.product-card')
        ? '.product-card'
        : target.matches('.how-it-works .card') ? '.card' : null;
      const siblings = selector
        ? Array.from(target.parentElement.querySelectorAll(selector))
        : [];
      const delay = selector ? Math.min(siblings.indexOf(target) * stagger, stagger * 4) : 0;
      revealDelays.set(target, delay);
    });

    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        if (hasReducedMotionPreference()) {
          currentObserver.unobserve(entry.target);
          return;
        }

        const animation = entry.target.animate(
          [{ transform: `translateY(${revealOffset})` }, { transform: 'translateY(0)' }],
          { duration, delay: revealDelays.get(entry.target) || 0, easing },
        );
        animation.onfinish = () => animation.cancel();
        currentObserver.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -40px 0px', threshold: 0.1 });

    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, []);

  const handleFavorite = (id) => {
    toggleFavorite(String(id));
    setFavoriteIds(getFavorites());
  };

  return (
    <>
      <a href="#main" className="skip-link">Skip to main content</a>
      <ScrollProgress />
      <HomeHeader user={user} />
      <main id="main" className="main" role="main">
        <section className="hero section" aria-labelledby="hero-title">
          <div className="hero__content">
            <h1 id="hero-title" className="hero__title">Your campus marketplace</h1>
            <p className="hero__subtitle">Buy and sell second-hand items with students nearby. Safe, simple, and sustainable.</p>
            <div className="hero__actions">
              <a href="marketplace.html" className="btn btn--primary btn--lg">Browse Marketplace</a>
              <a href="create-listing.html" className="btn btn--ghost btn--lg">Create Listing</a>
            </div>
            <div className="hero__stats" aria-label="Marketplace activity">
              <div className="hero__stat">
                <strong className="hero__stat-value" id="hero-listing-count">{products.length}</strong>
                <span className="hero__stat-label">Items in catalog</span>
              </div>
              <div className="hero__stat">
                <strong className="hero__stat-value" id="hero-category-count">{homeCategories.length}</strong>
                <span className="hero__stat-label">Browse categories</span>
              </div>
              <div className="hero__stat">
                <strong className="hero__stat-value">Campus-safe</strong>
                <span className="hero__stat-label">Meetup options</span>
              </div>
            </div>
          </div>
          <HeroCarousel featuredProducts={featuredProducts} />
        </section>

        <nav className="category-shortcuts section" aria-label="Browse marketplace categories">
          <div className="category-shortcuts__header">
            <h2 className="category-shortcuts__title">Popular categories</h2>
            <a className="category-shortcuts__all" href="marketplace.html">View all</a>
          </div>
          <div className="category-shortcuts__list">
            {homeCategories.map((categoryId) => (
              <a className="category-shortcuts__item" href={`marketplace.html?category=${categoryId}`} key={categoryId}>
                <img
                  className="category-shortcuts__thumb"
                  src={`assets/images/categories/${categoryId}.jpg`}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  width="28"
                  height="28"
                />
                {getCategoryName(categoryId)}
              </a>
            ))}
          </div>
        </nav>

        <section className="how-it-works section" aria-labelledby="how-it-works-title">
          <div className="section-header">
            <h2 id="how-it-works-title" className="section-title">How it works</h2>
          </div>
          <div className="grid grid--2 how-it-works__grid">
            {features.map((feature) => (
              <article className="card card--feature" key={feature.title}>
                <div className="card__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">{feature.icon}</svg>
                </div>
                <h3 className="card__title">{feature.title}</h3>
                <p className="card__content">{feature.content}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="recent-listings section" aria-labelledby="recent-listings-title">
          <div className="section-header">
            <h2 id="recent-listings-title" className="section-title">Recent Listings</h2>
            <a href="marketplace.html" className="btn btn--ghost btn--sm">See all</a>
          </div>
          <div className="marketplace-grid-section">
            <div className="grid grid--2 grid--md-3" id="listings-grid">
              {homeProducts.map((product) => (
                <ProductCard
                  product={product}
                  favoriteIds={favoriteIds}
                  onFavorite={handleFavorite}
                  key={product.id}
                />
              ))}
            </div>
          </div>
        </section>

        <section className="trust-section section" aria-labelledby="trust-title">
          <div className="trust-card">
            <div className="trust-card__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
            </div>
            <div className="trust-card__content">
              <h2 id="trust-title" className="trust-card__title">Built for student safety</h2>
              <p className="trust-card__description">Verified profiles, in-app messaging, and campus-safe meetups. Trade with confidence.</p>
            </div>
            <div className="trust-card__actions">
              <a href="marketplace.html" className="btn btn--primary">Start Exploring</a>
            </div>
          </div>
        </section>
      </main>

      <BottomNavigation />
      <a href="create-listing.html" className="fab" aria-label="List an item">
        <svg className="fab__icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14"/></svg>
      </a>
      <Tutorial />
    </>
  );
}
