/**
 * ReDeal — Shared Product Data
 * Centralized product catalog for the marketplace
 */

import { categories, conditions } from './categories.js';
import { getCreatedProducts } from './storage.js';

// Helper to parse price strings for sorting
function parsePrice(priceStr) {
  const match = priceStr.match(/[\d,]+\.?\d*/);
  return match ? parseFloat(match[0].replace(/,/g, '')) : 0;
}

// Sample product data — all prices in Philippine Peso (₱)
// Each product includes createdAt timestamp for proper sorting
export const seedProducts = [
  {
    id: '1',
    title: 'Vintage Denim Jacket',
    price: '₱1,450',
    category: 'clothing',
    condition: 'good',
    timeAgo: '2h ago',
    sellerName: 'Arjay Cedigo',
    sellerInitials: 'AC',
    sellerRating: 4.9,
    sellerReviews: 124,
    image: 'assets/images/products/vintage-denim-jacket.jpg',
    location: 'Makati, Metro Manila',
    isFavorite: false,
    openToOffers: true,
    likes: 18,
    createdAt: '2026-11-04T10:00:00Z',
    description: 'Authentic vintage denim jacket. High quality cotton, classic fit. Minor fading on the elbows and collar, giving it a beautiful patina. No major tears or stains. Perfect for everyday wear.',
    defects: ['Small repair on left sleeve cuff', 'Fading on collar'],
  },
  {
    id: '2',
    title: 'Mid-Century Modern Chair',
    price: '₱12,000',
    category: 'furniture',
    condition: 'good',
    timeAgo: '5h ago',
    sellerName: 'Carl Saplan',
    sellerInitials: 'CS',
    sellerRating: 4.7,
    sellerReviews: 89,
    image: 'assets/images/products/mid-century-modern-chair.jpg',
    location: 'BGC, Taguig',
    isFavorite: false,
    openToOffers: true,
    likes: 9,
    createdAt: '2026-11-04T07:00:00Z',
    description: 'Iconic mid-century modern lounge chair with ottoman. Walnut frame, original leather cushions. Professionally cleaned. Some wear on armrests consistent with age.',
    defects: ['Minor scratches on wood base', 'Leather has natural patina'],
  },
  {
    id: '3',
    title: 'Canon AE-1 35mm Film Camera',
    price: '₱8,500',
    category: 'electronics',
    condition: 'like-new',
    timeAgo: '1d ago',
    sellerName: 'Crystal Cantero',
    sellerInitials: 'CC',
    sellerRating: 4.8,
    sellerReviews: 203,
    image: 'assets/images/products/canon-ae1-film-camera.jpg',
    location: 'Quezon City, Metro Manila',
    isFavorite: true,
    openToOffers: true,
    likes: 31,
    createdAt: '2026-11-03T10:00:00Z',
    description: 'Classic Canon AE-1 Program with 50mm f/1.8 lens. Fully functional, light meter accurate. Includes original case, strap, and manual. Shutter speeds tested and accurate.',
    defects: ['Minor dust in viewfinder', 'Case has wear on corners'],
  },
  {
    id: '4',
    title: 'Vintage Leather Messenger Bag',
    price: '₱4,200',
    category: 'accessories',
    condition: 'good',
    timeAgo: '3h ago',
    sellerName: 'Ezekiel Higa',
    sellerInitials: 'EH',
    sellerRating: 4.6,
    sellerReviews: 67,
    image: 'assets/images/products/vintage-leather-messenger-bag.jpg',
    location: 'Cebu City, Cebu',
    isFavorite: false,
    openToOffers: true,
    likes: 12,
    createdAt: '2026-11-04T09:00:00Z',
    description: 'Handcrafted full-grain leather messenger bag. Brass hardware, adjustable shoulder strap. Fits 13" laptop. Develops beautiful patina over time.',
    defects: ['Small scratch on front flap', 'Strap shows normal wear'],
  },
  {
    id: '5',
    title: 'Retro Game Console Bundle',
    price: '₱3,500',
    category: 'electronics',
    condition: 'fair',
    timeAgo: '6h ago',
    sellerName: 'Jay Ceriaca',
    sellerInitials: 'JC',
    sellerRating: 4.3,
    sellerReviews: 45,
    image: 'assets/images/products/retro-game-console-bundle.jpg',
    location: 'Davao City, Davao del Sur',
    isFavorite: false,
    openToOffers: true,
    likes: 7,
    createdAt: '2026-11-04T06:00:00Z',
    description: 'Original Nintendo Entertainment System (NES) with 2 controllers, Zapper gun, and 15 game cartridges including Super Mario Bros, Duck Hunt, Zelda. Console cleaned and tested.',
    defects: ['Yellowing on console case', 'Controller cords have minor fraying', 'Box not included'],
  },
  {
    id: '6',
    title: 'Ceramic Plant Pots Set (3 pcs)',
    price: '₱850',
    category: 'home-garden',
    condition: 'new',
    timeAgo: '1h ago',
    sellerName: 'Khirsten Yllene Balos Tan',
    sellerInitials: 'KYBT',
    sellerRating: 4.9,
    sellerReviews: 156,
    image: 'assets/images/products/ceramic-plant-pots-set.jpg',
    location: 'Pasig, Metro Manila',
    isFavorite: false,
    openToOffers: false,
    likes: 5,
    createdAt: '2026-11-04T11:00:00Z',
    description: 'Set of 3 minimalist ceramic plant pots with drainage holes and saucers. Sizes: 4", 6", 8". Matte white finish. Perfect for succulents and small houseplants.',
    defects: [],
  },
  {
    id: '7',
    title: 'Harry Potter Book Box Set',
    price: '₱2,800',
    category: 'books',
    condition: 'like-new',
    timeAgo: '4h ago',
    sellerName: 'Leo Estaña',
    sellerInitials: 'LE',
    sellerRating: 4.8,
    sellerReviews: 78,
    image: 'assets/images/products/harry-potter-box-set.jpg',
    location: 'Mandaluyong, Metro Manila',
    isFavorite: false,
    openToOffers: true,
    likes: 14,
    createdAt: '2026-11-04T08:00:00Z',
    description: 'Harry Potter book box set in excellent condition. No creases or torn pages, and the books have been kept on a shelf away from sunlight. A great set for new readers or collectors.',
    defects: ['Some books have minor shelf wear'],
  },
  {
    id: '8',
    title: 'Mountain Bike - Trek Marlin 5',
    price: '₱22,000',
    category: 'sports',
    condition: 'good',
    timeAgo: '2d ago',
    sellerName: 'Marc Dave Amorio',
    sellerInitials: 'MDA',
    sellerRating: 4.5,
    sellerReviews: 34,
    image: 'assets/images/products/mountain-bike-trek-marlin-5.jpg',
    location: 'Antipolo, Rizal',
    isFavorite: false,
    openToOffers: true,
    likes: 11,
    createdAt: '2026-11-02T10:00:00Z',
    description: 'Trek Marlin 5 hardtail mountain bike. Recently serviced, with the brakes and gears adjusted. Great for trails and daily commuting.',
    defects: ['Small scratch on top tube', 'Grips show normal wear'],
  },
  {
    id: '9',
    title: 'Vintage Omega Seamaster Watch',
    price: '₱45,000',
    category: 'collectibles',
    condition: 'good',
    timeAgo: '3d ago',
    sellerName: 'Michael Mongas',
    sellerInitials: 'MM',
    sellerRating: 4.9,
    sellerReviews: 201,
    image: 'assets/images/products/vintage-omega-seamaster-watch.jpg',
    location: 'Makati, Metro Manila',
    isFavorite: false,
    openToOffers: true,
    likes: 26,
    createdAt: '2026-11-01T10:00:00Z',
    description: '1970s Omega Seamaster 120m automatic. Stainless steel case, blue dial, date complication. Recently serviced, keeps excellent time. Original bracelet.',
    defects: ['Minor case scratches', 'Crystal has faint hairline'],
  },
  {
    id: '10',
    title: 'IKEA MALM Bed Frame (Queen)',
    price: '₱5,500',
    category: 'furniture',
    condition: 'like-new',
    timeAgo: '8h ago',
    sellerName: 'Miguel Tubo',
    sellerInitials: 'MT',
    sellerRating: 4.4,
    sellerReviews: 52,
    image: 'assets/images/products/ikea-malm-bed-frame-queen.jpg',
    location: 'San Juan, Metro Manila',
    isFavorite: false,
    openToOffers: true,
    likes: 8,
    createdAt: '2026-11-04T04:00:00Z',
    description: 'IKEA MALM bed frame in white, queen size. Includes slatted base. Purchased 6 months ago, moving sale. Easy to disassemble. Mattress not included.',
    defects: ['Tiny chip on one bed slat (hidden)'],
  },
  {
    id: '11',
    title: 'Keychron K2 Mechanical Keyboard',
    price: '₱4,800',
    category: 'electronics',
    condition: 'new',
    timeAgo: '30m ago',
    sellerName: 'Mikaela Panganiban',
    sellerInitials: 'MP',
    sellerRating: 4.7,
    sellerReviews: 112,
    image: 'assets/images/products/mechanical-keyboard-keychron-k2.jpg',
    location: 'Pasay, Metro Manila',
    isFavorite: false,
    openToOffers: false,
    likes: 4,
    createdAt: '2026-11-04T11:30:00Z',
    description: 'Keychron K2 wireless mechanical keyboard. Works over Bluetooth or a USB-C cable and connects to Windows and Mac. Unopened box.',
    defects: [],
  },
  {
    id: '12',
    title: 'Designer Sunglasses - Ray-Ban Wayfarer',
    price: '₱3,200',
    category: 'accessories',
    condition: 'like-new',
    timeAgo: '1h ago',
    sellerName: 'Nathaniel Herradura',
    sellerInitials: 'NH',
    sellerRating: 4.6,
    sellerReviews: 88,
    image: 'assets/images/products/designer-sunglasses-rayban-wayfarer.jpg',
    location: 'Ortigas, Pasig',
    isFavorite: false,
    openToOffers: true,
    likes: 15,
    createdAt: '2026-11-04T11:00:00Z',
    description: 'Authentic Ray-Ban RB2140 Wayfarer, black frame, green polarized lenses. Includes original case, cleaning cloth, and authenticity card. Worn only twice.',
    defects: ['Case has minor scuff'],
  },
  {
    id: '13',
    title: 'Wireless Earbuds',
    price: '₱1,500',
    category: 'electronics',
    condition: 'good',
    timeAgo: '1h ago',
    sellerName: 'Pamela Getuaban Yanguas',
    sellerInitials: 'PGY',
    sellerRating: 4.6,
    sellerReviews: 32,
    image: 'assets/images/products/wireless-earbuds.jpg',
    location: 'Cebu City',
    isFavorite: false,
    openToOffers: true,
    likes: 6,
    createdAt: '2026-11-05T10:00:00Z',
    description: 'TWS wireless earbuds, works perfectly. Selling because I upgraded to over-ear headphones. Comes with charging case and cable. Minor scuffs on the case, earbuds themselves are clean.',
    defects: ['Minor scuffs on charging case'],
  },
  {
    id: '14',
    title: 'Coffee Table',
    price: '₱2,800',
    category: 'home-garden',
    condition: 'like-new',
    timeAgo: '2h ago',
    sellerName: 'Sara Belga',
    sellerInitials: 'SB',
    sellerRating: 4.9,
    sellerReviews: 18,
    image: 'assets/images/products/coffee-table.jpg',
    location: 'Quezon City',
    isFavorite: false,
    openToOffers: true,
    likes: 10,
    createdAt: '2026-11-05T09:00:00Z',
    description: 'Solid wood coffee table, 100x60cm, walnut finish. Bought last year but barely used — no scratches, no water marks. Selling because it doesn\'t fit in our new apartment. Pickup only.',
    defects: [],
  },
  {
    id: '15',
    title: 'Basketball',
    price: '₱450',
    category: 'sports',
    condition: 'good',
    timeAgo: '30m ago',
    sellerName: 'Viberly Angel Machon',
    sellerInitials: 'VAM',
    sellerRating: 4.4,
    sellerReviews: 25,
    image: 'assets/images/products/basketball.jpg',
    location: 'Davao City',
    isFavorite: false,
    openToOffers: false,
    likes: 3,
    createdAt: '2026-11-05T08:00:00Z',
    description: 'Size 7 Molten basketball. Used for one season of intramurals. Grip is still good, some wear on the outer surface but fully inflated and playable. Great for casual games.',
    defects: ['Surface wear on outer material'],
  },
];

// Merge seed products with created products (created first = newest)
const createdProducts = getCreatedProducts();
export const products = [...createdProducts, ...seedProducts];

export function mergeRemoteProducts(remoteProducts) {
  const remoteIds = new Set(remoteProducts.map(product => String(product.id)));
  const existingProducts = products.filter(product => !remoteIds.has(String(product.id)));
  products.splice(0, products.length, ...remoteProducts, ...existingProducts);
}

export function parseProductPrice(price) {
  const match = String(price ?? '').match(/[\d,]+(?:\.\d+)?/);
  return match ? Number(match[0].replace(/,/g, '')) : 0;
}

/**
 * Get a single product by ID
 * @param {string} id - Product ID
 * @returns {Object|null} Product object or null if not found
 */
export function getProduct(id) {
  return products.find(p => String(p.id) === String(id)) || null;
}

/**
 * Filter products by query, category, and condition
 * @param {Object} options
 * @param {string} [options.query] - Search query
 * @param {string} [options.category] - Category ID
 * @param {string} [options.condition] - Condition ID
 * @returns {Array} Filtered products
 */
export function filterProducts({ query = '', category = 'all', condition = 'all' } = {}) {
  const q = query.trim().toLowerCase();

  return products.filter(product => {
    // Text search across title, category, description
    const matchesQuery = !q ||
      product.title.toLowerCase().includes(q) ||
      product.category.toLowerCase().includes(q) ||
      product.description.toLowerCase().includes(q) ||
      product.location.toLowerCase().includes(q);

    const matchesCategory = category === 'all' || product.category === category;
    const matchesCondition = condition === 'all' || product.condition === condition;

    return matchesQuery && matchesCategory && matchesCondition;
  });
}

/**
 * Sort products by criteria
 * @param {Array} products - Products array to sort
 * @param {string} sortBy - Sort option ID
 * @returns {Array} Sorted products (new array)
 */
export function sortProducts(products, sortBy = 'newest') {
  const sorted = [...products];

  switch (sortBy) {
    case 'newest':
      // Sort by createdAt timestamp (newer first)
      return sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    case 'oldest':
      return sorted.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    case 'price-low':
      return sorted.sort((a, b) => parsePrice(a.price) - parsePrice(b.price));
    case 'price-high':
      return sorted.sort((a, b) => parsePrice(b.price) - parsePrice(a.price));
    default:
      return sorted;
  }
}

/**
 * Get products with filters and sorting applied
 * @param {Object} options
 * @returns {Array} Processed products
 */
export function getProducts(options = {}) {
  const filtered = filterProducts(options);
  return sortProducts(filtered, options.sortBy);
}