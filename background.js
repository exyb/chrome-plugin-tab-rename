/**
 * background.js
 * Chrome 插件 service worker，负责响应 popup 的标签页重命名请求
 */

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
            sendResponse({ success: false, error: chrome.runtime.lastError.message });
          } else {
            sendResponse({ success: true });
          }
        }
      );
      // 必须返回 true 以支持异步 sendResponse
      return true;
    } else {
      sendResponse({ success: false, error: 'chrome.scripting API 不可用，请升级 Chrome 浏览器并确保 manifest.json 已声明 "scripting" 权限。' });
    }
  }
});
