# CHANGELOG.md

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- New listings accept validated item-photo uploads with previews; authenticated photos use Supabase Storage and guest photos persist locally
- Sellers can edit and remove their own listings from Profile; remote listing ownership is enforced by Supabase row-level security
- Message Seller opens the matching Messages conversation with the listing attached as product context
- Signed-in requests, conversations, and messages now sync live through Supabase Realtime; messages update in both the inbox and floating chat

### Changed
- Supabase browser configuration now uses the publishable key and supports project-root `.env` as well as `.env.local` (which takes precedence)
- Login now remembers Supabase sessions by default; unchecking Remember me limits the session to the current tab

### 2026-12-02 — Supabase accounts and listings foundation

#### Added
- **Supabase client and schema** — browser configuration via `.env` or `.env.local` plus RLS-protected `profiles` and `listings` tables, profile creation trigger, and ownership policies
- **Supabase authentication** — account creation, sign-in, session restoration, profile edits, and logout; existing local account passwords are removed during migration while non-password profile details are retained and users are notified
- **Remote listings** — authenticated listing creation and active-listing reads on the homepage, marketplace, product detail, profile, and cart, while retaining sample catalog data
- **Setup documentation** — project, migration, redirect URL, and environment variable instructions

#### Limitations
- Existing browser-only listings are not migrated to Supabase; checkout/payment processing and realtime message delivery remain unimplemented

### 2026-12-03 — Supabase account data coverage

#### Added
- **User data tables and services** — migrations for favorites, cart items, requests, conversations, messages, and settings, with row-level security scoped to the owner or conversation participants
- **Account data sync** — signed-in favorites, carts, and preferences sync to Supabase; requests and direct messages persist remotely, while guest/demo flows remain local
- **Private profile access** — profile rows are owner-only; public listings and active requests expose only display-name snapshots
- **Signup legal links** — Terms of Service and Privacy Policy links open their matching sections on a new, accessible prototype disclosures page

#### Limitations
- Database migration approval was denied, so the connected Supabase project still has no application tables; live auth, reads/writes, and RLS cannot work until the migrations are applied
- Signup legal content describes prototype behavior and needs legal review before public or commercial use

### 2026-12-02 — Header branding and favicon refresh

#### Added
- **ReDeal header wordmark** — cropped light/dark logo variants link to the homepage; the dark variant is prepared for the future dark theme
- **Cube favicon and app icons** — replaced page and manifest icon references with the supplied cube artwork; favicon generator now reads the PNG source

### 2026-12-01 — Phase 11: Shopping cart & dedicated settings page (P4, see `IMPLEMENTATION_PLAN.md` / `IMPLEMENTATION_LOG.md`)

#### Added
- **Shopping cart** — `js/data/cart.js` stores product IDs only in localStorage (`redeal_cart`), deduped/validated, with `cart:changed` events and cross-tab `storage` sync; prices are recalculated from the live catalog on every render
- **Cart UI** — Add to Cart buttons on marketplace/homepage cards (`Card.js`, `HomePage.jsx`) and product detail (desktop actions + mobile action bar, `data-action="add-to-cart"`); right-side header cart icon with live count badge (`.header__cart-link`, rightmost `.bottom-nav__item` on mobile) on every page; toast feedback
- **Cart page** — `cart.html` + `js/pages/Cart.js` + `css/cart.css`: item rows (image, title link, seller, condition, unit price, fixed "Qty 1 — unique listing", remove), unavailable listings badged/excluded and blocking checkout, empty state, clear-cart with confirmation modal, subtotal/total summary (no fees — none defined), honest prototype checkout modal (no payment processing, no payment details collected)
- **Dedicated Settings page** — `settings.html` + `js/pages/Settings.js` + `css/settings.css` + `js/data/settings.js` (`redeal_settings` in localStorage): Account (read-only info; password change honestly marked unavailable), Appearance (working motion full/reduced preference applied via `data-motion` + no-`!important` CSS override; dark mode marked Planned), Notifications (working toast + message-reply toggles; the reply toast in `Messages.js` is gated by the messages pref; listings/saved marked Planned), Privacy & Safety (honest prototype notes; block/report unavailable), General (About/Help/Terms modals, reset-to-defaults with confirm, logout)
- **Profile/Settings split** — `profile.html` now has `#edit-profile` (identity form) + an Account section linking to Settings; `profile.html#settings` removed; user menus (vanilla `UserMenu.js` + React `HomePage.jsx`) link Cart → `cart.html`, Settings → `settings.html`
- **Tests** — `tools/test_phase11.py` (51 integration checks: nav badge placement/sync, add from card + product page, duplicate prevention, cart contents/summary/persistence, unavailable-blocks-checkout, clear-confirm, settings persistence across reload, profile separation, homepage cart-link-survives-re-renders regression, 1440/390 overflow, zero console errors); smoke suite extended to 11 routes

#### Fixed
- Horizontal overflow on `product.html` at desktop widths caused by the new Add to Cart button — `.product-actions` now wraps at ≥768px (`css/product-detail.css`)
- **Homepage showed two cart states (cart link/badge vanished on some re-renders)** — root cause: `src/main.jsx` injected the cart link into React-managed DOM, which re-renders wiped. The React homepage now renders it natively (`CartNavLink` in `src/HomePage.jsx`, header right side + bottom-nav last item, live badge via `cart:changed`/`storage`); regression test added to `tools/test_phase11.py` (now 51 checks, all PASS; smoke 48/48, animations 21/21)
- **Category buttons (homepage pills, requests chips) lost their top border on hover/focus** — the horizontal chip rows (`overflow-x: auto` ⇒ `overflow-y` clips) had `padding-top: 0`, so the hover lift and focus ring were clipped at the top edge. Added `padding-top: var(--space-sm)` to `.category-shortcuts__list`, `.requests-chips`, `.gallery__thumbs`, `.recently-viewed__list`; aligned `.requests-chip:focus-visible` with the `--focus-ring-*` tokens; new regression suite `tools/test_scroller_clip.py` (35/35 PASS at 1440/390)

### 2026-12-01 — Cohesion/reliability program (P0–P3, see `IMPLEMENTATION_PLAN.md` / `IMPLEMENTATION_LOG.md`)

#### Added
- **React/Vite homepage migration** — `index.html` → `src/main.jsx` → `src/HomePage.jsx`, multi-page Vite build (`vite.config.js`); scroll progress bar and motion-aware staggered reveals
- **CSS-only microinteractions** (P3-01) — button press/hover, card hover, toast slide-in, focus rings; all animations disabled under `prefers-reduced-motion`
- **Local real-photo library** (P3-02) — 6 category photos in `assets/images/categories/` wired into homepage category chips; per-image attribution in `IMAGE_SOURCES.md` (Unsplash License, no AI-generated images, no API keys, no hotlinking)
- **Recently-viewed strip** (P3-03) — `js/data/recentlyViewed.js` ring buffer (max 8) + strip on product pages, survives reload
- **Site-wide toast** (`js/utils/toast.js`, `role="status"`) replacing the product-page-only toast
- **Local placeholder image** (`assets/images/placeholder.svg`) — zero external requests at runtime
- **Selenium suites** — `tools/test_site_smoke.py` (43 checks), `tools/test_homepage_animations.py` (21 checks)
- **Docs** — `IMPLEMENTATION_PLAN.md`, `IMPLEMENTATION_LOG.md`, `IMAGE_SOURCES.md`

#### Changed
- **Text tokens to AA-safe `#6B6675`** — `--color-text-secondary` / `--color-text-muted` now pass WCAG 2.1 AA (≥4.5:1) on white, background, lavender, and lavender-soft surfaces (P3-05)
- **44×44px touch targets everywhere** (P3-05) — buttons, inputs, selects, nav links, search, breadcrumbs, favorite buttons, carousel dots (44px buttons with `::after` pill), checkbox/radio label rows, auth back link, password toggle, form links
- Header search wired on `product.html` and `profile.html` (P1-02); `?redirect=` honored after login/signup with open-redirect protection (P1-03)

#### Fixed
- **Stored XSS** — `product.image` escaped in `src` attributes; image-URL validator hardened (P0-01)
- `[hidden]` overridden by `display:flex` on product page (not-found block + gallery placeholder) (P0-02)
- Horizontal overflow on `product.html` at 1024/1280 (P0-03)
- **Modal double-open** on rapid clicks — single-open guard (P1-01)
- `delegate()` crash on non-Element event targets (`js/utils/events.js`) (P3-05)
- Missing h1 on `create-listing.html`; not-found state used h2 on `product.html` (P3-05)
- Circular import `auth.js` ↔ `favorites.js`; undefined header/footer height tokens; console noise removed (P1-04/05/06)
- Messages `?product=` deep link persists across refresh (P1-07)

#### Security
- XSS via crafted listing image URL can no longer execute script; malicious URLs render as broken images only (browser-verified 2026-12-01)

#### Verified (2026-12-01 final regression, P3-06)
- `tools/test_site_smoke.py` 43/43 PASS · `tools/test_homepage_animations.py` 21/21 PASS · 9 routes × 6 widths (1440–360) anon + authed: zero h-overflow, 44×44px targets, one visible h1, skip link first, AA contrast — 32/32 · journey suites audit2–5 green · console SEVERE = 0

---

### Added
- Initial documentation system (AGENTS.md, CLAUDE.md, README.md, ARCHITECTURE.md, TODO.md, CHANGELOG.md)
- Claude Code rules (.claude/rules/html.md, .claude/rules/css.md, .claude/rules/javascript.md)
- Claude Code settings (.claude/settings.json)
- Git ignore configuration (.gitignore)
- **Electric Violet design system** — New brand identity with centralized design tokens in `css/variables.css`
- **Base project structure** — `index.html`, CSS foundation (`variables.css`, `main.css`, `components.css`), JS foundation (`main.js`, `utils/dom.js`, `utils/events.js`)
- **Core components** — Button, Card (ProductCard, FeatureCard), Modal with confirm/alert helpers in `js/components/`
- **Favicon assets** — favicon.svg, apple-touch-icon.svg, manifest.json, generate-favicons.html
- **Phase 1: Project Setup & Base Architecture** — Complete foundation with design system, component library, shared data layer
- **Phase 2: Product Detail Page** — Full product detail experience with gallery, product info, seller card, favorite toggle, Message Seller/Make Offer modals, share functionality, responsive design
- **Phase 2 Fixes (Luna Review 1-3)** — Resolved all Priority 0, 1, 2 conditions across 3 reviews
- **Phase 3: Create Listing** (closed 2026-11-05) — `create-listing.html` with validation, localStorage persistence, and Modal-based unsaved-changes confirm; new listings appear in Marketplace and Home
- **Phase 4: Authentication** (implemented 2026-11-05) — `login.html`, `signup.html`, session handling, route guards, header auth area, per-user favorites, profile page, "Continue as Guest" demo bypass. Browser verification for Phase 4 is not recorded in `IMPLEMENTATION_LOG.md`
- **Real product photos** (2026-11-05) — 15 local images in `assets/images/products/` replace SVG placeholders
- **Requests page** (2026-11-22) — `requests.html`, `js/pages/Requests.js`, `css/requests.css`: post-a-request form with validation, category filter chips, request search, sample requests
- **Messages page** (2026-11-22) — `messages.html`, `js/pages/Messages.js`, `css/messages.css`: conversation list with All/Unread tabs, chat thread, quick replies. Replies are simulated and stored only in the browser (prototype)
- **`tools/` folder** — favicon generator moved here as `generate-favicons.html`, `.css`, `.js`

### Changed
- **Deprecated orange branding** (`#BF4408`, `#E65103`, `#2563eb`, `#1d4ed8`) replaced with Electric Violet palette
- Updated all documentation and rules to enforce Electric Violet as the official design system
- **Hardcoded colors eliminated** — All CSS uses design tokens from `variables.css` (added `--color-on-primary`, `--color-success-bg`, `--color-warning-bg`, `--color-error-bg`, `--shadow-action-bar`, `--overlay-backdrop`)
- **PWA manifest routes** — Changed from absolute (`/marketplace`, `/sell`) to relative (`./marketplace.html`, `./sell.html`)
- **Modal handlers** — Fixed async regression causing double-close; alerts now sequence via `onClose` callback
- **Requests page layout** (2026-11-22) — `requests.html` was a standalone preview with `#` links; it now uses the shared header, skip link, bottom nav, footer, meta description and favicon/manifest links
- **Header logo removed from `messages.html`** — no page shows the logo now, so headers are consistent
- **`login.html` and `signup.html`** — added the `header__auth` container used by the other pages
- **Favicon generator** — moved to `tools/`; inline `onclick` and hardcoded colors removed (now uses tokens from `variables.css`); fixed blank canvas previews

### Fixed
- Homepage bottom nav `preventDefault()` blocking navigation
- Modal submit buttons not initially disabled
- Duplicate H1 in `product.html`
- Share/back buttons < 44×44px touch targets
- Favorites sync documentation corrected (same-document only)
- Gallery counter removed (single image per product)
- Missing PWA icons created (favicon.svg, apple-touch-icon.svg, manifest SVG icons)
- Missing thumbnail error handler added
- Native `prompt()`/`alert()` replaced with Modal component helpers
- Implementation log accuracy — all claims downgraded to "Manually Tested (unverified)" without browser evidence
- **`assets/manifest.json` paths** (2026-11-22) — icon, shortcut and `start_url` paths are now relative to the `assets/` folder; removes the 404 for `icon-192.svg` and the manifest warning in the console
- **"Product Not Found" on valid product URLs** (DEFERRED-1) — fixed via String coercion in product lookup (2026-11-05)

### Removed
- **`sell.html`** (2026-11-22) — redirect page deleted; the manifest shortcut now points to `create-listing.html`

---

## [1.0.0] - 2026-11-04

### Added
- Project initialization
- Initial README.md with project name

---

## Template for Future Releases

## [X.Y.Z] - YYYY-MM-DD

### Added
- New features

### Changed
- Changes in existing functionality

### Deprecated
- Soon-to-be removed features

### Removed
- Now removed features

### Fixed
- Bug fixes

### Security
- Vulnerability fixes

---

*Do not fabricate historical changes. Only document actual changes as they happen.*
