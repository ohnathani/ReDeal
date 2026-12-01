// Requests data layer: global localStorage list (redeal_requests), seeded on first read
// so every page (Requests, Messages deep links) sees the same requests.

export const REQUESTS_STORAGE_KEY = 'redeal_requests';

// Local list for now; swap for js/data/categories.js if you want one shared source.
export const REQUEST_CATEGORIES = ['Books & Textbooks', 'Electronics', 'Clothing', 'Furniture', 'School Supplies', 'Sports', 'Other'];

export function seedRequests() {
  const hoursAgo = (h) => new Date(Date.now() - h * 3600000).toISOString();
  return [
    { id: 'req_seed_1', title: 'Calculus textbook (Stewart)', category: 'Books & Textbooks', budget: 600, description: 'Any recent edition is fine. Pencil marks okay. Can meet near the library.', authorId: 'seed', authorName: 'Maria S.', createdAt: hoursAgo(2) },
    { id: 'req_seed_2', title: 'Mini fan or desk lamp', category: 'Electronics', budget: 300, description: 'Looking for something small for a dorm desk. Working condition only.', authorId: 'seed', authorName: 'Jon R.', createdAt: hoursAgo(30) },
    { id: 'req_seed_3', title: 'Used PE uniform (size M)', category: 'Clothing', budget: 250, description: 'Clean and complete set if possible. Happy to pick up on campus.', authorId: 'seed', authorName: 'Ana L.', createdAt: hoursAgo(72) }
  ];
}

export function saveRequests(requests) {
  try {
    localStorage.setItem(REQUESTS_STORAGE_KEY, JSON.stringify(requests));
  } catch (err) {
    console.error('Could not save requests', err);
  }
}

export function loadRequests() {
  try {
    const stored = JSON.parse(localStorage.getItem(REQUESTS_STORAGE_KEY));
    if (Array.isArray(stored)) return stored;
  } catch (err) {
    console.error('Could not read requests', err);
  }
  const seeded = seedRequests();
  saveRequests(seeded); // persist so other pages (e.g. Messages ?request=) see the seeds
  return seeded;
}
