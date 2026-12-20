(function () {
  'use strict';

  var ALLOWED_ORIGIN = 'https://156blog.pages.dev';
  var ACK_TIMEOUT = 3000;

  var MSG = {
    CHILD_OK: 'blog-world:embed-ok',
    CHILD_THEME_REQUEST: 'blog-world:theme-request',
    PARENT_ACK: 'blog-world:embed-ack',
    PARENT_REJECT: 'blog-world:embed-reject',
    PARENT_THEME: 'blog-world:theme'
  };

  var params = new URLSearchParams(window.location.search);
  var hasFatherParam = params.has('father_url');
  var fatherUrl = params.get('father_url');

  var paramOrigin = null;
  try { paramOrigin = new URL(fatherUrl).origin; } catch (e) { /* 非法 URL */ }

  var isEmbedded = window.self !== window.top;

  var referrerOrigin = null;
  try {
    if (document.referrer) referrerOrigin = new URL(document.referrer).origin;
  } catch (e) { /* 无效 referrer */ }

  var verified = false;
  var rejected = false;
  var parentThemeReceived = false;
  var ackTimer = null;

  function postToParent(message) {
    if (!isEmbedded) return;
    try {
      window.parent.postMessage(message, ALLOWED_ORIGIN);
    } catch (e) { /* 父窗口不可用 */ }
  }

  function ensureRejectOverlay() {
    if (document.getElementById('embedReject')) return;

    var overlay = document.createElement('div');
    overlay.id = 'embedReject';
    overlay.className = 'embed-reject';
    overlay.setAttribute('role', 'alertdialog');
    overlay.setAttribute('aria-live', 'assertive');
    overlay.innerHTML =
      '<div class="embed-reject__card">' +
      '<span class="material-icons" aria-hidden="true">block</span>' +
      '<h2>请求被拒绝</h2>' +
      '<p>该页面仅允许嵌入于 ' + ALLOWED_ORIGIN + '，请去除参数后重新访问。</p>' +
      '</div>';

    if (document.body) {
      document.body.appendChild(overlay);
    } else {
      document.addEventListener('DOMContentLoaded', function () {
        if (document.body) document.body.appendChild(overlay);
      }, { once: true });
    }
  }

  function rejectRequest() {
    if (rejected) return;
    rejected = true;
    verified = false;
    window.__BLOG_WORLD_REJECTED__ = true;
    window.__BLOG_WORLD_EMBED__ = false;
    if (ackTimer) clearTimeout(ackTimer);
    document.documentElement.classList.remove('blog-world-embed');
    document.documentElement.classList.add('embed-rejected');
    ensureRejectOverlay();
  }

  function applyTheme(theme) {
    var dark = theme === 'dark';
    document.documentElement.classList.toggle('dark-mode', dark);
    document.documentElement.setAttribute('data-parent-theme', dark ? 'dark' : 'light');
  }

  function initialTheme() {
    var stored = null;
    try { stored = localStorage.getItem('blogjuhe-theme'); } catch (e) { /* 隐私模式 */ }
    if (stored === 'dark' || stored === 'light') return stored;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
    return 'light';
  }

  function requestTheme() {
    postToParent({ type: MSG.CHILD_THEME_REQUEST });
  }

  function probeParentDom() {
    if (parentThemeReceived || !isEmbedded) return;
    try {
      var doc = window.parent.document;
      var root = doc.documentElement;
      var body = doc.body;
      var attr = root.getAttribute('data-theme') || root.getAttribute('data-bs-theme') ||
        (body && body.getAttribute('data-theme'));
      if (attr === 'dark' || attr === 'light') {
        applyTheme(attr);
        return;
      }
      if (root.classList.contains('dark-mode') ||
          (body && body.classList.contains('dark-mode'))) {
        applyTheme('dark');
      }
    } catch (e) { /* 跨域时无法读取父页面 DOM，依赖 postMessage */ }
  }

  function enableEmbedMode() {
    if (rejected || verified) return;
    verified = true;
    window.__BLOG_WORLD_EMBED__ = true;
    document.documentElement.classList.add('blog-world-embed');
    if (ackTimer) clearTimeout(ackTimer);

    applyTheme(initialTheme());
    probeParentDom();
    requestTheme();

    function markBody() {
      if (document.body) document.body.classList.add('embed-mode');
    }
    if (document.body) markBody();
    else document.addEventListener('DOMContentLoaded', markBody, { once: true });
  }

  function parseTheme(data) {
    if (typeof data === 'string') {
      var value = data.toLowerCase();
      return value === 'dark' || value === 'light' ? value : null;
    }
    if (!data || typeof data !== 'object') return null;

    if (data.darkMode === true || data.dark === true) return 'dark';
    if (data.darkMode === false || data.dark === false) return 'light';

    var candidates = [data.theme, data.mode, data.value, data.colorScheme];
    for (var i = 0; i < candidates.length; i++) {
      if (typeof candidates[i] === 'string') {
        var candidate = candidates[i].toLowerCase();
        if (candidate === 'dark' || candidate === 'light') return candidate;
      }
    }
    return null;
  }

  function handleMessage(event) {
    if (event.origin !== ALLOWED_ORIGIN) return;
    var data = event.data;

    if (data && typeof data === 'object') {
      var type = String(data.type || '');
      if (type === MSG.PARENT_REJECT || data.status === 'REJECT') {
        rejectRequest();
        return;
      }
      if (type === MSG.PARENT_ACK || data.status === 'OK') {
        if (hasFatherParam && isEmbedded && !verified) enableEmbedMode();
      }
    }

    var theme = parseTheme(data);
    if (theme) {
      parentThemeReceived = true;
      applyTheme(theme);
    }
  }

  window.addEventListener('message', handleMessage, false);

  if (hasFatherParam) {
    if (!isEmbedded || paramOrigin !== ALLOWED_ORIGIN) {
      rejectRequest();
    } else {
      postToParent('OK');
      postToParent({
        type: MSG.CHILD_OK,
        status: 'OK',
        fatherUrl: ALLOWED_ORIGIN,
        href: window.location.href
      });

      if (referrerOrigin === ALLOWED_ORIGIN) {
        enableEmbedMode();
      } else {
        ackTimer = setTimeout(function () {
          if (!verified) rejectRequest();
        }, ACK_TIMEOUT);
      }
    }
  } else if (isEmbedded) {
    requestTheme();
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden || (!verified && !isEmbedded)) return;
    probeParentDom();
    requestTheme();
  });
})();
