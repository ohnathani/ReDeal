# ReDeal — Image Sources & Policy

**Last updated:** 2026-12-02

## Policy

- All product/category imagery is stored **locally** under `assets/images/` — the app
  makes **zero external image requests at runtime** (no hotlinking, no API keys in
  frontend code).
- Preferred sources for new photos: **Unsplash** or **Pexels** (both free to use,
  no attribution required), downloaded directly and committed locally.
- **Never** use AI-generated images. **Never** use placeholder/fake images for real
  listings — every seed product must have a real photo of the item.
- Optimization is manual (no build tooling): ship reasonably compressed JPGs
  (target ≤ 150 KB per product photo) and record the final size below.
- Cards use `loading="lazy"`; hero/main images are eager with an error fallback.
- `assets/images/placeholder.svg` is the only allowed "no image" fallback (used when
  a user creates a listing without an image URL).

## Current inventory

### Placeholder / brand

| File | Used for | Source | License |
|---|---|---|---|
| `assets/images/placeholder.svg` | Fallback when a listing has no image (created by project, 2026-12-01) | Hand-written SVG by project | Project |
| `assets/images/logo.svg` | Site logo | Project (note: wraps a base64 PNG, 24 KB) | Project |
| `assets/images/redeal-logo-light.png`, `redeal-logo-dark.png` | Header wordmark variants (user-provided, 2026-12-02; cropped to visible bounds) | User-provided | User-provided |
| `assets/images/favicon.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` | Browser and PWA icons (user-provided cube artwork, resized as needed) | User-provided | User-provided |

### Product photos (seed catalog, referenced by `js/data/products.js`)

Pre-existing project assets (origin: project repo, committed 2026-11-05). All local
JPGs, total ≈ 1.06 MB:

| File | Size (bytes) | Product |
|---|---|---|
| `assets/images/products/vintage-denim-jacket.jpg` | 163,062 | #1 Vintage Denim Jacket |
| `assets/images/products/mountain-bike-trek-marlin-5.jpg` | 123,893 | #2 Mountain Bike |
| `assets/images/products/ikea-malm-bed-frame-queen.jpg` | 129,086 | #3 Bed frame |
| `assets/images/products/vintage-omega-seamaster-watch.jpg` | 78,822 | #4 Watch |
| `assets/images/products/mechanical-keyboard-keychron-k2.jpg` | 91,242 | #5 Keyboard |
| `assets/images/products/mid-century-modern-chair.jpg` | 71,824 | #6 Chair |
| `assets/images/products/retro-game-console-bundle.jpg` | 71,781 | #7 Console bundle |
| `assets/images/products/basketball.jpg` | 71,515 | #8 Basketball |
| `assets/images/products/coffee-table.jpg` | 59,856 | #9 Coffee table |
| `assets/images/products/vintage-leather-messenger-bag.jpg` | 55,227 | #10 Bag |
| `assets/images/products/harry-potter-box-set.jpg` | 53,558 | #11 Book set |
| `assets/images/products/designer-sunglasses-rayban-wayfarer.jpg` | 39,332 | #12 Sunglasses |
| `assets/images/products/wireless-earbuds.jpg` | 36,364 | #13 Earbuds |
| `assets/images/products/canon-ae1-film-camera.jpg` | 33,046 | #14 Camera |
| `assets/images/products/ceramic-plant-pots-set.jpg` | 28,396 | #15 Plant pots |

### Category photos (homepage category shortcut chips, `src/HomePage.jsx`)

Direct-downloaded from Unsplash on 2026-12-01 at `?w=400&q=75&fm=jpg&fit=max`
(pre-compressed JPGs, stored locally — never hotlinked). All under the
[Unsplash License](https://unsplash.com/license) (free to use, no attribution
required, commercial use allowed, no resale of unaltered copies):

| File | Size (bytes) | Category | Source image URL | Author (Unsplash) | Photo page |
|---|---|---|---|---|---|
| `assets/images/categories/electronics.jpg` | 13,472 | electronics | https://images.unsplash.com/photo-1498049794561-7780e7231661?w=400&q=75&fm=jpg&fit=max | Christopher Gower (@cgower) | https://unsplash.com/photos/_aXa21cf7rY |
| `assets/images/categories/clothing.jpg` | 34,607 | clothing | https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=400&q=75&fm=jpg&fit=max | Clark Street Mercantile (@mercantile) | https://unsplash.com/photos/P3pI6xzovu0 |
| `assets/images/categories/furniture.jpg` | 15,848 | furniture | https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=400&q=75&fm=jpg&fit=max | Phillip Goldsberry (@phillipgold) | https://unsplash.com/photos/fZuleEfeA1Q |
| `assets/images/categories/books.jpg` | 26,123 | books | https://images.unsplash.com/photo-1512820790803-83ca734da794?w=400&q=75&fm=jpg&fit=max | Daria Nepriakhina (@epicantus) | https://unsplash.com/photos/xY55bL5mZAM |
| `assets/images/categories/sports.jpg` | 29,004 | sports | https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=400&q=75&fm=jpg&fit=max | Braden Collum (@bradencollum) | https://unsplash.com/photos/9HI8UJMSdZA |
| `assets/images/categories/accessories.jpg` | 28,245 | accessories | https://images.unsplash.com/photo-1523170335258-f5ed11844a49?w=400&q=75&fm=jpg&fit=max | John Torcasio (@johntorcasio) | https://unsplash.com/photos/TJrkkhdB39E |

Total: 147,299 bytes (~144 KB) for all six category thumbnails.

### Change log

- 2026-12-01: removed the only external runtime image URL (Unsplash fallback in
  `js/pages/CreateListing.js`) — listings without an image now use the local
  `assets/images/placeholder.svg`. Added this document.
- 2026-12-01 (P3-02): added the six category photos above, wired into the homepage
  category shortcut chips as 28px circular thumbnails (`src/HomePage.jsx`,
  `.category-shortcuts__thumb` in `css/components.css`). Decision: the planned
  `assets/images/products_new/` directory is NOT needed — all 15 seed products
  already ship with local real photos under `assets/images/products/` (see
  inventory above), so no duplicate downloads were made.
