// content.js
// 自动根据 tabTitles 匹配当前页面 url 并修改页面标题

(function () {
  console.log('content.js loaded');
  if (!window.chrome || !window.chrome.storage || !window.chrome.storage.local) {
    console.log('无法访问 chrome.storage.local');
    return;
  }
  chrome.storage.local.get({ tabTitles: [] }, function (data) {
    let tabTitles = data.tabTitles || [];
    if (!Array.isArray(tabTitles)) {
      // 兼容对象结构
      tabTitles = Object.entries(tabTitles).map(([url, newTitle]) => ({
        url,
        newTitle
      }));
    }
    const currentUrl = window.location.href;
    const matched = tabTitles.find(t => t.url === currentUrl && t.newTitle && t.newTitle.trim());
    if (matched) {
      document.title = matched.newTitle;
      console.log('已修改标题为:', matched.newTitle);
    } else {
      console.log('未找到匹配标题');
    }
  });
})();
