const BLOGS = [
  { name: '羊角快车blog', url: 'https://jiaoblog.dpdns.org/', desc: '把有用的东西，合成你需要的模样' },
  { name: 'YuJing的记忆终端', url: 'https://yujingblog.top/', desc: '记一些无用的日常，和有光的时刻。' },
  { name: '咸鱼小窝', url: 'https://blog.fishqaq.com/', desc: 'Think Different' }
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
