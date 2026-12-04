# ReDeal Project Presentation

Editable 16-slide deck: [ReDeal_Project_Presentation.pptx](ReDeal_Project_Presentation.pptx)

This content outline records the claims used in the deck and the speaker notes included in the `.pptx`. Screenshots under `presentation_assets/screenshots/` were captured from the local Vite site in Microsoft Edge at desktop and mobile viewport sizes. The Settings detail image is a crop of the actual browser capture so the real controls are visible.

## Project status used throughout

- **Implemented:** React homepage; HTML/CSS and vanilla JavaScript secondary pages; product catalog; marketplace search suggestions, category/condition filters and sorting; product detail; favorites; create listing; profile; Messages page and floating message dock; cart with unique listing quantity fixed at one; separate Settings page; responsive styling and motion-aware interactions.
- **Demo / conditional:** guest/demo accounts and listing/message state run in browser storage. Supabase Auth, database, storage and Realtime support are present in code and migrations, but depend on valid project configuration, schema and backend behavior.
- **Not implemented as live services:** payment processing and secure checkout. The checkout is an explanatory prototype action. Seller ratings and identity/listing verification are not enforced.
- **Planned:** richer persistent floating chat controls; validated end-to-end real-time messaging deployment; seller review/rating and verified-listing capabilities; secure checkout.
- **Not claimed:** campus-only access, verified student accounts, multiple uploaded listing photos, or production payment handling.

## Slides and notes

### 1 — ReDeal: A Second-Hand Marketplace Platform

**Slide content:** “Good finds. A smarter second life.” University project framing; CMSC 3. Editable presenter and university placeholders; closing tagline “Buy Better. Sell Smarter. ReDeal.”

**Speaker note:** Introduce ReDeal as a university project focused on second-hand discovery, listing and buyer–seller communication. The team and university names remain editable because the brief did not include them.

### 2 — A focused path from browsing to a deal

**Slide content:** Browse → Connect → Sell. ReDeal is a static multi-page frontend prototype. Guest/demo state runs in-browser; Supabase-backed services need project configuration and schema.

**Speaker note:** Explain that public pages and guest browsing work without Supabase. Account and listing data can use Supabase when configured. Guest/demo state stays local and demo message replies are simulated.

### 3 — Second-hand shopping can feel fragmented

**Slide content:** Discovery can be scattered; comparison needs clear condition and item details; questions need listing context; casual sellers need a manageable listing path. Framed as design motivations, with no statistics.

**Speaker note:** These are problem hypotheses behind the project, not independently validated research findings. No prevalence or market-size claims are made.

### 4 — One connected flow for buyers and sellers

**Slide content:** Scattered discovery → marketplace search/filters; hard-to-assess items → photos/condition/description; contextless questions → product-linked conversation; listing friction → structured form.

**Speaker note:** The diagram maps motivations to implemented interface areas. Cart checkout is a prototype message; a transaction and real-world exchange happen outside the app.

### 5 — Four illustrative users shape the experience

**Slide content:** University students; budget-conscious young adults; casual sellers; second-hand bargain hunters. Each persona includes a goal, pain point and relevant interface support. Personas are labeled illustrative.

**Speaker note:** Personas are prompts, not interview participants. “Campus marketplace” is brand positioning; the app does not verify student identity or restrict access to a university.

### 6 — A responsive marketplace, from home to browse

**Slide content:** Actual homepage and Marketplace browser screenshots at desktop and mobile sizes; navigation, search, category shortcuts and listing grid.

**Speaker note:** The homepage uses React; Marketplace is an HTML page controlled by vanilla JavaScript modules. Navigation and listing layout adapt at narrow widths.

### 7 — Make the next useful listing easier to find

**Slide content:** Actual search suggestion and product detail screenshots. Search, category, condition, sort and favorites are implemented. Product images currently use one main image per listing.

**Speaker note:** Current search checks title, category, description and location. The model does not provide a multi-image listing gallery. Guest/demo favorites stay in local browser storage; account features depend on configuration.

### 8 — A guided form turns an item into a listing

**Slide content:** Actual create-listing screenshot; fields include title, category, condition, price, description, defects, location and image URL. Image upload and multi-photo listing are future work.

**Speaker note:** The form creates listings. Guest/demo data is browser-local; configured authenticated deployments can use Supabase listing and image storage. The current form takes an image URL rather than a native image picker.

### 9 — Seller conversations live beside the listing flow

**Slide content:** Actual Messages page and current floating conversation screenshot. The current dock supports inbox, conversation, send, close and return-to-list actions. Demo reply behavior is simulated; backend delivery depends on Supabase configuration.

**Speaker note:** Realtime subscriptions and message schema are present in project code, but an end-to-end configured deployment needs validation. Persistent, richer window controls remain planned; do not claim minimize/expand behavior as implemented.

### 10 — A cart prototype keeps unique listings distinct

**Slide content:** Actual cart screenshot. Add/remove items, badge, current-catalog price summary, unavailable-item handling, quantity one, no payment processing.

**Speaker note:** Listings are unique, so duplicates are prevented and quantity is fixed at one. Unavailable items block checkout. The checkout action does not collect payment details or process payment.

### 11 — Profile is about identity; Settings is about preferences

**Slide content:** Actual Profile/Favorites and Settings screenshots. Profile includes identity, seller information, listings and favorites; Settings separates appearance and notification preferences. Planned/unavailable settings are explicitly marked.

**Speaker note:** Profile supports identity editing and activity; Settings has real motion/notification preferences plus honest planned/unavailable rows.

### 12 — The buyer journey keeps the next step in reach

**Slide content:** Home → Marketplace → Search/Browse → Product details → Favorite / Add to Cart / Message Seller. Payment and handover remain out of scope.

**Speaker note:** Product context carries into seller contact. The journey ends at purchase intent; ReDeal has no integrated payment, shipping or fulfillment.

### 13 — A static multi-page frontend with optional backend services

**Slide content:** React homepage and vanilla JS/HTML/CSS pages; Vite multi-page build; browser storage; optional Supabase Auth, database and storage; limits of static frontend, configuration requirements and demo payment/messaging.

**Speaker note:** These technologies come from `package.json`, source code, SQL migrations and project documentation. Hosting providers listed as possibilities in README are not presented as active deployments.

### 14 — A scoped feature snapshot—not a benchmark

**Slide content:** Feature matrix compares ReDeal’s current prototype to public guidance for Facebook Marketplace and Carousell across discovery, listing, messaging, favorites and experience. Competitor capabilities may vary by market and account. It is a snapshot, not a score.

**Speaker note:** Meta’s public Marketplace overview describes search/filtering, saving listings, direct seller messages and offers. Carousell documentation describes Best Match ranking, listing photos, chat and offers. ReDeal’s campus framing is not student verification. Sources are linked below.

### 15 — The core is built; trust and transactions remain open

**Slide content:** Current: discovery, listing, responsive/motion-aware UI, dock and Messages page, cart and Settings. Planned/opportunities: richer persistent dock controls, validated real-time deployment, seller ratings, verified identity/listings and secure checkout.

**Speaker note:** The project log records the cart, Settings and first responsive/motion passes as implemented. Realtime code exists, but a working backend deployment needs validation. Checkout remains a placeholder; ratings and verification are not enforced.

### 16 — Every good item can find a next home

**Slide content:** Project value, future vision and tagline “Buy Better. Sell Smarter. ReDeal.” Thank you / questions.

**Speaker note:** Reiterate the value of connected discovery, item context and seller communication. Invite questions about the interface, architecture or next steps in backend/trust development.

## Sources

### Project sources

- [`README.md`](README.md) — project overview, feature summary, stack, setup and limitations.
- [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md) — planned and completed work, including the queued richer floating-chat specification.
- [`IMPLEMENTATION_LOG.md`](IMPLEMENTATION_LOG.md) — implementation history and browser-verified behavior, cart/settings status, and prototype boundaries.
- [`ARCHITECTURE.md`](ARCHITECTURE.md) — multi-page frontend, Supabase integration outline and limitations.
- [`TODO.md`](TODO.md) — remaining project tasks and opportunities.
- [`IMAGE_SOURCES.md`](IMAGE_SOURCES.md) — local product/category image provenance.
- [`package.json`](package.json), [`vite.config.js`](vite.config.js), [`css/variables.css`](css/variables.css), `src/`, `js/`, `supabase/migrations/` — technology and design-system verification.
- Browser screenshots: [`presentation_assets/screenshots/`](presentation_assets/screenshots/).

### Public competitor sources (accessed 2026-12-04)

- Meta, [Introducing Marketplace: Buy and Sell With Your Local Community](https://about.fb.com/news/2016/10/introducing-marketplace-buy-and-sell-with-your-local-community/) — search/filter, save, seller messaging and offers; also notes Marketplace does not facilitate payment/delivery in that announcement.
- Carousell Help Centre, [Best Match search](https://support.carousell.com/hc/en-us/articles/360053182734-Best-Match-Get-better-and-relevant-search-results-with-our-new-search-algorithm) — search ranking factors and sort behavior.
- Carousell Help Centre, [How do I sell on Carousell?](https://support.carousell.com/hc/en-us/articles/115006246207-How-do-I-sell-on-Carousell) — listing workflow; up to ten photos described for mobile app.
- Carousell Help Centre, [How do I buy on Carousell?](https://support.carousell.com/hc/en-us/articles/115006305247-How-do-I-buy-on-Carousell) — buyer–seller chat and offer flow.
- Carousell, [Guide to new users](https://blog.carousell.com/carousell-pro-tips/selling-guide/new-users-carousell-guide-all-you-need-know/) — browsing, filters, saved/liked items and chat guidance.

## Supporting files

- Editable deck: `ReDeal_Project_Presentation.pptx`
- Browser capture script: `presentation_assets/capture_screenshots.py`
- Slide build script: `presentation_assets/build_presentation.py`
- Rendered slide images for visual inspection: `presentation_assets/rendered/`
- Standalone vector companions to the editable diagrams: [`presentation_assets/diagrams/`](presentation_assets/diagrams/).
