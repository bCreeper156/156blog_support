// ========== 博客源配置 ==========
// avatar：可选外链头像地址，留空显示默认文字头像
// 标签：category 可写字符串或数组，也可用 tags: ['技术', '开源'] 添加多个标签
const SOURCES = [
//  { name: '羊角快车blog', url: 'https://jiaoblog.dpdns.org/rss.xml', home: 'https://jiaoblog.dpdns.org/', category: '技术', desc: '把有用的东西，合成你需要的模样', avatar: 'https://yangjiao.dpdns.org/images/avatar2.png' },
  { name: 'YuJing的记忆终端', url: 'https://yujingblog.top/rss.xml', home: 'https://yujingblog.top/', category: ['技术','人文'], desc: '记录一些无用的日常，和有光的时刻', avatar: 'https://yujingblog.top/assets/home/avatar.webp' },
  { name: '咸鱼小窝', url: 'https://blog.fishqaq.com/rss.xml', home: 'https://blog.fishqaq.com/', category: '技术', desc: 'Think Different', avatar: 'https://blog.fishqaq.com/images/avatar.webp' },
  { name: '720 科技的博客', url: 'https://720info.top/atom.xml', home: 'https://720info.top/', category: '技术', desc: '用代码解决问题，用文字收藏平凡日子', avatar: 'https://s41.ax1x.com/2026/08/03/pm5dNl9.jpg' }
];


let allPosts = [];
let activeCategory = '全部';

// 统一读取标签：兼容 category 字符串/数组，也支持 tags 数组
function tagsOf(item) {
  const raw = Array.isArray(item.tags) ? item.tags : item.category;
  if (Array.isArray(raw)) return raw.filter(Boolean);
  return raw ? [raw] : [];
}

// ========== 初始化 ==========
document.addEventListener('DOMContentLoaded', () => {
  if (window.__BLOG_WORLD_REJECTED__) return;
  renderBlogList();
  initChips();
  bindEvents();
  loadAllFeeds();
});

function bindEvents() {
  document.getElementById('searchInput').addEventListener('input', filterPosts);

  document.getElementById('categoryChips').addEventListener('click', e => {
    const chip = e.target.closest('.chip');
    if (chip) filterByCategory(chip.dataset.category);
  });

  bindMobileNav();
}

// ========== 移动端汉堡菜单 ==========
function bindMobileNav() {
  const button = document.getElementById('hamburgerBtn');
  const menu = document.getElementById('nav-mobile');
  const overlay = document.getElementById('navOverlay');
  const icon = button.querySelector('.material-icons');

  const setOpen = open => {
    menu.classList.toggle('is-open', open);
    overlay.classList.toggle('is-visible', open);
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
    if (icon) icon.textContent = open ? 'close' : 'menu';
  };

  button.addEventListener('click', () => {
    setOpen(!menu.classList.contains('is-open'));
  });

  overlay.addEventListener('click', () => setOpen(false));

  menu.addEventListener('click', e => {
    if (e.target.closest('a')) setOpen(false);
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') setOpen(false);
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 768) setOpen(false);
  });
}

// ========== 加载所有 RSS ==========
async function loadAllFeeds() {
  document.getElementById('loader').classList.add('is-visible');
  document.getElementById('blogGrid').innerHTML = '';

  const promises = SOURCES.map(source =>
    fetchFeed(source.url, source.name, tagsOf(source))
      .catch(err => {
        console.warn(`加载失败: ${source.name}`, err);
        return [];
      })
  );

  const results = await Promise.all(promises);
  allPosts = results.flat().sort((a, b) => new Date(b.date) - new Date(a.date));

  document.getElementById('loader').classList.remove('is-visible');
  renderPosts(allPosts);
}

// ========== 抓取单个 RSS ==========
async function fetchFeed(rssUrl, sourceName, tags) {
  const apiUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssUrl)}`;
  const res = await fetch(apiUrl);
  const data = await res.json();

  if (data.status !== 'ok') return [];

  return data.items.map(item => ({
    title: item.title || '无标题',
    link: item.link || '#',
    description: stripHtml(item.description || item.content || '').slice(0, 150) + '...',
    date: item.pubDate || '',
    author: item.author || sourceName,
    category: tags,
    thumbnail: item.thumbnail || extractImage(item.description || item.content || '')
  }));
}

// ========== 渲染卡片 ==========
function renderPosts(posts, animate = true) {
  const grid = document.getElementById('blogGrid');
  const empty = document.getElementById('emptyState');

  if (posts.length === 0) {
    grid.innerHTML = '';
    empty.classList.add('is-visible');
    return;
  }
  empty.classList.remove('is-visible');

  grid.innerHTML = posts.map((post, i) => `
    <div class="card${animate ? ` m2-fade-up m2-stagger-${(i % 8) + 1}` : ''}">
      ${post.thumbnail ? `<div class="card-thumb"><img src="${post.thumbnail}" alt=""></div>` : ''}
      <div class="card-content">
        <div class="card-title">${escapeHtml(post.title)}</div>
        <div class="card-subtitle">${escapeHtml(post.author)} · ${formatDate(post.date)}</div>
        <div class="card-description">${escapeHtml(post.description)}</div>
      </div>
      <div class="card-action">
        <a href="${post.link}" target="_blank">阅读全文 <i class="material-icons">arrow_forward</i></a>
        <span class="post-tags">${tagsOf(post).map(t => `<span class="chip">${escapeHtml(t)}</span>`).join('')}</span>
      </div>
    </div>
  `).join('');

  grid.querySelectorAll('.card-thumb img').forEach(img => {
    img.addEventListener('error', () => img.parentElement.classList.add('hidden'));
  });
}

// ========== 默认头像文字 ==========
function avatarLetter(name) {
  return String(name || '').trim().charAt(0) || '博';
}

// ========== 已收录博客 ==========
function renderBlogList(blogs = SOURCES) {
  const list = document.getElementById('siteBlogList');
  const empty = document.getElementById('blogEmpty');

  if (blogs.length === 0) {
    list.innerHTML = '';
    empty.classList.add('is-visible');
    return;
  }
  empty.classList.remove('is-visible');

  list.innerHTML = blogs.map((b, i) => {
    const letter = escapeHtml(avatarLetter(b.name));
    const avatar = `<span class="blog-avatar-fallback">${letter}</span>` +
      (b.avatar
        ? `<img class="blog-avatar-img" src="${escapeHtml(b.avatar)}" alt="" referrerpolicy="no-referrer">`
        : '');
    return `<a href="${escapeHtml(b.home)}" class="site-blog-item m2-fade-up m2-stagger-${(i % 8) + 1} waves-effect" target="_blank" rel="noopener">
      <span class="blog-avatar">${avatar}</span>
      <span class="blog-meta">
        <span class="blog-name">${escapeHtml(b.name)}</span>
        <span class="blog-desc">${escapeHtml(b.desc)}</span>
      </span>
      <span class="blog-tags">${tagsOf(b).map(t => `<span class="blog-cat">${escapeHtml(t)}</span>`).join('')}</span>
    </a>`;
  }).join('');

  list.querySelectorAll('.blog-avatar-img').forEach(img => {
    img.addEventListener('error', () => {
      img.style.display = 'none';
    }, { once: true });
  });
}

// ========== 分类标签 ==========
function initChips() {
  const categories = ['全部', ...new Set(SOURCES.flatMap(tagsOf))];
  const container = document.getElementById('categoryChips');
  container.innerHTML = categories.map((c, i) =>
    `<span class="chip m2-fade-up m2-stagger-${(i % 8) + 1} waves-effect ${c === '全部' ? 'active' : ''}" data-category="${c}">${c}</span>`
  ).join('');
}

function filterByCategory(category) {
  activeCategory = category;
  document.querySelectorAll('#categoryChips .chip').forEach(c => {
    c.classList.toggle('active', c.dataset.category === category);
  });
  filterPosts();
}

// ========== 搜索 + 筛选 ==========
function filterPosts() {
  const keyword = document.getElementById('searchInput').value.toLowerCase();

  const filteredBlogs = SOURCES.filter(b =>
    (activeCategory === '全部' || tagsOf(b).includes(activeCategory)) &&
    (!keyword || b.name.toLowerCase().includes(keyword))
  );
  renderBlogList(filteredBlogs);

  let filtered = allPosts;

  if (activeCategory !== '全部') {
    filtered = filtered.filter(p => tagsOf(p).includes(activeCategory));
  }
  if (keyword) {
    filtered = filtered.filter(p =>
      p.title.toLowerCase().includes(keyword) ||
      p.description.toLowerCase().includes(keyword)
    );
  }

  renderPosts(filtered, false);
}

// ========== 工具函数 ==========
function stripHtml(html) {
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  return tmp.textContent || tmp.innerText || '';
}

function escapeHtml(text) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
  return text.replace(/[&<>"']/g, m => map[m]);
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleDateString('zh-CN', { year: 'numeric', month: 'short', day: 'numeric' });
}

function extractImage(html) {
  const match = html.match(/<img[^>]+src="([^">]+)"/);
  return match ? match[1] : '';
}
