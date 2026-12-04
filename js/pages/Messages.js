// Messages page: conversation list, search, filter, thread, composer, simulated replies
import { $, createElement } from '../utils/dom.js';
import { delegate, onReady } from '../utils/events.js';
import { initHeader } from '../components/Header.js';
import { requireAuth } from '../utils/auth-guard.js';
import { getProduct, mergeRemoteProducts } from '../data/products.js';
import {
  loadConversations,
  saveConversations,
  startConversation,
  makeMessage,
  fetchRemoteConversations,
  subscribeToRemoteMessages,
  startRemoteConversation,
  sendRemoteMessage,
  markRemoteConversationRead,
} from '../data/messages.js';
import { loadRequests, fetchRemoteRequests } from '../data/requests.js';
import { fetchRemoteListings, fetchRemoteListing } from '../data/listings.js';
import { isSupabaseConfigured } from '../data/supabase.js';
import { getSettings } from '../data/settings.js';
import { showToast } from '../utils/toast.js';
import { alert } from '../components/Modal.js';

const MAX_LENGTH = 500;
const REPLY_DELAY_MS = 1200;
const QUICK_REPLIES = ['Is this still available?', 'Can you do a lower price?', 'Where can we meet on campus?', 'Thanks!'];
const AUTO_REPLIES = [
  [/available/i, 'Yes, it is still available!'],
  [/price|lower|discount|offer/i, 'I can do a small discount if we meet on campus.'],
  [/meet|where|pickup/i, 'How about the campus gate? What time works for you?'],
  [/thank/i, 'You are welcome!']
];
const DEFAULT_REPLY = 'Sure! Let me know what works for you.';
const state = { user: null, list: [], activeId: null, typingId: null, filter: 'all', query: '', remote: false };
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
let unsubscribeRemoteMessages = null;

const lastMessage = (conv) => conv.messages[conv.messages.length - 1];
const getActive = () => state.list.find((c) => c.id === state.activeId);
const persist = () => {
  if (!state.remote) saveConversations(state.user.id, state.list);
};

function formatStamp(iso) {
  const date = new Date(iso);
  return date.toDateString() === new Date().toDateString() ? timeFormat.format(date) : dateFormat.format(date);
}

function visibleConversations() {
  const query = state.query.trim().toLowerCase();
  const sortKey = (c) => new Date(lastMessage(c)?.at ?? Date.now());
  return state.list
    .filter((c) => state.filter === 'all' || c.unread > 0)
    .filter((c) => !query || [c.name, c.productTitle, lastMessage(c)?.text].some((t) => String(t ?? '').toLowerCase().includes(query)))
    .sort((a, b) => sortKey(b) - sortKey(a));
}

function renderItem(conv) {
  const last = lastMessage(conv);
  const active = conv.id === state.activeId;
  const attrs = { class: `chat__item${active ? ' chat__item--active' : ''}`, type: 'button', dataset: { id: conv.id } };
  if (active) attrs['aria-current'] = 'true';
  return createElement('li', {},
    createElement('button', attrs,
      createElement('span', { class: 'chat__avatar', 'aria-hidden': 'true' }, conv.initials),
      createElement('span', { class: 'chat__item-body' },
        createElement('span', { class: 'chat__item-top' },
          createElement('span', { class: 'chat__item-name' }, conv.name),
          last ? createElement('time', { class: 'chat__item-time', datetime: last.at }, formatStamp(last.at)) : ''),
        createElement('span', { class: 'chat__item-product' }, conv.productTitle || 'Listing'),
        createElement('span', { class: 'chat__item-preview' }, last ? last.text : 'No messages yet')),
      conv.unread > 0
        ? createElement('span', { class: 'chat__badge' }, String(conv.unread), createElement('span', { class: 'visually-hidden' }, ' unread'))
        : ''));
}

function renderList() {
  const items = visibleConversations();
  const list = $('#conversation-list');
  list.setAttribute('aria-busy', 'false');
  list.replaceChildren(...items.map(renderItem));
  $('#list-empty').hidden = items.length > 0;
  const unread = state.list.filter((c) => c.unread > 0).length;
  $('[data-filter="unread"]').textContent = unread ? `Unread (${unread})` : 'Unread';
}

function renderBubble(msg) {
  return createElement('div', { class: `bubble bubble--${msg.from}` },
    createElement('p', { class: 'bubble__text' }, msg.text),
    createElement('time', { class: 'bubble__time', datetime: msg.at }, formatStamp(msg.at)));
}

function renderThread() {
  const conv = getActive();
  $('#chat').classList.toggle('chat--thread-open', Boolean(conv));
  if (!conv) return;
  const price = Number(conv.productPrice);
  const image = $('#thread-product-image');
  $('#thread-name').textContent = conv.name;
  $('#thread-product').href = conv.contextType === 'request'
    ? 'requests.html'
    : `product.html?id=${encodeURIComponent(conv.productId)}`;
  $('#thread-product-title').textContent = conv.productTitle || 'View listing';
  $('#thread-product-price').textContent = Number.isFinite(price) && price > 0 ? `₱${price.toLocaleString()}` : '';
  image.hidden = !conv.productImage;
  image.onerror = () => { image.hidden = true; }; // hide broken product image
  if (conv.productImage) image.src = conv.productImage;
  const typing = $('#typing');
  typing.hidden = state.typingId !== conv.id;
  typing.textContent = `${conv.name} is typing…`;
  const log = $('#message-log');
  log.replaceChildren(...(conv.messages.length
    ? conv.messages.map(renderBubble)
    : [createElement('p', { class: 'chat__hint' }, `Say hello to ${conv.name}.`)]));
  log.scrollTop = log.scrollHeight;
}

const ACTIVE_CONV_KEY = 'redeal_active_conversation';

async function openConversation(id) {
  state.activeId = id;
  let conv = getActive();
  if (!conv) return;
  if (state.remote) {
    await markRemoteConversationRead(id, state.user.id);
    state.list = await fetchRemoteConversations(state.user.id);
    conv = getActive();
  } else {
    conv.unread = 0;
  }
  sessionStorage.setItem(ACTIVE_CONV_KEY, id); // survive refresh (URL param is stripped)
  persist();
  renderList();
  renderThread();
  $('#thread-name').focus();
}

function scheduleReply(conv, text) {
  state.typingId = conv.id;
  renderThread();
  window.setTimeout(() => {
    const [, reply] = AUTO_REPLIES.find(([pattern]) => pattern.test(text)) ?? [null, DEFAULT_REPLY];
    conv.messages.push(makeMessage('them', reply));
    conv.unread = conv.id === state.activeId ? 0 : conv.unread + 1;
    state.typingId = null;
    persist();
    renderList();
    renderThread();
    // Toast only when the reply lands in a conversation we're not looking at,
    // and only if the user hasn't disabled message notifications.
    if (conv.id !== state.activeId && getSettings().notifications.messages !== false) {
      showToast(`New message from ${conv.name}`);
    }
  }, REPLY_DELAY_MS);
}

async function refreshRemoteConversations(event) {
  try {
    let conversations = await fetchRemoteConversations(state.user.id);
    const incoming = event.type === 'message'
      && event.record.sender_id !== state.user.id;
    const conversationId = event.record?.conversation_id || event.record?.id;

    if (incoming && state.activeId === conversationId) {
      await markRemoteConversationRead(conversationId, state.user.id);
      conversations = await fetchRemoteConversations(state.user.id);
    }

    state.list = conversations;
    renderList();
    renderThread();

    if (incoming && state.activeId !== conversationId && getSettings().notifications.messages !== false) {
      const conversation = conversations.find((item) => item.id === conversationId);
      if (conversation) showToast(`New message from ${conversation.name}`);
    }
  } catch (error) {
    console.error('Could not sync live messages:', error);
    showToast(error.message || 'Live messages could not be refreshed.');
  }
}

async function sendMessage(text) {
  const conv = getActive();
  const clean = text.trim().slice(0, MAX_LENGTH);
  if (!conv || !clean) return false;
  if (state.remote) {
    try {
      const sent = await sendRemoteMessage(conv.id, clean);
      const currentConversation = state.list.find((item) => item.id === conv.id);
      if (currentConversation && !currentConversation.messages.some((message) => message.id === sent.id)) {
        currentConversation.messages.push(sent);
      }
      renderList();
      renderThread();
      return true;
    } catch (error) {
      console.error('Could not send message:', error);
      await alert({ title: 'Message Not Sent', message: error.message || 'Please try again.' });
      return false;
    }
  }
  conv.messages.push(makeMessage('me', clean));
  persist();
  renderList();
  scheduleReply(conv, clean);
  return true;
}

function setupComposer() {
  const form = $('#composer');
  const input = $('#message-input');
  const send = $('#send-btn');
  const sync = () => {
    send.disabled = !input.value.trim();
    input.style.height = 'auto';
    input.style.height = `${input.scrollHeight}px`;
  };
  input.addEventListener('input', sync);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      form.requestSubmit();
    }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (await sendMessage(input.value)) {
      input.value = '';
      sync();
    }
  });
  $('#quick-replies').replaceChildren(...QUICK_REPLIES.map((text) =>
    createElement('button', { class: 'chat__chip', type: 'button' }, text)));
  delegate($('#quick-replies'), '.chat__chip', 'click', function () { void sendMessage(this.textContent); });
}

function setupListControls() {
  delegate($('#conversation-list'), '.chat__item', 'click', async function () {
    try {
      await openConversation(this.dataset.id);
    } catch (error) {
      console.error('Could not open conversation:', error);
      await alert({ title: 'Conversation Unavailable', message: error.message || 'Please try again.' });
    }
  });
  delegate($('.chat__tabs'), '[data-filter]', 'click', function () {
    state.filter = this.dataset.filter;
    document.querySelectorAll('.chat__tab').forEach((tab) => {
      const on = tab === this;
      tab.classList.toggle('chat__tab--active', on);
      tab.setAttribute('aria-pressed', String(on));
    });
    renderList();
  });
  $('#message-search')?.addEventListener('input', (e) => {
    state.query = e.target.value;
    renderList();
  });
  $('#back-btn').addEventListener('click', () => {
    state.activeId = null;
    renderThread();
    renderList();
  });
}

// messages.html?product=<id> opens a listing conversation;
// messages.html?request=<id> opens a request conversation.
async function openFromQuery() {
  const params = new URLSearchParams(window.location.search);
  const productId = params.get('product');
  const requestId = params.get('request');

  let target = null;
  if (productId) {
    target = getProduct(productId);
    if (!target && state.remote) target = await fetchRemoteListing(productId);
  } else if (requestId) {
    const requests = state.remote ? await fetchRemoteRequests() : loadRequests();
    const req = requests.find((r) => String(r.id) === String(requestId));
    if (req) {
      target = {
        id: String(req.id),
        contextType: 'request',
        title: req.title,
        price: req.budget,
        image: '',
        sellerId: req.authorId,
        sellerName: req.authorName || 'Requester',
        sellerInitials: (req.authorName || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(),
      };
    }
  }
  if (!target) return;
  if (state.remote) {
    const conversationId = await startRemoteConversation(target);
    state.list = await fetchRemoteConversations(state.user.id);
    await openConversation(conversationId);
  } else {
    await openConversation(startConversation(state.list, target).id);
  }
  window.history.replaceState(null, '', window.location.pathname);
}

async function init() {
  const user = await requireAuth({ redirectTo: 'messages.html' });
  if (!user) return;
  initHeader({});
  state.user = user;
  state.remote = isSupabaseConfigured && !user.isDemo;
  $('#message-mode-notice').textContent = state.remote
    ? 'Messages are saved to your account. Connecting to live updates…'
    : 'Guest demo: replies are simulated and stored only in this browser.';
  if (state.remote) {
    mergeRemoteProducts(await fetchRemoteListings());
    state.list = await fetchRemoteConversations(user.id);
  } else {
    state.list = loadConversations(user.id);
  }
  setupListControls();
  setupComposer();
  renderList();
  // Deep-link targets take precedence over restoring the last-opened thread.
  const savedId = sessionStorage.getItem(ACTIVE_CONV_KEY);
  const query = new URLSearchParams(window.location.search);
  if (query.has('product') || query.has('request')) {
    await openFromQuery();
  } else if (savedId && state.list.some(c => c.id === savedId)) {
    await openConversation(savedId);
  } else {
    await openFromQuery();
  }
  if (state.remote) {
    const notice = $('#message-mode-notice');
    unsubscribeRemoteMessages = subscribeToRemoteMessages(
      state.user.id,
      (event) => { void refreshRemoteConversations(event); },
      (status, error) => {
        if (status === 'SUBSCRIBED') {
          notice.textContent = 'Messages sync live while you are online.';
          void refreshRemoteConversations({ type: 'refresh' });
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('Live message connection failed:', error);
          notice.textContent = 'Live updates are unavailable. Messages can still be sent; refresh to sync.';
        }
      },
    );
    window.addEventListener('pagehide', () => {
      unsubscribeRemoteMessages?.();
      unsubscribeRemoteMessages = null;
    }, { once: true });
  }
}

onReady(() => {
  init().catch(async (error) => {
    console.error('Could not initialize Messages:', error);
    await alert({ title: 'Messages Unavailable', message: error.message || 'Please try again.' });
  });
});
