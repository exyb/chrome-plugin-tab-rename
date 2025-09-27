/**
 * background.js
 * Chrome 插件 service worker，负责响应 popup 的标签页重命名请求
 * 日志开关由 chrome.storage.local.get({ debug: false }) 控制
 * 可在 options 页面或 popup 页面设置 debug=true/false
 */
const _rawLog = (...args) => { if (window._DEBUG) console.log(...args); };
chrome.storage.local.get({ debug: false }, function(data) {
  window._DEBUG = !!data.debug;
  // 你可以在此回调内安全使用 _rawLog(...) 输出调试信息
  // 例如：_rawLog('background.js loaded');
});

// 监听 popup.js 发来的重命名请求
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message && message.type === 'setTabTitle') {
    const { tabId, title } = message;
    if (chrome.scripting && typeof chrome.scripting.executeScript === 'function') {
      chrome.scripting.executeScript(
        {
          target: { tabId },
          func: (newTitle) => { document.title = newTitle; },
          args: [title]
        },
        (result) => {
          if (chrome.runtime.lastError) {
            _rawLog('标签页标题修改失败:', chrome.runtime.lastError.message);
            sendResponse({ success: false, error: chrome.runtime.lastError.message });
          } else {
            _rawLog('标签页标题修改成功:', tabId, title);
            sendResponse({ success: true });
          }
        }
      );
      // 必须返回 true 以支持异步 sendResponse
      return true;
    } else {
      _rawLog('chrome.scripting API 不可用');
      sendResponse({ success: false, error: 'chrome.scripting API 不可用，请升级 Chrome 浏览器并确保 manifest.json 已声明 "scripting" 权限。' });
    }
  }
});
