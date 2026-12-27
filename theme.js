(function () {
  // 嵌入模式下主题由父页面控制；校验失败时不再执行主题逻辑
  if (window.__BLOG_WORLD_EMBED__ || window.__BLOG_WORLD_REJECTED__) return;

  const STORAGE_KEY = 'blogjuhe-theme';
  const DARK = 'dark';
  const LIGHT = 'light';

  function readTheme() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      return null;
    }
  }

  function saveTheme(theme) {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (e) {
      // 隐私模式下存储不可用时仍允许本次切换
    }
  }

  function applyTheme(theme) {
    document.documentElement.classList.toggle('dark-mode', theme === DARK);
  }

  const stored = readTheme();
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  applyTheme(stored === DARK || (stored === null && prefersDark) ? DARK : LIGHT);

  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.getElementById('darkModeToggle');
    if (!toggle) return;

    toggle.addEventListener('click', e => {
      e.preventDefault();
      const next = document.documentElement.classList.contains('dark-mode') ? LIGHT : DARK;
      applyTheme(next);
      saveTheme(next);
    });
  });
})();
