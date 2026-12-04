import { createElement } from '../utils/dom.js';
import {
  fetchRemoteConversations,
  loadConversations,
  makeMessage,
  markRemoteConversationRead,
  saveConversations,
  subscribeToRemoteMessages,
  sendRemoteMessage,
} from '../data/messages.js';
import { isSupabaseConfigured } from '../data/supabase.js';
import { getSettings } from '../data/settings.js';
import { showToast } from '../utils/toast.js';

const MAX_LENGTH = 500;
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

function lastMessage(conversation) {
  return conversation.messages[conversation.messages.length - 1];
}

function makeIcon(path) {
  const icon = document.createElementNS(SVG_NAMESPACE, 'svg');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('fill', 'none');
  icon.setAttribute('stroke', 'currentColor');
  icon.setAttribute('stroke-width', '2');
  icon.setAttribute('stroke-linecap', 'round');
  icon.setAttribute('stroke-linejoin', 'round');

  const iconPath = document.createElementNS(SVG_NAMESPACE, 'path');
  iconPath.setAttribute('d', path);
  icon.appendChild(iconPath);
  return icon;
}

class MessageDock {
  constructor(container, user) {
    this.container = container;
    this.user = undefined;
    this.remote = false;
    this.conversations = [];
    this.openIds = [];
    this.activeId = null;
    this.drafts = {};
    this.loading = false;
    this.sendingId = null;
    this.isOpen = false;
    this.initialized = false;
    this.destroyed = false;
    this.loadVersion = 0;
    this.unsubscribeRemoteMessages = null;
    this.realtimeWarningShown = false;

    this.handleClick = this.handleClick.bind(this);
    this.handleInput = this.handleInput.bind(this);
    this.handleSubmit = this.handleSubmit.bind(this);
    this.handleKeydown = this.handleKeydown.bind(this);

    container.addEventListener('click', this.handleClick);
    container.addEventListener('input', this.handleInput);
    container.addEventListener('submit', this.handleSubmit);
    document.addEventListener('keydown', this.handleKeydown);

    this.setUser(user);
  }

  setUser(user) {
    const remote = Boolean(user && isSupabaseConfigured && !user.isDemo);
    if (this.initialized && this.user?.id === user?.id && this.remote === remote) {
      this.user = user;
      return;
    }

    this.initialized = true;
    this.unsubscribeRemoteMessages?.();
    this.unsubscribeRemoteMessages = null;
    this.realtimeWarningShown = false;
    this.user = user;
    this.remote = remote;
    this.loadVersion += 1;
    const version = this.loadVersion;
    this.openIds = [];
    this.activeId = null;
    this.drafts = {};
    this.sendingId = null;

    if (!user) {
      this.conversations = [];
      this.loading = false;
      this.isOpen = false;
      this.render();
      return;
    }

    this.conversations = [];
    this.loading = true;
    this.render();

    const load = remote
      ? fetchRemoteConversations(user.id)
      : Promise.resolve().then(() => loadConversations(user.id));
    load
      .then((conversations) => {
        if (this.destroyed || version !== this.loadVersion) return;
        this.conversations = conversations;
        this.render();
      })
      .catch((error) => {
        if (this.destroyed || version !== this.loadVersion) return;
        console.error('Could not load messages in the dock:', error);
        showToast(error.message || 'Could not load your messages.');
      })
      .finally(() => {
        if (this.destroyed || version !== this.loadVersion) return;
        this.loading = false;
        this.render();
      });

    if (remote) {
      this.unsubscribeRemoteMessages = subscribeToRemoteMessages(
        user.id,
        (event) => { void this.refreshRemoteConversations(event, version, user.id); },
        (status, error) => {
          if ((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') && !this.realtimeWarningShown) {
            this.realtimeWarningShown = true;
            console.error('Live message connection failed:', error);
            showToast('Live message updates are unavailable. Refresh to sync your messages.');
          }
        },
      );
    }
  }

  destroy() {
    this.destroyed = true;
    this.loadVersion += 1;
    this.unsubscribeRemoteMessages?.();
    this.unsubscribeRemoteMessages = null;
    this.container.removeEventListener('click', this.handleClick);
    this.container.removeEventListener('input', this.handleInput);
    this.container.removeEventListener('submit', this.handleSubmit);
    document.removeEventListener('keydown', this.handleKeydown);
    this.container.remove();
  }

  handleClick(event) {
    const button = event.target.closest('[data-message-action]');
    if (!button || !this.container.contains(button)) return;

    const { messageAction: action, conversationId } = button.dataset;
    if (action === 'toggle') {
      if (!this.user) {
        window.location.href = 'messages.html';
      } else {
        this.isOpen = !this.isOpen;
        this.render();
      }
    } else if (action === 'close-panel') {
      this.isOpen = false;
      this.render();
      this.container.querySelector('.message-dock__toggle')?.focus();
    } else if (action === 'open-conversation') {
      void this.openConversation(conversationId);
    } else if (action === 'close-conversation') {
      this.closeConversation(conversationId);
    } else if (action === 'show-inbox') {
      this.isOpen = true;
      this.render();
      this.container.querySelector('.message-dock__conversation')?.focus();
    }
  }

  handleInput(event) {
    const input = event.target.closest('[data-message-input]');
    if (!input || !this.container.contains(input)) return;

    this.drafts[input.dataset.messageInput] = input.value;
    const send = input.form?.querySelector('[data-message-action="send"]');
    if (send) {
      send.disabled = this.sendingId === input.dataset.messageInput || !input.value.trim();
    }
  }

  handleSubmit(event) {
    const form = event.target.closest('[data-message-form]');
    if (!form || !this.container.contains(form)) return;
    event.preventDefault();
    const input = form.querySelector('[data-message-input]');
    if (input) void this.sendMessage(input.dataset.messageInput, input.value);
  }

  handleKeydown(event) {
    if (event.key !== 'Escape' || !this.isOpen) return;
    this.isOpen = false;
    this.render();
    this.container.querySelector('.message-dock__toggle')?.focus();
  }

  async openConversation(id) {
    const conversation = this.conversations.find((item) => item.id === id);
    if (!conversation || !this.user) return;
    const version = this.loadVersion;
    const userId = this.user.id;

    if (!this.openIds.includes(id)) this.openIds.push(id);
    this.activeId = id;
    this.isOpen = false;
    this.conversations = this.conversations.map((item) =>
      item.id === id ? { ...item, unread: 0 } : item);
    if (!this.remote) saveConversations(this.user.id, this.conversations);
    this.render();
    this.focusInput(id);

    if (!this.remote) return;
    try {
      await markRemoteConversationRead(id, userId);
      if (this.destroyed || version !== this.loadVersion) return;
      const conversations = await fetchRemoteConversations(userId);
      if (this.destroyed || version !== this.loadVersion) return;
      this.conversations = conversations;
      this.render();
      this.focusInput(id);
    } catch (error) {
      if (this.destroyed || version !== this.loadVersion) return;
      console.error('Could not mark the conversation as read:', error);
      showToast(error.message || 'Could not update the conversation.');
    }
  }

  async refreshRemoteConversations(event, version, userId) {
    try {
      let conversations = await fetchRemoteConversations(userId);
      if (this.destroyed || version !== this.loadVersion) return;

      const incoming = event.type === 'message' && event.record.sender_id !== userId;
      const conversationId = event.record?.conversation_id || event.record?.id;
      if (incoming && this.openIds.includes(conversationId)) {
        await markRemoteConversationRead(conversationId, userId);
        conversations = await fetchRemoteConversations(userId);
      }
      if (this.destroyed || version !== this.loadVersion) return;

      this.conversations = conversations;
      this.render();
      if (incoming && !this.openIds.includes(conversationId)
        && getSettings().notifications.messages !== false) {
        const conversation = conversations.find((item) => item.id === conversationId);
        if (conversation) showToast(`New message from ${conversation.name}`);
      }
    } catch (error) {
      if (this.destroyed || version !== this.loadVersion) return;
      console.error('Could not sync live messages in the dock:', error);
      showToast(error.message || 'Live messages could not be refreshed.');
    }
  }

  closeConversation(id) {
    this.openIds = this.openIds.filter((openId) => openId !== id);
    if (this.activeId === id) this.activeId = this.openIds[this.openIds.length - 1] || null;
    this.render();
    this.container.querySelector('.message-dock__toggle')?.focus();
  }

  async sendMessage(id, value) {
    const text = value.trim().slice(0, MAX_LENGTH);
    if (!text || this.sendingId || !this.user) return;

    const version = this.loadVersion;
    const userId = this.user.id;
    this.sendingId = id;
    const input = Array.from(this.container.querySelectorAll('[data-message-input]'))
      .find((element) => element.dataset.messageInput === id);
    if (input) {
      input.disabled = true;
      const send = input.form?.querySelector('[data-message-action="send"]');
      if (send) send.disabled = true;
    }

    try {
      if (this.remote) {
        const sent = await sendRemoteMessage(id, text);
        if (this.destroyed || version !== this.loadVersion) return;
        this.conversations = this.conversations.map((conversation) => {
          if (conversation.id !== id || conversation.messages.some((message) => message.id === sent.id)) {
            return conversation;
          }
          return {
            ...conversation,
            messages: [...conversation.messages, sent],
            unread: 0,
          };
        });
      } else {
        this.conversations = this.conversations.map((conversation) =>
          conversation.id === id
            ? {
              ...conversation,
              messages: [...conversation.messages, makeMessage('me', text)],
              unread: 0,
            }
            : conversation);
        saveConversations(this.user.id, this.conversations);
      }
      this.drafts[id] = '';
    } catch (error) {
      if (this.destroyed || version !== this.loadVersion) return;
      console.error('Could not send a message from the dock:', error);
      showToast(error.message || 'Your message could not be sent.');
    } finally {
      if (this.destroyed || version !== this.loadVersion) return;
      this.sendingId = null;
      this.render();
      this.focusInput(id);
    }
  }

  focusInput(id) {
    const input = Array.from(this.container.querySelectorAll('[data-message-input]'))
      .find((element) => element.dataset.messageInput === id);
    input?.focus();
  }

  renderPanel() {
    let conversationContent;
    if (this.loading) {
      conversationContent = createElement('p', { class: 'message-dock__status', role: 'status' }, 'Loading conversations…');
    } else if (this.conversations.length) {
      conversationContent = createElement('ul', { class: 'message-dock__list' },
        this.conversations.map((conversation) => {
          const latest = lastMessage(conversation);
          const button = createElement('button', {
            class: 'message-dock__conversation',
            type: 'button',
            'aria-label': `Chat with ${conversation.name}${conversation.unread ? `, ${conversation.unread} unread` : ''}`,
            dataset: { messageAction: 'open-conversation', conversationId: conversation.id },
          },
          createElement('span', { class: 'message-dock__avatar', 'aria-hidden': 'true' }, conversation.initials),
          createElement('span', { class: 'message-dock__conversation-copy' },
            createElement('span', { class: 'message-dock__name' }, conversation.name),
            createElement('span', { class: 'message-dock__product' }, conversation.productTitle || 'Listing'),
            createElement('span', { class: 'message-dock__preview' }, latest?.text || 'No messages yet')),
          conversation.unread > 0
            ? createElement('span', { class: 'message-dock__badge', 'aria-label': `${conversation.unread} unread` }, String(conversation.unread))
            : '');
          return createElement('li', {}, button);
        }));
    } else {
      conversationContent = createElement(
        'p',
        { class: 'message-dock__status' },
        'No conversations yet. Message a seller from a listing to get started.',
      );
    }

    return createElement('section', {
      class: 'message-dock__panel',
      id: 'message-dock-panel',
      'aria-label': 'Messages',
    },
    createElement('header', { class: 'message-dock__panel-header' },
      createElement('div', {},
        createElement('h2', {}, 'Messages'),
        createElement('p', {}, 'Pick a conversation to chat.')),
      createElement('button', {
        class: 'message-dock__icon-button',
        type: 'button',
        'aria-label': 'Close messages',
        dataset: { messageAction: 'close-panel' },
      }, createElement('span', { 'aria-hidden': 'true' }, '×'))),
    conversationContent,
    createElement('a', { class: 'message-dock__all-link', href: 'messages.html' }, 'Go to all messages'));
  }

  renderWindow(conversation) {
    const messages = conversation.messages.length
      ? conversation.messages.map((message) => createElement('div', {
        class: `message-dock__bubble message-dock__bubble--${message.from}`,
      },
      createElement('p', {}, message.text),
      createElement('time', { datetime: message.at }, timeFormat.format(new Date(message.at)))))
      : [createElement('p', { class: 'message-dock__empty' }, 'Start the conversation.')];

    const inputId = `message-dock-input-${conversation.id}`;
    const sending = this.sendingId === conversation.id;
    const input = createElement('input', {
      class: 'message-dock__input',
      id: inputId,
      type: 'text',
      maxlength: MAX_LENGTH,
      placeholder: 'Write a message…',
      value: this.drafts[conversation.id] || '',
      dataset: { messageInput: conversation.id },
    });
    input.disabled = sending;
    const send = createElement('button', {
      class: 'message-dock__send',
      type: 'submit',
      'aria-label': 'Send message',
      dataset: { messageAction: 'send' },
    }, makeIcon('m22 2-7 20-4-9-9-4Z M22 2 11 13'));
    send.disabled = sending || !(this.drafts[conversation.id] || '').trim();
    return createElement('section', {
      class: `message-dock__window${conversation.id === this.activeId ? ' is-active' : ''}`,
      'aria-label': `Conversation with ${conversation.name}`,
      dataset: { conversationWindow: conversation.id },
    },
    createElement('header', { class: 'message-dock__window-header' },
      createElement('span', { class: 'message-dock__avatar', 'aria-hidden': 'true' }, conversation.initials),
      createElement('h2', { title: conversation.name }, conversation.name),
      createElement('button', {
        class: 'message-dock__inbox-button',
        type: 'button',
        'aria-label': 'Show conversations',
        dataset: { messageAction: 'show-inbox' },
      }, 'Inbox'),
      createElement('button', {
        class: 'message-dock__icon-button',
        type: 'button',
        'aria-label': `Close conversation with ${conversation.name}`,
        dataset: { messageAction: 'close-conversation', conversationId: conversation.id },
      }, createElement('span', { 'aria-hidden': 'true' }, '×'))),
    createElement('a', {
      class: 'message-dock__context',
      href: conversation.contextType === 'request'
        ? 'requests.html'
        : `product.html?id=${encodeURIComponent(conversation.productId)}`,
    }, conversation.productTitle || 'View listing'),
    createElement('div', { class: 'message-dock__thread', 'aria-live': 'polite' }, messages),
    createElement('form', {
      class: 'message-dock__composer',
      dataset: { messageForm: conversation.id },
    },
    createElement('label', {
      class: 'visually-hidden',
      for: inputId,
    }, `Message ${conversation.name}`),
    input,
    send));
  }

  render() {
    const unreadCount = this.conversations.reduce((total, conversation) => total + conversation.unread, 0);
    const toggle = createElement('button', {
      class: 'message-dock__toggle',
      type: 'button',
      'aria-label': this.isOpen
        ? 'Close messages'
        : `Open messages${unreadCount ? `, ${unreadCount} unread` : ''}`,
      'aria-expanded': String(this.isOpen),
      'aria-controls': 'message-dock-panel',
      id: 'message-dock-toggle',
      dataset: { messageAction: 'toggle' },
    },
    makeIcon('M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z'),
    unreadCount > 0
      ? createElement('span', { class: 'message-dock__unread' }, unreadCount > 9 ? '9+' : String(unreadCount))
      : '');
    const dock = createElement('div', { class: 'message-dock' }, toggle, this.isOpen ? this.renderPanel() : null);
    const openConversations = this.openIds
      .map((id) => this.conversations.find((conversation) => conversation.id === id))
      .filter(Boolean);
    const windows = createElement('div', {
      class: `message-dock__windows${this.isOpen ? ' message-dock__windows--list-open' : ''}`,
    }, openConversations.map((conversation) => this.renderWindow(conversation)));
    this.container.replaceChildren(dock, windows);
  }
}

export function mountMessageDock(user) {
  const container = document.getElementById('message-dock-root')
    || createElement('div', { id: 'message-dock-root' });
  if (!container.isConnected) document.body.appendChild(container);
  const dock = new MessageDock(container, user);
  return {
    setUser: (nextUser) => dock.setUser(nextUser),
    destroy: () => dock.destroy(),
  };
}
