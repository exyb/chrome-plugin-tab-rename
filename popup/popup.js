console.log('popup.js loaded');
/* popup.js */
// 统一声明 ruleTabBtns，避免未定义报错
const ruleTabBtns = document.querySelectorAll('.rule-tab-btn');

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
  const settingsBtn = document.getElementById('settings-btn');
  const expandRuleBtn = document.getElementById('expand-rule-btn');
  const ruleTabs = document.getElementById('rule-tabs');
  const ruleRadioInputs = ruleTabs ? ruleTabs.querySelectorAll('input[type=radio][name=rule-type]') : [];
  const ruleContentInput = document.getElementById('rule-content-input');

  // 设置按钮跳转到 options 页面
  if (settingsBtn) {
    settingsBtn.addEventListener('click', () => {
      if (chrome.runtime.openOptionsPage) {
        chrome.runtime.openOptionsPage();
      } else {
        window.open(chrome.runtime.getURL('options/options.html'));
      }
    });
  }

  // 展开/收起规则子标签
  if (expandRuleBtn && ruleTabs) {
    expandRuleBtn.addEventListener('click', () => {
      const isShow = ruleTabs.style.display === 'none';
      ruleTabs.style.display = isShow ? 'flex' : 'none';
      if (isShow) {
        // 展开时默认激活"URL等于"标签和内容
        if (ruleTabBtns && ruleTabBtns.length) {
          ruleTabBtns.forEach(b => b.classList.remove('active'));
          const btn = Array.from(ruleTabBtns).find(b => b.getAttribute('data-type') === 'url');
          if (btn) btn.classList.add('active');
          currentRuleType = 'url';
        }
        if (ruleContentInput) ruleContentInput.value = window._currentTabUrl || '';
      }
    });
  }

  // 规则类型切换（radio box）
  let currentRuleType = 'url';
  if (ruleRadioInputs && ruleRadioInputs.length) {
    ruleRadioInputs.forEach(radio => {
      radio.addEventListener('change', function () {
        if (this.checked) {
          currentRuleType = this.value;
          // 切换时，如果内容为空则填充当前网址
          if (!ruleContentInput.value) {
            ruleContentInput.value = window._currentTabUrl || '';
          }
          // 如果切换到 url 类型且标签名输入框为空，也填充当前网址
          if (currentRuleType === 'url' && (!input.value || input.value === '')) {
            input.value = window._currentTabUrl || '';
          }
        }
      });
    });
  }

  getCurrentTab(function (tab) {
    window._currentTabUrl = tab.url;

    // 读取 tabRules 和 tabTitles，自动匹配并填充
    chrome.storage.local.get({ tabRules: [], tabTitles: [] }, function (data) {
      const tabRules = data.tabRules || [];
      let tabTitles = data.tabTitles || [];
      // 兼容旧结构：如果 tabTitles 不是数组，则转换为新结构
      if (!Array.isArray(tabTitles)) {
        tabTitles = Object.entries(tabTitles).map(([url, newTitle]) => ({
          url,
          newTitle,
          ruleId: null
        }));
        // 自动升级存储结构
        chrome.storage.local.set({ tabTitles });
      }
      let matchedRule = null;
      let matchedTitle = null;

      // 匹配规则，优先顺序：url > glob > regex
      for (const rule of tabRules) {
        if (rule.type === 'url' && rule.rule === tab.url) {
          matchedRule = rule;
          break;
        }
      }
      if (!matchedRule) {
        for (const rule of tabRules) {
          if (rule.type === 'glob') {
            // 简单通配符匹配
            const pattern = '^' + rule.rule.replace(/\*/g, '.*') + '$';
            if (new RegExp(pattern).test(tab.url)) {
              matchedRule = rule;
              break;
            }
          }
        }
      }
      if (!matchedRule) {
        for (const rule of tabRules) {
          if (rule.type === 'regex') {
            try {
              if (new RegExp(rule.rule).test(tab.url)) {
                matchedRule = rule;
                break;
              }
            } catch (e) {}
          }
        }
      }

      // 查找 tabTitles 记录
      for (const t of tabTitles) {
        if (t.url === tab.url) {
          matchedTitle = t;
          break;
        }
      }

      // 填充 popup
      if (matchedTitle) {
        // 优先展示 tabTitles 的 newTitle
        if (input) input.value = matchedTitle.newTitle;
        // 规则区默认激活"URL等于"，内容为当前网址
        if (ruleRadioInputs && ruleRadioInputs.length) {
          ruleRadioInputs.forEach(radio => radio.checked = radio.value === 'url');
          currentRuleType = 'url';
        }
        if (ruleContentInput) ruleContentInput.value = tab.url;
      } else if (matchedRule) {
        // 没有实例记录但有规则，展示规则的 newTitle
        if (input) input.value = matchedRule.newTitle;
        if (ruleRadioInputs && ruleRadioInputs.length) {
          ruleRadioInputs.forEach(radio => radio.checked = radio.value === matchedRule.type);
          currentRuleType = matchedRule.type;
        }
        // 统配/正则规则内容为空时默认填充当前网址
        if (ruleContentInput) ruleContentInput.value = matchedRule.rule || tab.url;
      } else {
        // 没有命中，临时构造默认规则
        if (input) input.value = tab.url;
        if (ruleRadioInputs && ruleRadioInputs.length) {
          ruleRadioInputs.forEach(radio => radio.checked = radio.value === 'url');
          currentRuleType = 'url';
        }
        if (ruleContentInput) ruleContentInput.value = tab.url;
      }
    });
  });

  btn.addEventListener('click', function () {
    const newTitle = input.value.trim();
    const ruleContent = ruleContentInput.value.trim();
    if (!newTitle) {
      status.textContent = '请输入新标签名称';
      status.style.color = 'red';
      return;
    }
    if (!ruleContent) {
      status.textContent = '请输入规则内容';
      status.style.color = 'red';
      return;
    }

    getCurrentTab(function (tab) {
      chrome.storage.local.get({ tabRules: [], tabTitles: [] }, function (data) {
        let tabRules = data.tabRules || [];
        let tabTitles = data.tabTitles || [];
        let ruleId = null;

        // 查找是否已有相同规则
        let existingRule = tabRules.find(r => r.type === currentRuleType && r.rule === ruleContent);
        if (existingRule) {
          // 更新规则名称
          existingRule.newTitle = newTitle;
          ruleId = existingRule.id;
        } else {
          // 新增规则
          ruleId = 'rule_' + Date.now();
          tabRules.push({
            id: ruleId,
            type: currentRuleType,
            rule: ruleContent,
            newTitle: newTitle
          });
        }

        // 更新/新增 tabTitles 实例记录
        let existingTitle = tabTitles.find(t => t.url === tab.url);
        if (existingTitle) {
          existingTitle.newTitle = newTitle;
          existingTitle.ruleId = ruleId;
        } else {
          tabTitles.push({
            url: tab.url,
            newTitle: newTitle,
            ruleId: ruleId
          });
        }

        // 持久化
        console.log('即将保存到 storage:', { tabRules, tabTitles });
        chrome.storage.local.set({ tabRules, tabTitles }, function () {
          console.log('storage 保存完成');
          // 设置标签页标题
          setTabTitle(tab.id, newTitle, function (resp) {
            console.log('setTabTitle 响应:', resp);
            status.textContent = '保存成功，标签名已更新';
            status.style.color = 'green';
            setTimeout(() => {
              status.textContent = '';
            }, 1500);
          });
        });
      });
    });
  });
});
