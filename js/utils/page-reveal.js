const REVEAL_SELECTOR = [
  'main > *',
  'main section',
  'main article',
  'main form',
  'main .form-group',
  'main .product-card',
  'main .request-card',
  'main .profile-section',
  'main .profile-shortcuts',
  'main .settings-section',
  'main .settings-row',
  'main .stat-card',
  'main .chat__item',
  'main .requests-chip',
].join(', ');

function hasReducedMotionPreference() {
  return document.documentElement.dataset.motion === 'reduced'
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function initializePageReveal() {
  const main = document.querySelector('main');
  if (!main || document.body.classList.contains('homepage')) return;
  if (!('IntersectionObserver' in window) || !('animate' in Element.prototype)) return;
  if (hasReducedMotionPreference()) return;

  const motionStyles = getComputedStyle(document.documentElement);
  const duration = Number.parseFloat(motionStyles.getPropertyValue('--motion-duration-slow'));
  const stagger = Number.parseFloat(motionStyles.getPropertyValue('--motion-stagger'));
  const easing = motionStyles.getPropertyValue('--motion-easing-enter').trim();
  const revealOffset = motionStyles.getPropertyValue('--motion-distance-reveal').trim();

  const observed = new WeakSet();
  const delays = new WeakMap();
  const observer = new IntersectionObserver((entries, currentObserver) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      if (hasReducedMotionPreference()) {
        currentObserver.unobserve(entry.target);
        return;
      }

      const animation = entry.target.animate(
        [{ transform: `translateY(${revealOffset})` }, { transform: 'translateY(0)' }],
        { duration, delay: delays.get(entry.target) || 0, easing },
      );
      animation.onfinish = () => animation.cancel();
      currentObserver.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -40px 0px', threshold: 0.1 });

  function observeTarget(target) {
    if (observed.has(target) || target.closest('[hidden]')) return;
    observed.add(target);

    const siblings = Array.from(target.parentElement.children)
      .filter((sibling) => sibling.matches(REVEAL_SELECTOR));
    delays.set(target, Math.min(Math.max(siblings.indexOf(target), 0) * stagger, stagger * 4));
    observer.observe(target);
  }

  function scan(node) {
    if (!(node instanceof Element)) return;
    if (node.matches(REVEAL_SELECTOR)) observeTarget(node);
    node.querySelectorAll(REVEAL_SELECTOR).forEach(observeTarget);
  }

  scan(main);
  const mutationObserver = new MutationObserver((records) => {
    records.forEach((record) => {
      if (record.type === 'attributes') {
        if (!record.target.closest('[hidden]')) scan(record.target);
        return;
      }
      record.addedNodes.forEach(scan);
    });
  });
  mutationObserver.observe(main, {
    attributes: true,
    attributeFilter: ['hidden'],
    childList: true,
    subtree: true,
  });

  window.addEventListener('pagehide', () => {
    observer.disconnect();
    mutationObserver.disconnect();
  }, { once: true });
}

initializePageReveal();
