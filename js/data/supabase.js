import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

function getSessionStorage() {
  return localStorage.getItem('redeal_remember_me') === 'false'
    ? sessionStorage
    : localStorage;
}

const authStorage = {
  getItem(key) {
    return getSessionStorage().getItem(key);
  },
  setItem(key, value) {
    const preferredStorage = getSessionStorage();
    const otherStorage = preferredStorage === localStorage ? sessionStorage : localStorage;
    otherStorage.removeItem(key);
    preferredStorage.setItem(key, value);
  },
  removeItem(key) {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  },
};

let client = null;

export function getSupabaseClient() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env or .env.local.');
  }

  if (!client) {
    client = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        persistSession: true,
        storage: authStorage,
      },
    });
  }

  return client;
}
