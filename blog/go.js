const BLOGS = [
  { name: '阮一峰的网络日志', url: 'https://www.ruanyifeng.com/blog/', desc: '科技与人文随笔，长期更新的个人博客。' },
  { name: '酷壳 CoolShell', url: 'https://coolshell.cn/', desc: '陈皓的技术博客，聚焦编程、架构与工程思考。' },
  { name: '少数派', url: 'https://sspai.com/', desc: '高效工作与数字生活方式社区。' }
];

let currentPick = null;

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('shuttleBtn').addEventListener('click', pickRandomBlog);
  document.getElementById('confirmShuttle').addEventListener('click', confirmShuttle);
  document.getElementById('rerollShuttle').addEventListener('click', pickRandomBlog);
  document.getElementById('cancelShuttle').addEventListener('click', closeResult);
});

function pickRandomBlog() {
  currentPick = BLOGS[Math.floor(Math.random() * BLOGS.length)];

  document.getElementById('resultName').textContent = currentPick.name;
  document.getElementById('resultDesc').textContent = currentPick.desc;
  document.getElementById('resultUrl').textContent = currentPick.url;

  const result = document.getElementById('shuttleResult');
  result.classList.remove('is-visible');
  void result.offsetWidth;
  result.classList.add('is-visible');

  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    result.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function confirmShuttle() {
  if (!currentPick) return;
  window.open(currentPick.url, '_blank', 'noopener,noreferrer');
}

function closeResult() {
  document.getElementById('shuttleResult').classList.remove('is-visible');
  currentPick = null;
}
