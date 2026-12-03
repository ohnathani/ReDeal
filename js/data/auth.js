import { getSupabaseClient, isSupabaseConfigured } from './supabase.js';

const USER_KEY = 'redeal_user';
const LEGACY_USERS_KEY = 'redeal_users';
const LEGACY_SESSION_KEY = 'redeal_session';
const LEGACY_FAVORITES_KEY = 'redeal_favorites';
const LEGACY_PROFILES_KEY = 'redeal_legacy_profiles';
const LEGACY_MIGRATION_NOTICE_KEY = 'redeal_legacy_migration_notice';

let currentUser = readCachedUser();

function readCachedUser() {
  try {
    const stored = localStorage.getItem(USER_KEY);
    if (!stored) return null;
    const { password, ...user } = JSON.parse(stored);
    return user?.id ? user : null;
  } catch {
    return null;
  }
}

function saveCurrentUser(user) {
  currentUser = user;
  if (user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(USER_KEY);
  }
}

function clearLegacyCredentials() {
  const legacyUsers = localStorage.getItem(LEGACY_USERS_KEY);
  const hadLegacySession = localStorage.getItem(LEGACY_SESSION_KEY) !== null;

  if (legacyUsers) {
    let parsedUsers;
    try {
      parsedUsers = JSON.parse(legacyUsers);
    } catch (error) {
      console.error('Could not migrate locally stored account profiles:', error);
      throw new Error('Your old local account data could not be migrated. It has been left unchanged.');
    }

    if (!Array.isArray(parsedUsers)) {
      throw new Error('Your old local account data has an unexpected format and has been left unchanged.');
    }

    const archivedProfiles = parsedUsers.map(({ password, ...profile }) => profile);
    localStorage.setItem(LEGACY_PROFILES_KEY, JSON.stringify(archivedProfiles));
  }

  if (legacyUsers || hadLegacySession) {
    localStorage.setItem(LEGACY_MIGRATION_NOTICE_KEY, 'true');
  }
  localStorage.removeItem(LEGACY_USERS_KEY);
  localStorage.removeItem(LEGACY_SESSION_KEY);
  if (!currentUser?.isDemo) localStorage.removeItem(USER_KEY);
}

function emitAuthEvent(name, user) {
  window.dispatchEvent(new CustomEvent(name, { detail: { user } }));
}

function toAppUser(authUser, profile) {
  const name = profile.full_name || authUser.user_metadata?.full_name || authUser.email?.split('@')[0] || 'ReDeal Member';
  const initials = name.trim().split(/\s+/).map((part) => part[0]).join('').toUpperCase().slice(0, 2) || 'R';

  return {
    id: authUser.id,
    email: authUser.email || '',
    name,
    initials,
    username: profile.username || '',
    bio: profile.bio || '',
    avatar: profile.avatar_url || null,
    createdAt: profile.created_at || authUser.created_at,
    isDemo: false,
  };
}

async function loadAppUser(supabase, authUser) {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('full_name, username, bio, avatar_url, created_at')
    .eq('id', authUser.id)
    .single();

  if (error) {
    throw new Error(`Could not load your profile: ${error.message}`);
  }

  return toAppUser(authUser, profile);
}

function migrateLegacyFavorites(userId) {
  try {
    const userKey = `${LEGACY_FAVORITES_KEY}_${userId}`;
    if (localStorage.getItem(userKey)) return;
    const legacyData = localStorage.getItem(LEGACY_FAVORITES_KEY);
    if (legacyData) localStorage.setItem(userKey, legacyData);
  } catch (error) {
    console.warn('Failed to migrate favorites:', error);
  }
}

export function getCurrentUser() {
  return currentUser;
}

export function consumeLegacyMigrationNotice() {
  if (localStorage.getItem(LEGACY_MIGRATION_NOTICE_KEY) !== 'true') return false;
  localStorage.removeItem(LEGACY_MIGRATION_NOTICE_KEY);
  return true;
}

export async function restoreSession() {
  clearLegacyCredentials();
  if (currentUser?.isDemo) return currentUser;

  if (!isSupabaseConfigured) {
    currentUser = null;
    emitAuthEvent('auth:restore', null);
    return null;
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error(`Could not restore your session: ${error.message}`);

  if (!data.session) {
    saveCurrentUser(null);
    emitAuthEvent('auth:restore', null);
    return null;
  }

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw new Error(`Could not verify your session: ${userError.message}`);
  if (!userData.user) {
    saveCurrentUser(null);
    emitAuthEvent('auth:restore', null);
    return null;
  }

  const user = await loadAppUser(supabase, userData.user);
  saveCurrentUser(user);
  migrateLegacyFavorites(user.id);
  await (await import('./userData.js')).hydrateUserData(user);
  emitAuthEvent('auth:restore', user);
  return user;
}

export async function registerUser({ email, password, name }) {
  const supabase = getSupabaseClient();
  localStorage.setItem('redeal_remember_me', 'true');
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      data: { full_name: name.trim() },
      emailRedirectTo: new URL('index.html', window.location.href).href,
    },
  });

  if (error) throw new Error(error.message);
  if (!data.session || !data.user) {
    return { user: null, session: null, confirmationRequired: true };
  }

  const user = await loadAppUser(supabase, data.user);
  saveCurrentUser(user);
  migrateLegacyFavorites(user.id);
  await (await import('./userData.js')).hydrateUserData(user);
  emitAuthEvent('auth:login', user);
  return { user, session: data.session, confirmationRequired: false };
}

export async function loginUser({ email, password, rememberMe = false }) {
  const supabase = getSupabaseClient();
  localStorage.setItem('redeal_remember_me', String(rememberMe));
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error) throw new Error(error.message);
  if (!data.user || !data.session) throw new Error('Supabase did not return an authenticated session.');

  const user = await loadAppUser(supabase, data.user);
  saveCurrentUser(user);
  migrateLegacyFavorites(user.id);
  await (await import('./userData.js')).hydrateUserData(user);
  emitAuthEvent('auth:login', user);
  return { user, session: data.session };
}

export function demoLogin() {
  clearLegacyCredentials();
  const now = new Date().toISOString();
  const name = 'Guest User';
  const user = {
    id: `demo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    email: 'guest@redeal.app',
    name,
    initials: 'GU',
    username: '',
    bio: '',
    avatar: null,
    createdAt: now,
    isDemo: true,
  };
  saveCurrentUser(user);
  migrateLegacyFavorites(user.id);
  emitAuthEvent('auth:login', user);
  return { user, session: null };
}

export async function logout() {
  if (currentUser && !currentUser.isDemo && isSupabaseConfigured) {
    const { error } = await getSupabaseClient().auth.signOut();
    if (error) throw new Error(`Could not log out: ${error.message}`);
  }

  saveCurrentUser(null);
  emitAuthEvent('auth:logout', null);
}

export async function updateUser(partial) {
  if (!currentUser) throw new Error('You must be signed in to update your profile.');

  const updatedFields = {
    name: partial.name?.trim() ?? currentUser.name,
    username: partial.username?.trim() ?? currentUser.username,
    bio: partial.bio?.trim() ?? currentUser.bio,
  };

  if (currentUser.isDemo) {
    const initials = updatedFields.name.trim().split(/\s+/).map((part) => part[0]).join('').toUpperCase().slice(0, 2);
    const updatedUser = { ...currentUser, ...updatedFields, initials };
    saveCurrentUser(updatedUser);
    return updatedUser;
  }

  const { data, error } = await getSupabaseClient()
    .from('profiles')
    .update({
      full_name: updatedFields.name,
      username: updatedFields.username || null,
      bio: updatedFields.bio,
    })
    .eq('id', currentUser.id)
    .select('full_name, username, bio, avatar_url, created_at')
    .single();

  if (error) {
    const profileError = new Error(`Could not save your profile: ${error.message}`);
    profileError.code = error.code;
    throw profileError;
  }

  const updatedUser = toAppUser({ id: currentUser.id, email: currentUser.email }, data);
  saveCurrentUser(updatedUser);
  emitAuthEvent('auth:login', updatedUser);
  return updatedUser;
}

export function isDemoUser() {
  return currentUser?.isDemo === true;
}

/**
 * Sanitize a redirect target: only allow local .html pages.
 * @param {string|null} url - Candidate redirect URL
 * @returns {string|null} Safe local URL or null
 */
function sanitizeRedirectUrl(url) {
  if (!url || typeof url !== 'string') return null;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(url) || url.startsWith('//') || url.includes('\\')) return null;
  const path = url.split('?')[0].split('#')[0];
  if (!/^[A-Za-z0-9_\-./]*\.html$/.test(path)) return null;
  return url;
}

export function getRedirectUrl() {
  return (
    sessionStorage.getItem('redeal_redirect_after_login') ||
    sanitizeRedirectUrl(new URLSearchParams(window.location.search).get('redirect'))
  );
}

export function setRedirectUrl(url) {
  sessionStorage.setItem('redeal_redirect_after_login', url);
}

export function clearRedirectUrl() {
  sessionStorage.removeItem('redeal_redirect_after_login');
}
