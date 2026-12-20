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
  var parentDomAccessible = false;
  var currentTheme = null;
  var ackTimer = null;
  var themeTimer = null;
  var themeObserver = null;
  var themeRafId = null;
  var mqHandler = null;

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
    if (themeTimer) { clearInterval(themeTimer); themeTimer = null; }
    if (themeRafId && window.cancelAnimationFrame) window.cancelAnimationFrame(themeRafId);
    themeRafId = null;
    if (themeObserver) { themeObserver.disconnect(); themeObserver = null; }
    document.documentElement.classList.remove('blog-world-embed');
    document.documentElement.classList.add('embed-rejected');
    ensureRejectOverlay();
  }

  function applyTheme(theme) {
    var next = theme === 'dark' ? 'dark' : 'light';
    if (currentTheme === next) return;
    currentTheme = next;
    document.documentElement.classList.toggle('dark-mode', next === 'dark');
    document.documentElement.setAttribute('data-parent-theme', next);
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

  function themeFromElement(el) {
    if (!el) return null;
    var attr = el.getAttribute('data-theme') || el.getAttribute('data-bs-theme') ||
      el.getAttribute('data-color-scheme');
    if (attr === 'dark' || attr === 'light') return attr;
    if (el.classList) {
      if (el.classList.contains('dark-mode') || el.classList.contains('dark') ||
          el.classList.contains('theme-dark')) return 'dark';
    }
    return null;
  }

  function probeParentDom() {
    if (!isEmbedded) return;
    try {
      var pWin = window.parent;
      var doc = pWin.document;
      var root = doc.documentElement;
      var body = doc.body;
      parentDomAccessible = true;

      var detected = themeFromElement(root) || themeFromElement(body);
      if (!detected && pWin.getComputedStyle) {
        var bg = pWin.getComputedStyle(body || root).backgroundColor || '';
        var match = bg.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/);
        if (match && (match[4] === undefined || parseFloat(match[4]) > .1)) {
          var luminance = (0.299 * +match[1] + 0.587 * +match[2] + 0.114 * +match[3]) / 255;
          if (luminance < .45) detected = 'dark';
          else if (luminance > .85) detected = 'light';
        }
      }
      if (detected) applyTheme(detected);
    } catch (e) { /* 跨域时无法读取父页面 DOM，依赖 postMessage */ }
  }

  function watchParentDom() {
    if (!isEmbedded || themeObserver || typeof MutationObserver === 'undefined') return;
    try {
      var doc = window.parent.document;
      var targets = [doc.documentElement, doc.body].filter(Boolean);
      if (!targets.length) return;
      themeObserver = new MutationObserver(function () { probeParentDom(); });
      targets.forEach(function (el) {
        themeObserver.observe(el, {
          attributes: true,
          attributeFilter: ['class', 'data-theme', 'data-bs-theme', 'data-color-scheme', 'style']
        });
      });
      parentDomAccessible = true;
    } catch (e) { /* 跨域时无法监听父页面 DOM */ }
  }

  function fastProbe() {
    if (rejected || !verified) { themeRafId = null; return; }
    probeParentDom();
    if (window.requestAnimationFrame) {
      themeRafId = window.requestAnimationFrame(fastProbe);
    } else {
      themeRafId = null;
    }
  }

  function syncNow() {
    if (rejected || (!verified && !isEmbedded)) return;
    probeParentDom();
    requestTheme();
  }

  function startThemeWatch() {
    watchParentDom();
    fastProbe();

    if (themeTimer) clearInterval(themeTimer);
    themeTimer = setInterval(function () {
      if (rejected) return;
      requestTheme();
    }, 150);

    window.addEventListener('focus', syncNow, false);
    window.addEventListener('pageshow', syncNow, false);

    if (window.matchMedia && !mqHandler) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      mqHandler = function (e) {
        if (!parentDomAccessible && !parentThemeReceived) applyTheme(e.matches ? 'dark' : 'light');
      };
      if (mq.addEventListener) mq.addEventListener('change', mqHandler);
      else if (mq.addListener) mq.addListener(mqHandler);
    }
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
    startThemeWatch();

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
