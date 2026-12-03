(() => {
  let theme = 'light';

  try {
    const cachedUser = JSON.parse(localStorage.getItem('redeal_user') || 'null');
    const userId = cachedUser && !cachedUser.isDemo ? cachedUser.id : null;
    const settingsKey = userId ? `redeal_settings_${userId}` : 'redeal_settings';
    const settings = JSON.parse(localStorage.getItem(settingsKey) || '{}') || {};
    if (['light', 'dark', 'system'].includes(settings.theme)) theme = settings.theme;
  } catch (error) {
    console.warn('Could not restore the theme before page render:', error);
  }

  const systemPrefersDark = typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = theme === 'dark'
    || (theme === 'system' && systemPrefersDark)
    ? 'dark'
    : 'light';
})();
