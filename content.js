/**
 * content.js
 * 日志开关由 chrome.storage.local.get({ debug: false }) 控制
 * 可在 options 页面或 popup 页面设置 debug=true/false
 */
/**
 * content.js
 * 日志开关由 chrome.storage.local.get({ debug: false }) 控制
 * 可在 options 页面或 popup 页面设置 debug=true/false
 */
const _rawLog = window.console.log;
function log(...args) {
  if (window._DEBUG) _rawLog.apply(window.console, args);
}

// 所有逻辑都放到 storage 回调内，保证 _DEBUG 已赋值
chrome.storage.local.get({ debug: false }, function(data) {
  window._DEBUG = !!data.debug;

  // 自动根据 tabTitles 匹配当前页面 url 并修改页面标题
  // 所有日志输出都在此回调内，保证受控
  log('content.js loaded');
  if (!window.chrome || !window.chrome.storage || !window.chrome.storage.local) {
    log('无法访问 chrome.storage.local');
    return;
  }
  chrome.storage.local.get({ tabRules: [] }, function (data) {
    const tabRules = Array.isArray(data.tabRules) ? data.tabRules : [];
    const currentUrl = window.location.href;
    log('当前页面URL:', currentUrl);
    let matchedRule = null;
    for (const rule of tabRules) {
      if (!rule.newTitle || !rule.newTitle.trim()) continue;
      if (rule.type === 'url') {
        log('尝试url规则匹配:', rule.rule, '===', currentUrl, '结果:', rule.rule === currentUrl);
        if (rule.rule === currentUrl) {
          matchedRule = rule;
          break;
        }
      }
      if (rule.type === 'glob') {
        const globToReg = s => new RegExp('^' + s.replace(/\*/g, '.*') + '$');
        const globReg = globToReg(rule.rule);
        const globMatch = globReg.test(currentUrl);
        log(
          '[Glob匹配调试] 当前页面URL:', currentUrl,
          '原始规则:', rule.rule,
          '生成正则:', globReg,
          '匹配结果:', globMatch
        );
        if (globMatch) {
          matchedRule = rule;
          break;
        }
      }
      if (rule.type === 'regex') {
        try {
          const regexMatch = new RegExp(rule.rule).test(currentUrl);
          log('尝试regex规则匹配:', rule.rule, '->', regexMatch);
          if (regexMatch) {
            matchedRule = rule;
            break;
          }
        } catch (e) {
          log('正则规则异常:', rule.rule, e);
        }
      }
    }
    if (matchedRule) {
      document.title = matchedRule.newTitle;
      log('已修改标题为:', matchedRule.newTitle);
    } else {
      log('未找到匹配规则');
    }
  });
});
