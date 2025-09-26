// popup.js
// 用于处理标签页重命名逻辑

// 获取当前活动标签页
function getCurrentTab(callback) {
  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    if (tabs.length > 0) {
      callback(tabs[0]);
    }
  });
}

// 保存标签名-网址到 storage
function saveTabTitle(url, title) {
  chrome.storage.local.get({ tabTitles: {} }, function (data) {
    const tabTitles = data.tabTitles;
    tabTitles[url] = title;
    chrome.storage.local.set({ tabTitles }, function () {
      // 保存成功
    });
  });
}

// 注入 content script 修改标签页标题
function setTabTitle(tabId, title, callback) {
  // 通过消息发送给 background.js 由 service worker 注入脚本
  try {
    chrome.runtime.sendMessage(
      { type: 'setTabTitle', tabId, title },
      (response) => {
        const status = document.getElementById('status');
        if (response && response.success) {
          callback && callback(response);
        } else {
          const errorMsg = response && response.error ? response.error : '未知错误';
          console.error('标签页标题修改失败:', errorMsg);
          if (status) {
            status.textContent = '标签页标题修改失败: ' + errorMsg;
            status.style.color = 'red';
          }
        }
      }
    );
  } catch (err) {
    console.error('执行脚本异常:', err);
    const status = document.getElementById('status');
    if (status) {
      status.textContent = '执行脚本异常: ' + err.message;
      status.style.color = 'red';
    }
  }
}

document.addEventListener('DOMContentLoaded', function () {
  const input = document.getElementById('tab-title-input');
  const btn = document.getElementById('rename-btn');
  const status = document.getElementById('status');

  getCurrentTab(function (tab) {
    // 预填充为已保存的标题或当前标题
    chrome.storage.local.get({ tabTitles: {} }, function (data) {
      const tabTitles = data.tabTitles;
      input.value = tabTitles[tab.url] || tab.title || '';
    });

    btn.addEventListener('click', function () {
      const newTitle = input.value.trim();
      if (!newTitle) {
        status.textContent = '请输入新标签名称';
        status.style.color = 'red';
        return;
      }
      setTabTitle(tab.id, newTitle, function () {
        saveTabTitle(tab.url, newTitle);
        status.textContent = '标签名已更新';
        status.style.color = 'green';
        setTimeout(() => {
          status.textContent = '';
        }, 1500);
      });
    });
  });
});
