(function () {
  'use strict';

  // 每年 12 月 15 日至次年 1 月 15 日（含首尾两天，按访问者本地日期）
  var root = document.documentElement;
  var timer = null;

  function inRedSeason(date) {
    var month = date.getMonth() + 1;
    var day = date.getDate();
    return (month === 12 && day >= 15) || (month === 1 && day <= 15);
  }

  function scheduleNextDay() {
    if (timer) clearTimeout(timer);
    var now = new Date();
    var tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    timer = setTimeout(apply, Math.max(1000, tomorrow.getTime() - now.getTime()));
  }

  function apply() {
    root.classList.toggle('red-season', inRedSeason(new Date()));
    scheduleNextDay();
  }

  apply();

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) apply();
  });
})();
