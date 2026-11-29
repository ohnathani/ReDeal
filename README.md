# ReDeal

A static frontend project for CMSC 3 coursework. The homepage is built with React; the remaining pages are being migrated incrementally and still use vanilla JavaScript.

## Features

- Semantic HTML5 structure
- Mobile-first responsive design
- Accessible (WCAG 2.1 AA)
- React-powered homepage with shared local data and browser storage
- Homepage scroll progress and motion-aware staggered reveals
- Existing static pages remain available during the incremental migration
- Clean, maintainable code organization
- **Electric Violet** design system (centralized in `css/variables.css`)

## Tech Stack

- **HTML5** — Semantic markup
- **CSS3** — Custom properties, Grid, Flexbox, mobile-first
- **React** — Homepage components and state
- **Vanilla JavaScript (ES modules)** — Existing secondary pages and shared data
- **Vite** — Development server and multi-page production build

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
| Border | `--color-border` | `#EAE7F0` |

All design tokens are defined in `css/variables.css` — the single source of truth.

## Installation & Setup

Install Node.js 20.19+ (or 22.12+), then install the project dependencies:

```bash
npm install
```

### Run Locally

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd "ReDeal CMSC 3"
   ```

2. Start the Vite development server:
   ```bash
   npm run dev
   ```
3. Open the local URL printed by Vite. Build the static site with:
   ```bash
   npm run build
   ```
   The build includes all nine HTML page entries and copies static assets into `dist/`.

### Homepage Browser Checks

Run `python .\tools\test_homepage_animations.py` to build the site and check homepage animations, scroll progress, reduced motion, and responsive layout in Chrome or Edge. The Python Selenium package and a supported browser must be installed.

## Project Structure

```
ReDeal CMSC 3/
├── index.html              # Main entry point
├── src/
│   ├── main.jsx            # React entry point for the homepage
│   └── HomePage.jsx        # Homepage components and interactions
├── vite.config.js          # Multi-page build configuration
├── package.json            # React and Vite scripts/dependencies
├── package-lock.json       # Reproducible npm dependency versions
├── css/
│   ├── main.css           # Primary stylesheet
│   ├── components.css     # Reusable component styles
│   └── variables.css      # CSS custom properties (design tokens)
├── js/
│   ├── components/        # Shared components for pages not yet migrated
│   ├── data/              # Product, category, authentication, and storage modules
│   ├── pages/             # Vanilla JavaScript page controllers
│   └── utils/             # Shared browser helpers
├── assets/
│   ├── images/            # Image assets
│   ├── fonts/             # Local fonts (if any)
│   └── icons/             # Icon files (SVG preferred)
├── .claude/
│   ├── rules/             # Claude Code rules
│   └── settings.json      # Claude Code settings
├── AGENTS.md              # General AI agent instructions
├── CLAUDE.md              # Claude Code specific instructions
├── ARCHITECTURE.md        # Architecture documentation
├── TODO.md                # Task tracking
├── CHANGELOG.md           # Version history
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
