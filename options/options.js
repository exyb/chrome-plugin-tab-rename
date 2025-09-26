// options.js
// 管理标签名称-网址记录

function renderRecords() {
  chrome.storage.local.get({ tabTitles: {} }, function (data) {
    const tabTitles = data.tabTitles;
    const listDiv = document.getElementById('records-list');
    listDiv.innerHTML = '';

    const keys = Object.keys(tabTitles);
    if (keys.length === 0) {
      listDiv.innerHTML = '<div class="empty-tip">暂无记录</div>';
      return;
    }

    keys.forEach(url => {
      const title = tabTitles[url];
      const recordDiv = document.createElement('div');
      recordDiv.className = 'record-item';

      const urlSpan = document.createElement('span');
      urlSpan.className = 'record-url';
      urlSpan.textContent = url;

      const titleInput = document.createElement('input');
      titleInput.className = 'record-title-input';
      titleInput.value = title;

      const saveBtn = document.createElement('button');
      saveBtn.className = 'save-btn';
      saveBtn.textContent = '保存';

      const delBtn = document.createElement('button');
      delBtn.className = 'del-btn';
      delBtn.textContent = '删除';

      saveBtn.onclick = function () {
        const newTitle = titleInput.value.trim();
        if (!newTitle) return;
        tabTitles[url] = newTitle;
        chrome.storage.local.set({ tabTitles }, renderRecords);

        // 调试：尝试同步修改所有匹配标签页的标题
        chrome.tabs && chrome.tabs.query && chrome.scripting && chrome.tabs.query({}, function(tabs) {
          tabs.forEach(tab => {
            // 只对url完全匹配的标签页注入脚本
            if (tab.url === url) {
              console.log('正在尝试修改标签页标题:', tab.id, newTitle);
              chrome.scripting.executeScript({
                target: { tabId: tab.id },
                func: (title) => { document.title = title; },
                args: [newTitle]
              }, () => {
                console.log('标签页标题已注入修改:', tab.id);
              });
            }
          });
        });
      };

      delBtn.onclick = function () {
        delete tabTitles[url];
        chrome.storage.local.set({ tabTitles }, renderRecords);
      };

      recordDiv.appendChild(urlSpan);
      recordDiv.appendChild(titleInput);
      recordDiv.appendChild(saveBtn);
      recordDiv.appendChild(delBtn);

      listDiv.appendChild(recordDiv);
    });
  });
}

document.addEventListener('DOMContentLoaded', function () {
  renderRecords();

  document.getElementById('clear-all-btn').onclick = function () {
    chrome.storage.local.set({ tabTitles: {} }, renderRecords);
  };
});
