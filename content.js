// content.js
// 自动根据 tabTitles 匹配当前页面 url 并修改页面标题

(function () {
  console.log('content.js loaded');
  if (!window.chrome || !window.chrome.storage || !window.chrome.storage.local) {
    console.log('无法访问 chrome.storage.local');
    return;
  }
  chrome.storage.local.get({ tabRules: [] }, function (data) {
    const tabRules = Array.isArray(data.tabRules) ? data.tabRules : [];
    const currentUrl = window.location.href;
    console.log('当前页面URL:', currentUrl);
    let matchedRule = null;
    for (const rule of tabRules) {
      if (!rule.newTitle || !rule.newTitle.trim()) continue;
      if (rule.type === 'url') {
        console.log('尝试url规则匹配:', rule.rule, '===', currentUrl, '结果:', rule.rule === currentUrl);
        if (rule.rule === currentUrl) {
          matchedRule = rule;
          break;
        }
      }
      if (rule.type === 'glob') {
        const globToReg = s => new RegExp('^' + s.replace(/\*/g, '.*') + '$');
        const globReg = globToReg(rule.rule);
        const globMatch = globReg.test(currentUrl);
        console.log(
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
          console.log('尝试regex规则匹配:', rule.rule, '->', regexMatch);
          if (regexMatch) {
            matchedRule = rule;
            break;
          }
        } catch (e) {
          console.log('正则规则异常:', rule.rule, e);
        }
      }
    }
    if (matchedRule) {
      document.title = matchedRule.newTitle;
      console.log('已修改标题为:', matchedRule.newTitle);
    } else {
      console.log('未找到匹配规则');
    }
  });
})();
