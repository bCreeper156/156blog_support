(function () {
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

  applyTheme(readTheme() === DARK ? DARK : LIGHT);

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
