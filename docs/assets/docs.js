(function () {
  'use strict';

  var navData = window.DOCS_NAV || [];
  var BASE = 'articles/';
  var navEl = document.getElementById('docsNav');
  var articleEl = document.getElementById('docsArticle');
  var crumbEl = document.getElementById('docsBreadcrumb');
  var pagerEl = document.getElementById('docsPager');
  var searchEl = document.getElementById('docsSearch');

  var flat = [];
  var byId = {};

  function walk(items, parents, onLeaf) {
    items.forEach(function (item) {
      if (item.children && item.children.length) {
        walk(item.children, parents.concat(item.title), onLeaf);
      } else if (item.id) {
        var node = { id: item.id, title: item.title, parents: parents };
        flat.push(node);
        byId[item.id] = node;
        if (onLeaf) onLeaf(node);
      }
    });
  }
  walk(navData, []);

  function makeGroup(item, parents) {
    var li = document.createElement('li');
    li.className = 'docs-group';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'docs-group-label';
    btn.textContent = item.title;
    btn.addEventListener('click', function () {
      li.classList.toggle('collapsed');
    });
    li.appendChild(btn);

    var ul = document.createElement('ul');
    item.children.forEach(function (child) {
      if (child.children && child.children.length) {
        ul.appendChild(makeGroup(child, parents.concat(item.title)));
      } else if (child.id) {
        ul.appendChild(makeLink(child, parents.concat(item.title)));
      }
    });
    li.appendChild(ul);
    return li;
  }

  function makeLink(item, parents) {
    var li = document.createElement('li');
    var a = document.createElement('a');
    a.className = 'docs-link';
    a.href = '#/' + item.id;
    a.textContent = item.title;
    a.dataset.id = item.id;
    a.dataset.text = (parents.concat(item.title).join(' ')).toLowerCase();
    li.appendChild(a);
    return li;
  }

  function renderNav() {
    var label = document.createElement('div');
    label.className = 'docs-nav-label';
    label.textContent = '文档目录';
    navEl.appendChild(label);

    var ul = document.createElement('ul');
    navData.forEach(function (item) {
      if (item.children && item.children.length) ul.appendChild(makeGroup(item, []));
      else if (item.id) ul.appendChild(makeLink(item, []));
    });
    navEl.appendChild(ul);
  }

  function currentId() {
    var m = location.hash.match(/^#\/([^/?#]+)/);
    var id = m ? decodeURIComponent(m[1]) : '';
    return byId[id] ? id : (flat[0] && flat[0].id);
  }

  function renderBreadcrumb(node) {
    crumbEl.textContent = '';
    node.parents.forEach(function (title) {
      var s = document.createElement('span');
      s.textContent = title;
      crumbEl.appendChild(s);
      var sep = document.createElement('span');
      sep.className = 'sep';
      sep.textContent = '›';
      crumbEl.appendChild(sep);
    });
    var cur = document.createElement('span');
    cur.className = 'current';
    cur.textContent = node.title;
    crumbEl.appendChild(cur);
  }

  function renderPager(node) {
    pagerEl.textContent = '';
    var i = flat.indexOf(node);
    if (i > 0) {
      var prev = document.createElement('a');
      prev.className = 'prev';
      prev.href = '#/' + flat[i - 1].id;
      prev.innerHTML = '<small>← 上一篇</small>' + escapeHtml(flat[i - 1].title);
      pagerEl.appendChild(prev);
    }
    if (i < flat.length - 1) {
      var next = document.createElement('a');
      next.className = 'next';
      next.href = '#/' + flat[i + 1].id;
      next.innerHTML = '<small>下一篇 →</small>' + escapeHtml(flat[i + 1].title);
      pagerEl.appendChild(next);
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function markActive(id) {
    document.querySelectorAll('.docs-link').forEach(function (a) {
      var active = a.dataset.id === id;
      a.classList.toggle('active', active);
      if (active) {
        a.setAttribute('aria-current', 'page');
        var group = a.closest('.docs-group');
        while (group) {
          group.classList.remove('collapsed');
          group = group.parentElement.closest('.docs-group');
        }
      } else {
        a.removeAttribute('aria-current');
      }
    });
  }

  function externalizeLinks() {
    articleEl.querySelectorAll('a[href]').forEach(function (a) {
      var href = a.getAttribute('href');
      if (/^https?:\/\//i.test(href) && a.target !== '_blank') {
        a.target = '_blank';
        a.rel = 'noopener';
      }
    });
  }

  function load(id) {
    var node = byId[id];
    if (!node) return;
    renderBreadcrumb(node);
    renderPager(node);
    markActive(id);
    document.title = node.title + ' · 156博客文档';

    fetch(BASE + id + '.html', { cache: 'no-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      })
      .then(function (html) {
        articleEl.innerHTML = html;
        externalizeLinks();
      })
      .catch(function () {
        articleEl.innerHTML = '<h1>文章加载失败</h1><p>无法读取 <code>' +
          escapeHtml(BASE + id + '.html') +
          '</code>。若通过 <code>file://</code> 直接打开页面，浏览器会拦截本地文件读取，请在本目录启动本地服务器后访问，例如：<code>python -m http.server 8000</code>。</p>';
      });
  }

  function render() {
    load(currentId());
    closeNav();
  }

  function applyFilter() {
    var q = searchEl.value.trim().toLowerCase();
    document.querySelectorAll('.docs-link').forEach(function (a) {
      a.parentElement.classList.toggle('hidden', !!q && a.dataset.text.indexOf(q) === -1);
    });
    document.querySelectorAll('.docs-group').forEach(function (g) {
      var links = g.querySelectorAll('.docs-link');
      var visible = Array.prototype.some.call(links, function (a) {
        return !a.parentElement.classList.contains('hidden');
      });
      g.classList.toggle('hidden', !!q && !visible);
      if (q && visible) g.classList.remove('collapsed');
    });
    if (!q) markActive(currentId());
  }

  function closeNav() {
    document.body.classList.remove('nav-open');
    var toggle = document.getElementById('menuToggle');
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
  }

  function initTheme() {
    var stored = null;
    try { stored = localStorage.getItem('blogjuhe-theme'); } catch (e) { /* ignore */ }
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.classList.toggle('dark-mode', stored === 'dark' || (stored === null && prefersDark));

    document.getElementById('themeToggle').addEventListener('click', function () {
      var dark = document.documentElement.classList.toggle('dark-mode');
      try { localStorage.setItem('blogjuhe-theme', dark ? 'dark' : 'light'); } catch (e) { /* ignore */ }
    });
  }

  function initNavToggle() {
    var toggle = document.getElementById('menuToggle');
    toggle.addEventListener('click', function () {
      var open = document.body.classList.toggle('nav-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    document.getElementById('docsOverlay').addEventListener('click', closeNav);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeNav();
    });
  }

  renderNav();
  initTheme();
  initNavToggle();
  searchEl.addEventListener('input', applyFilter);
  window.addEventListener('hashchange', render);
  render();
})();
