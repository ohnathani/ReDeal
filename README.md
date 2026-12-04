# ReDeal

A static frontend project for CMSC 3 coursework. The homepage is built with React; the remaining pages are being migrated incrementally and still use vanilla JavaScript.

## Features

- Semantic HTML5 structure
- Mobile-first responsive design (verified at 1440/1280/1024/768/390/360)
- Accessible (WCAG 2.1 AA: 44×44px touch targets, skip links, one visible h1 per page, AA contrast)
- React-powered homepage with shared catalog data and browser-cached account state
- Supabase-backed accounts, profiles, owner-managed listings, favorites, cart, requests, messages, and preferences (requires project schema/configuration)
- Signup links to readable Terms of Service and Privacy Policy prototype disclosures
- Homepage scroll progress and motion-aware staggered reveals
- Real local photo library (homepage category chips + product photos; sources in `IMAGE_SOURCES.md`, zero external image requests)
- Recently-viewed strip on product pages
- Shopping cart (`cart.html`): Add to Cart on cards and product pages, right-side header cart icon with live count badge, account-synced listing IDs with live price recalculation, unique-listing qty=1, unavailable listings block checkout, honest prototype checkout (no payments)
- Dedicated Settings page (`settings.html`): account info, motion + notification preferences (persisted, reset-to-defaults), honest Planned/Unavailable markers — nothing faked; profile keeps only identity editing
- Existing static pages remain available during the incremental migration
- Clean, maintainable code organization
- **Electric Violet** design system (centralized in `css/variables.css`)

## Tech Stack

- **HTML5** — Semantic markup
- **CSS3** — Custom properties, Grid, Flexbox, mobile-first
- **React** — Homepage components and state
- **Vanilla JavaScript (ES modules)** — Existing secondary pages and shared data
- **Vite** — Development server and multi-page production build
- **Supabase** — Authentication and RLS-protected account and marketplace data

## Design System

**Electric Violet** is the official ReDeal brand identity.

| Role | Token | Value |
|------|-------|-------|
| Primary | `--color-primary` | `#5E17EB` |
| Primary Hover | `--color-primary-hover` | `#4710BD` |
| Selected/Highlight | `--color-lavender` | `#EEE7FF` |
| Subtle Background | `--color-lavender-soft` | `#F8F5FF` |
| Background | `--color-background` | `#F7F6FA` |
| Surface | `--color-surface` | `#FFFFFF` |
| Text | `--color-text` | `#191522` |
| Secondary text | `--color-text-secondary` | `#6B6675` |
| Muted text | `--color-text-muted` | `#6B6675` |
| Border | `--color-border` | `#EAE7F0` |

All design tokens are defined in `css/variables.css` — the single source of truth.

## Installation & Setup

Install Node.js 20.19+ (or 22.12+).

### Run Locally

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd "ReDeal CMSC 3"
   ```

2. Create a Supabase project, then run all four SQL files in `supabase/migrations/` in filename order in the Supabase SQL Editor. Supabase Auth owns the `auth.users` table; the first migration adds private `profiles` and public listings with seller-name snapshots, the second adds favorites, cart items, requests, conversations, messages, and preferences, the third creates the public listing-image bucket with owner-scoped upload and cleanup policies, and the fourth enables Realtime events for requests, conversations, and messages.

3. In Supabase Auth settings, set the site URL and add the local and deployed app URLs to the allowed redirect URLs. Sign-up may require email confirmation, depending on the project’s Auth settings.

4. Copy `.env.example` to the project root as `.env` or `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` using the project URL and publishable key. Vite loads both files automatically, with `.env.local` taking precedence. Never use a Supabase secret or `service_role` key in this frontend.

5. Install dependencies and start the Vite development server:
   ```bash
   npm install
   npm run dev
   ```
   Open the local URL printed by Vite. Build the site with:
   ```bash
   npm run build
   ```
   The build includes all eleven HTML page entries and copies static assets into `dist/`.

Without Supabase configuration, sample listings and guest/demo browsing remain available, but signed-in account features and cross-device sync are unavailable. Existing browser-only accounts cannot be reused with Supabase; during first startup their passwords are removed and their non-password profile details are retained locally under `redeal_legacy_profiles`. Local-only listings are not migrated to Supabase.

### Browser Checks

Run `python .\tools\test_site_smoke.py` for the multi-page smoke suite (guest auth, marketplace filters, listing creation, offers, messages, profile, cart, settings, requests, responsive overflow), `python .\tools\test_phase11.py` for the cart + settings integration suite, `python .\tools\test_homepage_animations.py` for homepage animations, scroll progress, reduced motion, and responsive layout, and `python .\tools\test_scroller_clip.py` to verify horizontal chip/scroll rows don't clip hover/focus states. These suites cover guest/demo flows, not live Supabase auth/RLS; verify against a configured project after applying migrations. The Python Selenium package and a supported browser must be installed.

## Project Structure

```
ReDeal CMSC 3/
├── index.html              # Main entry point (React homepage)
├── cart.html               # Shopping cart page
├── settings.html           # Dedicated settings page
├── src/
│   ├── main.jsx            # React entry point for the homepage
│   └── HomePage.jsx        # Homepage components and interactions
├── vite.config.js          # Multi-page build configuration
├── package.json            # React and Vite scripts/dependencies
├── package-lock.json       # Reproducible npm dependency versions
├── css/
│   ├── main.css           # Primary stylesheet
│   ├── components.css     # Reusable component styles
│   ├── variables.css      # CSS custom properties (design tokens)
│   └── <page>.css         # Per-page styles (login, marketplace, product-detail, …)
├── js/
│   ├── components/        # Shared components for pages not yet migrated
│   ├── data/              # Product, category, authentication, storage, favorites, requests, recently-viewed, cart, settings modules
│   ├── pages/             # Vanilla JavaScript page controllers (incl. Cart.js, Settings.js)
│   └── utils/             # Shared browser helpers (dom, events, toast, favorites, auth-guard)
├── assets/
│   ├── images/
│   │   ├── products/      # 15 local product photos (see IMAGE_SOURCES.md)
│   │   ├── categories/    # 6 local category photos (see IMAGE_SOURCES.md)
│   │   └── placeholder.svg
│   ├── fonts/             # Local fonts (if any)
│   └── icons/             # Icon files (SVG preferred)
├── tools/                 # Selenium smoke + animation suites, favicon generator
├── .claude/
│   ├── rules/             # Claude Code rules
│   └── settings.json      # Claude Code settings
├── AGENTS.md              # General AI agent instructions
├── CLAUDE.md              # Claude Code specific instructions
├── ARCHITECTURE.md        # Architecture documentation
├── TODO.md                # Task tracking
├── CHANGELOG.md           # Version history
├── IMAGE_SOURCES.md       # Attribution/license for every local photo
├── IMPLEMENTATION_PLAN.md # Improvement task table (P0–P4)
├── IMPLEMENTATION_LOG.md  # Dated, browser-verified implementation log
└── .gitignore
```

## Development Guidelines

See [AGENTS.md](AGENTS.md) for complete coding conventions covering:
- HTML, CSS, and JavaScript standards
- **Electric Violet design system** (mandatory)
- Naming conventions
- Accessibility requirements
- Responsive design practices
- Git workflow
- Testing verification steps

## Deployment

Since this is a static frontend project, deploy to any static hosting:
- GitHub Pages
- Netlify
- Vercel
- Cloudflare Pages
- AWS S3 + CloudFront
- Any web server (Apache, Nginx, etc.)

Simply upload the project files (excluding `.git/`, `.claude/settings.local.json`).
