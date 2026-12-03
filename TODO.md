# TODO.md

Task tracking for the ReDeal project.

## Conventions

- **Status**: `[ ]` = Not started, `[~]` = In progress, `[x]` = Done
- **Priority**: `HIGH` / `MED` / `LOW`
- **Type**: `FEAT` (feature), `FIX` (bug), `TECH` (tech debt), `DOCS` (documentation)
- **Reference**: Link to related files or issues

---

## Existing Unfinished Features

| Status | Priority | Type | Task | Details |
|--------|----------|------|------|---------|
| `[ ]` | MED | FEAT | Request system follow-through | Requests can be posted and filtered; seller inbox and accept/decline are not built (deferred in `IMPLEMENTATION_LOG.md`) |
| `[ ]` | MED | FEAT | Edit / delete / archive listing | Deferred from Phase 3 |
| `[ ]` | MED | FEAT | Image upload for listings | Create Listing accepts an image URL only |
| `[ ]` | LOW | FEAT | Draft auto-save in Create Listing | Progress is saved only on submit |
| `[ ]` | MED | FEAT | Realtime messaging | Messages persist in Supabase for signed-in users; live delivery/notifications still need realtime subscriptions |

---

## Known Bugs

*No confirmed bugs. Items to check:*

| Status | Priority | Type | Task | Details |
|--------|----------|------|------|---------|
| `[x]` | LOW | FIX | Verify header search on `index.html` and `product.html` | Done 2026-12-01 (P1-02): header search wired on `product.html` and `profile.html` (submits to `marketplace.html?q=`); homepage search is handled by the React homepage |
| `[x]` | MED | FIX | Homepage cart link vanished on some React re-renders ("two cart states") | Done 2026-12-01 (P4 follow-up): cart link now rendered natively by React (`CartNavLink` in `src/HomePage.jsx`) instead of DOM injection from `src/main.jsx`; regression test in `tools/test_phase11.py` (51/51 PASS) |
| `[x]` | LOW | FIX | Category pills/chips lost top border on hover/focus (clipped by scroll row) | Done 2026-12-01: `overflow-x: auto` rows computed `overflow-y: auto` with `padding-top: 0`, clipping hover lift + focus ring; added `padding-top: var(--space-sm)` to `.category-shortcuts__list`, `.requests-chips`, `.gallery__thumbs`, `.recently-viewed__list`; `tools/test_scroller_clip.py` 35/35 PASS |

---

## Technical Debt

| Status | Priority | Type | Task | Details |
|--------|----------|------|------|---------|
| `[x]` | MED | TECH | Verify Phase 4 in the browser | Done 2026-12-01: full browser audit + journey regression recorded in `IMPLEMENTATION_LOG.md` (14 journeys, 9 routes, console clean) |
| `[ ]` | HIGH | TECH | Apply and verify Supabase schema | Apply both migrations to the connected project, set Auth redirect URLs, then verify account creation and RLS policies against a test account |
| `[x]` | MED | TECH | Replace browser password auth | Done 2026-12-02: Supabase Auth now handles real accounts; first startup strips passwords from legacy local accounts while preserving their non-password profile details |
| `[x]` | MED | DOCS | Bring README and ARCHITECTURE up to date | Done 2026-12-01 (P3-07): structure, tokens, asset layout, security note refreshed |
| `[x]` | LOW | TECH | Cross-tab favorites sync | Done (P2-05): `storage` event listener in `js/utils/favorites.js` syncs favorites across tabs |
| `[ ]` | LOW | TECH | Multi-image gallery support | Extend product data model to support multiple images |
| `[ ]` | LOW | TECH | Figma design directory cleanup | Remove or archive `figma_design/` directory (confirm with user before deleting) |
| `[ ]` | LOW | TECH | Convert product photos to WebP | Local JPGs added about 1 MB to the repo (noted in the log for Phase 9 polish) |
| `[x]` | LOW | TECH | Accessibility audit | Done 2026-12-01 (P3-05): 9 routes × 6 widths (1440/1280/1024/768/390/360), anon + authed — zero h-overflow, 44×44px targets, one visible h1, skip link first, AA contrast, keyboard modal flows; see `IMPLEMENTATION_LOG.md` |
| `[ ]` | LOW | TECH | TeleportHQ cleanup | Planned as Phase 6 in the log |

---

## Suggested Improvements

| Status | Priority | Type | Task | Details |
|--------|----------|------|------|---------|
| `[x]` | HIGH | FEAT | Create base HTML structure | Create `index.html` with semantic structure, skip link, header/main/footer |
| `[x]` | HIGH | FEAT | Set up CSS foundation | Create `css/variables.css`, `css/main.css`, `css/components.css` with Electric Violet design tokens |
| `[x]` | HIGH | FEAT | Set up JS foundation | Create `js/main.js`, `js/utils/dom.js`, `js/utils/events.js` |
| `[x]` | MED | FEAT | Create reusable components | Button, Card, Form, Modal components in `js/components/` |
| `[x]` | MED | TECH | Configure .gitignore | Add appropriate exclusions per AGENTS.md |
| `[ ]` | MED | FEAT | Add icon system | The same SVGs are pasted into every page; create an SVG sprite sheet and `Icon` component |
| `[ ]` | MED | FEAT | Search improvements | Debounced search and suggestions |
| `[ ]` | LOW | DOCS | Add component documentation | Document each component with usage examples |
| `[ ]` | LOW | FEAT | Add responsive navigation | Mobile hamburger menu with keyboard support |
| `[ ]` | LOW | FEAT | Add theme support | Light/dark mode with CSS variables and localStorage |
| `[ ]` | LOW | FEAT | Rating/review system | Seller and product ratings |
| `[ ]` | LOW | FEAT | PWA enhancements | Offline support, install prompt |

---

## Prioritized Tasks (Next Steps)

1. ~~**P3-06 final regression** — 14 journeys at 6 widths + both Selenium suites + console SEVERE=0~~ **Done 2026-12-01**: smoke 43/43, animations 21/21, 9-route × 6-width sweep 32/32, journey suites green, console SEVERE=0 (results in `IMPLEMENTATION_LOG.md` P3-06)
2. **Request system** — seller inbox, accept/decline (deferred, P3-04: needs a backend)
3. **Edit / delete listing** (deferred, P3-04)
4. **Image upload for listings** (deferred, P3-04: client-side only possible, storage limits)
5. **Search improvements** — debounced, suggestions
6. **Icon system** — remove duplicated SVG markup
7. **Rating/review system**
8. **PWA enhancements**

---

## Completed

| Date | Task | Notes |
|------|------|-------|
| 2026-12-03 | Supabase user data integration | Added local migrations and client integration for profiles/listings, favorites, cart, requests, conversations/messages, and preferences. Applying schema was blocked by the database safety approval; live project remains empty/unverified. |
| 2026-11-04 | Initialize documentation system | Created AGENTS.md, CLAUDE.md, README.md, ARCHITECTURE.md, TODO.md, CHANGELOG.md, .claude/rules/*, .claude/settings.json, .gitignore |
| 2026-11-04 | Update to Electric Violet design system | Updated all docs, rules, and created css/variables.css with new palette |
| 2026-11-04 | Create base project structure | Created index.html, css/ (variables.css, main.css, components.css), js/ (main.js, utils/, components/) |
| 2026-11-04 | Implement core components | Button, Card (ProductCard, FeatureCard), Modal with confirm/alert helpers |
| 2026-11-04 | Set up utility modules | dom.js, events.js with delegation, debounce, throttle, focus trap, etc. |
| 2026-11-04 | Create favicon assets | favicon.svg, apple-touch-icon.svg, manifest.json, generate-favicons.html |
| 2026-11-04 | Phase 1: Project Setup & Base Architecture | Complete foundation with design system, component library, shared data layer |
| 2026-11-04 | Phase 2: Product Detail Page | Gallery, product info, seller card, favorite toggle, Message Seller/Make Offer modals, share, responsive |
| 2026-11-04 | Luna Review 1 fixes | Git integrity, imports, bottom nav, modal buttons, duplicate H1, touch targets |
| 2026-11-04 | Luna Review 2 fixes | Hardcoded colors, gallery counter, PWA icons, thumbnail errors, prompt/alert replacement |
| 2026-11-04 | Luna Review 3 fixes | P0 modal regression, share fallback inline JS, PWA manifest routes, log accuracy |
| 2026-11-05 | Phase 3: Create Listing | Form, validation, localStorage persistence; closed after browser smoke test (10/10 pass) |
| 2026-11-05 | Phase 4: Authentication (implemented) | Login, signup, session, route guards, header auth, per-user favorites, profile page, guest bypass; Luna Review 14 fixes applied. Browser verification not yet recorded |
| 2026-11-05 | Real product images | 15 local photos replace SVG placeholders |
| 2026-11-22 | Requests page | Post form, category chips, search, sample requests |
| 2026-11-22 | Messages page | Conversation list, thread, quick replies; replies simulated |
| 2026-11-22 | Page consistency fixes | Requests page uses shared layout; logo removed from messages; `header__auth` added to login/signup; favicon tool moved to `tools/`; `sell.html` removed; manifest paths fixed (console clean on Requests page) |
| 2026-12-01 | React/Vite homepage migration + improvement program (P0–P3) | Homepage migrated to React/Vite with scroll feedback and reveals; XSS escaping, `[hidden]` guards, overflow fixes, modal single-open guard, header search wiring, `?redirect=` support, site-wide toast, local placeholder image, CSS-only microinteractions (reduced-motion safe), category photos + `IMAGE_SOURCES.md`, recently-viewed strip, full responsive/a11y sweep (P3-05), and final regression (P3-06: smoke 43/43, animations 21/21, console SEVERE=0) — all browser-verified; see `IMPLEMENTATION_PLAN.md` / `IMPLEMENTATION_LOG.md` |
| 2026-12-01 | Phase 11: shopping cart + dedicated settings page (P4) | Cart (localStorage IDs, qty=1 unique listings, live price recalc, unavailable blocks checkout, honest prototype checkout) + right-side nav badge; settings.html separated from profile with only real/persisted controls (motion, toasts, message notifications) and honest Planned/Unavailable markers; homepage cart-link two-states bug fixed (React-native `CartNavLink`); `tools/test_phase11.py` 51/51 PASS, smoke 48/48 (11 routes) + animations 21/21, console errors 0; see `IMPLEMENTATION_PLAN.md` / `IMPLEMENTATION_LOG.md` |

---

*Update this file as work progresses. Keep it honest — don't invent tasks without evidence.*
