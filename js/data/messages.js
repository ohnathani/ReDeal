// Messages data layer: per-user localStorage persistence (redeal_messages_<userId>)
import { getProducts } from './products.js';
import { getSupabaseClient, isSupabaseConfigured } from './supabase.js';

const storageKey = (userId) => `redeal_messages_${userId}`;
const minutesAgo = (m) => new Date(Date.now() - m * 60000).toISOString();

export function makeMessage(from, text) {
  return { id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, from, text, at: new Date().toISOString() };
}

function conversationFromProduct(product, messages = [], unread = 0) {
  const contextType = product.contextType || 'listing';
  return {
    id: contextType === 'request' ? `c_request_${product.id}` : `c_${product.id}`,
    contextType,
    productId: product.id,
    name: product.sellerName || 'Seller',
    initials: product.sellerInitials || '?',
    productTitle: product.title,
    productPrice: product.price,
    productImage: product.image || '',
    unread,
    messages
  };
}

function seed() {
  const products = getProducts();
  const items = Array.isArray(products) ? products.slice(0, 3) : [];
  const scripts = [
    [['me', 'Is this still available?', 190], ['them', 'Yes, it is! Are you interested?', 185]],
    [['me', 'Can you do a lower price?', 1500], ['them', 'I can do a small discount if we meet on campus.', 1490]],
    [['them', 'Hi! I saw you liked my listing. Any questions?', 60]]
  ];
  return items.map((product, i) => {
    const messages = scripts[i].map(([from, text, ago], n) => ({ id: `seed_${product.id}_${n}`, from, text, at: minutesAgo(ago) }));
    return conversationFromProduct(product, messages, i === 2 ? 1 : 0);
  });
}

export function saveConversations(userId, list) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(list));
  } catch (err) {
    console.error('Could not save messages', err);
  }
}

export function loadConversations(userId) {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey(userId)));
    if (Array.isArray(stored)) return stored;
  } catch (err) {
    console.error('Could not read messages', err);
  }
  const seeded = seed();
  saveConversations(userId, seeded);
  return seeded;
}

// Returns the existing conversation for a product, or creates one at the top of the list.
export function startConversation(list, product) {
  const id = product.contextType === 'request'
    ? `c_request_${product.id}`
    : `c_${product.id}`;
  let conv = list.find((c) => c.id === id);
  if (!conv) {
    conv = conversationFromProduct(product);
    list.unshift(conv);
  }
  return conv;
}

function mapRemoteConversation(row, messages, userId) {
  const isBuyer = row.buyer_id === userId;
  return {
    id: row.id,
    contextType: row.context_type,
    productId: row.context_id,
    name: isBuyer ? row.seller_name : row.buyer_name,
    initials: (isBuyer ? row.seller_name : row.buyer_name)
      .trim().split(/\s+/).map((part) => part[0]).join('').toUpperCase().slice(0, 2) || '?',
    productTitle: row.context_title,
    productPrice: Number(row.context_price) || 0,
    productImage: row.context_image || '',
    unread: messages.filter((message) => message.from === 'them' && !message.readAt).length,
    messages,
  };
}

export async function fetchRemoteConversations(userId) {
  if (!isSupabaseConfigured) return [];
  const supabase = getSupabaseClient();
  const { data: conversations, error } = await supabase
    .from('conversations')
    .select('id, context_type, context_id, context_title, context_price, context_image, buyer_id, seller_id, buyer_name, seller_name, updated_at')
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
    .order('updated_at', { ascending: false });
  if (error) throw new Error(`Could not load conversations: ${error.message}`);

  if (conversations.length === 0) return [];
  const conversationIds = conversations.map((conversation) => conversation.id);
  const { data: rows, error: messagesError } = await supabase
    .from('messages')
    .select('id, conversation_id, sender_id, body, created_at, read_at')
    .in('conversation_id', conversationIds)
    .order('created_at', { ascending: true });
  if (messagesError) throw new Error(`Could not load messages: ${messagesError.message}`);

  return conversations.map((conversation) => {
    const messages = rows
      .filter((message) => message.conversation_id === conversation.id)
      .map((message) => ({
        id: message.id,
        from: message.sender_id === userId ? 'me' : 'them',
        text: message.body,
        at: message.created_at,
        readAt: message.read_at,
      }));
    return mapRemoteConversation(conversation, messages, userId);
  });
}

export function subscribeToRemoteMessages(userId, onChange, onStatus) {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured.');

  const supabase = getSupabaseClient();
  const channelId = Math.random().toString(36).slice(2, 9);
  const channel = supabase
    .channel(`messages:${userId}:${channelId}`)
    .on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'conversations',
    }, (payload) => onChange({ type: 'conversation', record: payload.new }))
    .on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'messages',
    }, (payload) => onChange({ type: 'message', record: payload.new }))
    .subscribe(onStatus);

  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function startRemoteConversation(target) {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured.');
  if (!target.sellerId || target.sellerId === 'seed') {
    throw new Error('This sample listing has no online seller account to message.');
  }
  const supabase = getSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw new Error(`Could not verify your account: ${authError.message}`);
  if (!authData.user) throw new Error('You must be signed in to start a conversation.');
  if (authData.user.id === target.sellerId) throw new Error('You cannot message your own listing or request.');

  const contextType = target.contextType || 'listing';
  const contextId = String(target.id);
  const query = () => supabase
    .from('conversations')
    .select('id, context_type, context_id, context_title, context_price, context_image, buyer_id, seller_id, buyer_name, seller_name')
    .eq('context_type', contextType)
    .eq('context_id', contextId)
    .eq('buyer_id', authData.user.id)
    .eq('seller_id', target.sellerId)
    .maybeSingle();

  const existing = await query();
  if (existing.error) throw new Error(`Could not open conversation: ${existing.error.message}`);
  if (existing.data) return existing.data.id;

  const { data, error } = await supabase
    .from('conversations')
    .insert({
      context_type: contextType,
      context_id: contextId,
      context_title: target.title,
      context_price: target.price ? Number(String(target.price).replace(/[^\d.]/g, '')) : null,
      context_image: target.image || null,
      buyer_id: authData.user.id,
      seller_id: target.sellerId,
    })
    .select('id')
    .single();
  if (error && error.code === '23505') {
    const raced = await query();
    if (!raced.error && raced.data) return raced.data.id;
  }
  if (error) throw new Error(`Could not start conversation: ${error.message}`);
  return data.id;
}

export async function sendRemoteMessage(conversationId, text) {
  const supabase = getSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw new Error(`Could not verify your account: ${authError.message}`);
  if (!authData.user) throw new Error('You must be signed in to send a message.');

  const { data, error } = await supabase
    .from('messages')
    .insert({
      conversation_id: conversationId,
      sender_id: authData.user.id,
      body: text,
    })
    .select('id, body, created_at')
    .single();
  if (error) throw new Error(`Could not send message: ${error.message}`);
  return { id: data.id, from: 'me', text: data.body, at: data.created_at };
}

export async function markRemoteConversationRead(conversationId, userId) {
  const { error } = await getSupabaseClient()
    .from('messages')
    .update({ read_at: new Date().toISOString() })
    .eq('conversation_id', conversationId)
    .neq('sender_id', userId)
    .is('read_at', null);
  if (error) throw new Error(`Could not mark messages as read: ${error.message}`);
}
