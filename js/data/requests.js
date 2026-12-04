// Requests data layer: global localStorage list (redeal_requests), seeded on first read
// so every page (Requests, Messages deep links) sees the same requests.

import { getSupabaseClient, isSupabaseConfigured } from './supabase.js';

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

function toRequest(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    budget: Number(row.budget),
    description: row.description,
    authorId: row.author_id,
    authorName: row.author_name,
    createdAt: row.created_at,
  };
}

export async function fetchRemoteRequests() {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await getSupabaseClient()
    .from('requests')
    .select('id, author_id, author_name, title, category, budget, description, created_at')
    .eq('status', 'active')
    .order('created_at', { ascending: false });
  if (error) throw new Error(`Could not load requests: ${error.message}`);
  return data.map(toRequest);
}

export function subscribeToRemoteRequests(onChange, onStatus) {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured.');

  const supabase = getSupabaseClient();
  const channelId = Math.random().toString(36).slice(2, 9);
  const channel = supabase
    .channel(`requests:${channelId}`)
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'requests',
    }, onChange)
    .subscribe(onStatus);

  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function createRemoteRequest(request) {
  const supabase = getSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw new Error(`Could not verify your account: ${authError.message}`);
  if (!authData.user) throw new Error('You must be signed in to post a request.');

  const { data, error } = await supabase
    .from('requests')
    .insert({
      author_id: authData.user.id,
      title: request.title,
      category: request.category,
      budget: request.budget,
      description: request.description,
    })
    .select('id, author_id, author_name, title, category, budget, description, created_at')
    .single();
  if (error) throw new Error(`Could not post your request: ${error.message}`);
  return toRequest(data);
}

export async function deleteRemoteRequest(id) {
  const { error } = await getSupabaseClient()
    .from('requests')
    .delete()
    .eq('id', id);
  if (error) throw new Error(`Could not delete the request: ${error.message}`);
}
