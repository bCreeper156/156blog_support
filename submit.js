document.addEventListener('DOMContentLoaded', () => {
  if (window.M) {
    M.FormSelect.init(document.querySelectorAll('select'));
    M.textareaAutoResize(document.getElementById('blogDesc'));
  }

  document.getElementById('submitForm').addEventListener('submit', e => {
    e.preventDefault();

    const name = document.getElementById('blogName').value.trim();
    const url = document.getElementById('blogUrl').value.trim();
    if (!name || !url) return;

    const feed = document.getElementById('blogFeed').value.trim();
    const category = document.getElementById('blogCategory').value;
    const desc = document.getElementById('blogDesc').value.trim();
    const contact = document.getElementById('contact').value.trim();

    const title = `[收录申请] ${name}`;
    const body = [
      '### 博客信息',
      `- 名称：${name}`,
      `- 地址：${url}`,
      `- RSS：${feed || '未提供'}`,
      `- 分类：${category}`,
      `- 简介：${desc || '未提供'}`,
      '',
      '### 提交者',
      `- 联系方式：${contact || '未提供'}`,
      '',
      '请博主确认是否同意收录；如不希望被收录，请关闭该 Issue。'
    ].join('\n');

    document.getElementById('issueTitle').value = title;
    document.getElementById('issueBody').value = body;

    document.getElementById('submitResult').classList.add('is-visible');

    e.target.submit();
  });
});
