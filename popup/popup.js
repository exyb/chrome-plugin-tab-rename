/**
 * popup/popup.js
 * 日志开关由 chrome.storage.local.get({ debug: false }) 控制
 * 可在 options 页面或 popup 页面设置 debug=true/false
 */
const _rawLog = window.console.log;
function log(...args) {
  if (window._DEBUG) _rawLog.apply(window.console, args);
}
chrome.storage.local.get({ debug: false }, function(data) {
  window._DEBUG = !!data.debug;
  // 你可以在此回调内安全使用 log(...) 输出调试信息
  // 例如：log('popup.js loaded');
});
/* console.log('popup.js loaded'); */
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

/* 已废弃 tabTitles，仅保留 tabRules */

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
  // 国际化渲染函数，支持即时切换语言
  function renderI18n(lang) {
    fetch(chrome.runtime.getURL('_locales/' + lang + '/messages.json'))
      .then(res => res.json())
      .then(messages => {
        // 递归替换所有 __MSG_xxx__ 占位符
        function applyI18n(node) {
          const MSG_REGEX = /__MSG_([a-zA-Z0-9_]+)__/g;
          if (node.nodeType === Node.TEXT_NODE) {
            node.nodeValue = node.nodeValue.replace(MSG_REGEX, (m, key) => messages[key] ? messages[key].message : m);
          } else if (node.nodeType === Node.ELEMENT_NODE) {
            for (const attr of node.attributes || []) {
              attr.value = attr.value.replace(MSG_REGEX, (m, key) => messages[key] ? messages[key].message : m);
            }
            for (const child of node.childNodes) {
              applyI18n(child);
            }
          }
        }
        applyI18n(document.body);
        // 替换页面 <title>
        if (messages['popupTitle'] && document.title) {
          document.title = messages['popupTitle'].message;
        }
        // 刷新所有动态国际化内容
        function refreshDynamicI18n(msgs) {
          // 递归替换 .popup-container 内所有 __MSG_xxx__ 占位符（文本节点和属性）
          function replaceNode(node) {
            const MSG_REGEX = /__MSG_([a-zA-Z0-9_]+)__/g;
            if (node.nodeType === Node.TEXT_NODE) {
              node.nodeValue = node.nodeValue.replace(MSG_REGEX, (m, key) => msgs[key] ? msgs[key].message : m);
            } else if (node.nodeType === Node.ELEMENT_NODE) {
              for (const attr of node.attributes || []) {
                attr.value = attr.value.replace(MSG_REGEX, (m, key) => msgs[key] ? msgs[key].message : m);
              }
              node.childNodes.forEach(replaceNode);
            }
          }
          const popupContainer = document.querySelector('.popup-container');
          if (popupContainer) replaceNode(popupContainer);

          // 主标题
          const h3 = popupContainer ? popupContainer.querySelector('h3') : null;
          if (h3 && msgs['popupTitle']) h3.textContent = msgs['popupTitle'].message;

          // 设置按钮
          const settingsBtn = document.getElementById('settings-btn');
          if (settingsBtn && msgs['settings']) settingsBtn.title = msgs['settings'].message;

          // darkmode按钮
          const darkmodeBtn = document.getElementById('darkmode-btn');
          if (darkmodeBtn && msgs['darkMode']) darkmodeBtn.title = msgs['darkMode'].message;

          // 输入区 label
          const ruleContentLabel = document.querySelector('label[for="rule-content-input"]');
          if (ruleContentLabel && msgs['ruleContentLabel']) ruleContentLabel.textContent = msgs['ruleContentLabel'].message;
          const tabTitleLabel = document.querySelector('label[for="tab-title-input"]');
          if (tabTitleLabel && msgs['tabTitleLabel']) tabTitleLabel.textContent = msgs['tabTitleLabel'].message;

          // 输入框 placeholder
          const ruleContentInput = document.getElementById('rule-content-input');
          if (ruleContentInput && msgs['ruleContentPlaceholder']) {
            ruleContentInput.placeholder = msgs['ruleContentPlaceholder'].message;
          }
          const tabTitleInput = document.getElementById('tab-title-input');
          if (tabTitleInput && msgs['tabTitlePlaceholder']) {
            tabTitleInput.placeholder = msgs['tabTitlePlaceholder'].message;
          }

          // 按钮文本
          const renameBtn = document.getElementById('rename-btn');
          if (renameBtn && msgs['save']) {
            renameBtn.textContent = msgs['save'].message;
          }

          // 规则类型 label
          const labelUrl = document.querySelector('label[for="rule-type-url"]');
          if (labelUrl && msgs['ruleTypeUrl']) labelUrl.textContent = msgs['ruleTypeUrl'].message;
          const labelGlob = document.querySelector('label[for="rule-type-glob"]');
          if (labelGlob && msgs['ruleTypeGlob']) labelGlob.textContent = msgs['ruleTypeGlob'].message;
          const labelRegex = document.querySelector('label[for="rule-type-regex"]');
          if (labelRegex && msgs['ruleTypeRegex']) labelRegex.textContent = msgs['ruleTypeRegex'].message;

          // 状态提示（如有国际化 key，可补充）
          const status = document.getElementById('status');
          if (status && status.textContent && msgs[status.textContent]) {
            status.textContent = msgs[status.textContent].message;
          }
        }
        refreshDynamicI18n(messages);
      });
  }
  // 页面加载时替换
  let langSelect = document.getElementById('lang-select');
  chrome.storage.local.get({ lang: '' }, function (data) {
    let lang = data.lang || chrome.i18n.getUILanguage();
    if (lang !== 'zh_CN' && lang !== 'en') lang = 'zh_CN';
    if (langSelect) langSelect.value = lang;
    renderI18n(lang);
    // 监听语言切换
    if (langSelect) {
      langSelect.addEventListener('change', function () {
        const newLang = langSelect.value;
        chrome.storage.local.set({ lang: newLang }, function () {
          renderI18n(newLang);
        });
      });
    }
  });

  // darkmode 切换逻辑
  const darkmodeBtn = document.getElementById('darkmode-btn');
  const darkmodeIcon = document.getElementById('darkmode-icon');
  function applyDarkmode(isDark) {
    if (isDark) {
      document.body.classList.add('darkmode');
      if (darkmodeIcon) darkmodeIcon.textContent = '☀️';
    } else {
      document.body.classList.remove('darkmode');
      if (darkmodeIcon) darkmodeIcon.textContent = '🌙';
    }
  }
  chrome.storage.local.get({ darkmode: false }, function(data) {
    applyDarkmode(data.darkmode);
  });
  if (darkmodeBtn) {
    darkmodeBtn.addEventListener('click', function () {
      const isDark = !document.body.classList.contains('darkmode');
      chrome.storage.local.set({ darkmode: isDark }, function () {
        applyDarkmode(isDark);
      });
    });
  }

  // 已移除 popupContainerTemplate 及 renderI18n 动态渲染相关代码，结构和国际化由 popup.html 控制

  // 事件绑定函数
  function bindPopupEvents(lang) {
    // darkmode
    const darkmodeBtn = document.getElementById('darkmode-btn');
    const darkmodeIcon = document.getElementById('darkmode-icon');
    function applyDarkmode(isDark) {
      if (isDark) {
        document.body.classList.add('darkmode');
        if (darkmodeIcon) darkmodeIcon.textContent = '☀️';
      } else {
        document.body.classList.remove('darkmode');
        if (darkmodeIcon) darkmodeIcon.textContent = '🌙';
      }
    }
    chrome.storage.local.get({ darkmode: false }, function(data) {
      applyDarkmode(data.darkmode);
    });
    if (darkmodeBtn) {
      darkmodeBtn.addEventListener('click', function () {
        const isDark = !document.body.classList.contains('darkmode');
        chrome.storage.local.set({ darkmode: isDark }, function () {
          applyDarkmode(isDark);
        });
      });
    }

    // 语言切换
    const langSelect = document.getElementById('lang-select');
    if (langSelect) {
      langSelect.value = lang;
      langSelect.addEventListener('change', function () {
        const newLang = langSelect.value;
        chrome.storage.local.set({ lang: newLang }, function () {
          renderI18n(newLang);
        });
      });
    }

    // 设置按钮
    const settingsBtn = document.getElementById('settings-btn');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => {
        if (chrome.runtime.openOptionsPage) {
          chrome.runtime.openOptionsPage();
        } else {
          window.open(chrome.runtime.getURL('options/options.html'));
        }
      });
    }

    // 规则类型切换（radio box）
    const ruleTabs = document.getElementById('rule-tabs');
    const ruleRadioInputs = ruleTabs ? ruleTabs.querySelectorAll('input[type=radio][name=rule-type]') : [];
    const ruleContentInput = document.getElementById('rule-content-input');
    const input = document.getElementById('tab-title-input');
    const btn = document.getElementById('rename-btn');
    const status = document.getElementById('status');
    let currentRuleType = 'url';
/* 已移除旧的 radiobox change 事件绑定逻辑，统一由下方代码处理 label active 切换 */

    // 获取当前 tab 并填充
    getCurrentTab(function (tab) {
      window._currentTabUrl = tab.url;
      chrome.storage.local.get({ tabRules: [] }, function (data) {
        const tabRules = Array.isArray(data.tabRules) ? data.tabRules : [];
        let matchedRule = null;
        for (const rule of tabRules) {
          if (rule.type === 'url' && rule.rule === tab.url) {
            matchedRule = rule;
            break;
          }
        }
        if (!matchedRule) {
          for (const rule of tabRules) {
            if (rule.type === 'glob') {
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
              } catch (e) {
                const status = document.getElementById('status');
                if (status) {
                  status.textContent = '正则表达式有误: ' + e.message;
                  status.style.color = 'red';
                }
              }
            }
          }
        }
        if (matchedRule) {
          window._editingRuleId = matchedRule.id;
          if (input) input.value = matchedRule.newTitle;
          if (ruleRadioInputs && ruleRadioInputs.length) {
            ruleRadioInputs.forEach(radio => {
              radio.checked = false;
              const label = document.querySelector(`label[for="rule-type-${radio.value}"]`);
              if (label) label.classList.remove('active');
            });
            const matchedRadio = Array.from(ruleRadioInputs).find(r => r.value === matchedRule.type);
if (matchedRadio) {
  matchedRadio.checked = true;
  // 只设置 checked 和 active，不触发 change 事件，避免多重 active
  const label = document.querySelector(`label[for="rule-type-${matchedRadio.value}"]`);
  if (label) label.classList.add('active');
}
            currentRuleType = matchedRule.type;
          }
          if (ruleContentInput) ruleContentInput.value = matchedRule.rule || tab.url;
        } else {
          window._editingRuleId = null;
          if (input) input.value = tab.title;
          if (ruleRadioInputs && ruleRadioInputs.length) {
            ruleRadioInputs.forEach(radio => {
              radio.checked = false;
              const label = document.querySelector(`label[for="rule-type-${radio.value}"]`);
              if (label) label.classList.remove('active');
            });
            const urlRadio = Array.from(ruleRadioInputs).find(r => r.value === 'url');
            if (urlRadio) {
              urlRadio.checked = true;
              const label = document.querySelector(`label[for="rule-type-url"]`);
              if (label) label.classList.add('active');
            }
            currentRuleType = 'url';
          }
          if (ruleContentInput) ruleContentInput.value = tab.url;
        }
      });
    });

    // 保存按钮逻辑
    if (btn) {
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
          const currentUrl = tab.url;
          let canMatch = false;
          if (currentRuleType === 'url' && ruleContent === currentUrl) {
            canMatch = true;
          } else if (currentRuleType === 'glob') {
            const globToReg = s => new RegExp('^' + s.replace(/\*/g, '.*') + '$');
            if (globToReg(ruleContent).test(currentUrl)) canMatch = true;
          } else if (currentRuleType === 'regex') {
            try {
              if (new RegExp(ruleContent).test(currentUrl)) {
                canMatch = true;
              }
            } catch (e) {
              status.textContent = '正则表达式有误: ' + e.message;
              status.style.color = 'red';
              return;
            }
          }
          if (!canMatch) {
            status.textContent = '规则无法命中当前页面，请检查规则内容';
            status.style.color = 'red';
            return;
          }

          chrome.storage.local.get({ tabRules: [] }, function (data) {
            let tabRules = Array.isArray(data.tabRules) ? data.tabRules : [];
            let editingRuleId = window._editingRuleId;
            if (editingRuleId) {
              tabRules = tabRules.map(r =>
                r.id === editingRuleId
                  ? { ...r, type: currentRuleType, rule: ruleContent, newTitle }
                  : r
              );
            } else {
              let foundId = null;
              for (const rule of tabRules) {
                if (rule.type === currentRuleType && rule.rule === ruleContent) {
                  foundId = rule.id;
                  break;
                }
              }
              if (foundId) {
                tabRules = tabRules.map(r =>
                  r.id === foundId
                    ? { ...r, type: currentRuleType, rule: ruleContent, newTitle }
                    : r
                );
              } else {
                foundId = 'rule_' + Date.now();
                tabRules.push({
                  id: foundId,
                  type: currentRuleType,
                  rule: ruleContent,
                  newTitle: newTitle
                });
              }
            }
            chrome.storage.local.set({ tabRules }, function () {
              setTabTitle(tab.id, newTitle, function (resp) {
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
    }
  }

  // 初始化语言选择（已合并到上方，避免重复声明 langSelect）

  const input = document.getElementById('tab-title-input');
  const btn = document.getElementById('rename-btn');
  const status = document.getElementById('status');
  const settingsBtn = document.getElementById('settings-btn');
  const expandRuleBtn = document.getElementById('expand-rule-btn');
  const ruleTabs = document.getElementById('rule-tabs');
  const ruleRadioInputs = ruleTabs ? ruleTabs.querySelectorAll('input[type=radio][name=rule-type]') : [];
  const ruleContentInput = document.getElementById('rule-content-input');
  /* console.log('[popup调试] ruleTabs:', ruleTabs); */
  /* console.log('[popup调试] ruleRadioInputs:', ruleRadioInputs, 'length:', ruleRadioInputs.length); */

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
  // 缓存当前tab下每种类型的匹配规则内容
  window._tabRuleContentMap = window._tabRuleContentMap || {};
  ruleRadioInputs.forEach(radio => {
    radio.addEventListener('change', function () {
      if (this.checked) {
        currentRuleType = this.value;
        // 1. radiobox切换时，所有label去掉active，仅当前加active
        ruleRadioInputs.forEach(radioItem => {
          const label = document.querySelector(`label[for="rule-type-${radioItem.value}"]`);
          if (label) label.classList.remove('active');
        });
        const currentLabel = document.querySelector(`label[for="rule-type-${currentRuleType}"]`);
        if (currentLabel) currentLabel.classList.add('active');
        // 2. 切换时，优先显示该类型命中当前页面的规则内容，否则显示当前网址
        if (ruleContentInput) {
          chrome.storage.local.get({ tabRules: [] }, function(data) {
            const tabRules = Array.isArray(data.tabRules) ? data.tabRules : [];
            const currentUrl = window._currentTabUrl || '';
            let matchedRule = null;
            for (const rule of tabRules) {
              if (rule.type === currentRuleType) {
                if (currentRuleType === 'url' && rule.rule === currentUrl) {
                  matchedRule = rule;
                  break;
                }
                if (currentRuleType === 'glob') {
                  const globToReg = s => new RegExp('^' + s.replace(/\*/g, '.*') + '$');
                  if (globToReg(rule.rule).test(currentUrl)) {
                    matchedRule = rule;
                    break;
                  }
                }
                if (currentRuleType === 'regex') {
                  try {
                    if (new RegExp(rule.rule).test(currentUrl)) {
                      matchedRule = rule;
                      break;
                    }
                  } catch (e) {}
                }
              }
            }
            if (matchedRule) {
              ruleContentInput.value = matchedRule.rule;
            } else {
              ruleContentInput.value = currentUrl;
            }
          });
        }
        // 3. 如果切换到 url 类型且标签名输入框为空，也填充当前网址
        if (currentRuleType === 'url' && input && (!input.value || input.value === '')) {
          input.value = window._currentTabUrl || '';
        }
      }
    });
  });
}

  getCurrentTab(function (tab) {
    window._currentTabUrl = tab.url;

      // 只根据 tabRules 匹配并填充
      chrome.storage.local.get({ tabRules: [] }, function (data) {
        const tabRules = Array.isArray(data.tabRules) ? data.tabRules : [];
        let matchedRule = null;
        // 匹配规则，优先顺序：url > glob > regex
        let ruleContentMap = { url: '', glob: '', regex: '' };
        for (const rule of tabRules) {
          if (rule.type === 'url' && rule.rule === tab.url) {
            matchedRule = rule;
            ruleContentMap['url'] = rule.rule;
            break;
          }
        }
        if (!matchedRule) {
          for (const rule of tabRules) {
            if (rule.type === 'glob') {
              const pattern = '^' + rule.rule.replace(/\*/g, '.*') + '$';
              const isMatch = new RegExp(pattern).test(tab.url);
              if (isMatch) {
                matchedRule = rule;
                ruleContentMap['glob'] = rule.rule;
                break;
              }
            }
          }
        }
        if (!matchedRule) {
          for (const rule of tabRules) {
            if (rule.type === 'regex') {
              try {
                const isMatch = new RegExp(rule.rule).test(tab.url);
                if (isMatch) {
                  matchedRule = rule;
                  ruleContentMap['regex'] = rule.rule;
                  break;
                }
              } catch (e) {}
            }
          }
        }
        // 额外缓存所有类型的规则内容
        for (const rule of tabRules) {
          if (rule.type === 'url') ruleContentMap['url'] = rule.rule;
          if (rule.type === 'glob') ruleContentMap['glob'] = rule.rule;
          if (rule.type === 'regex') ruleContentMap['regex'] = rule.rule;
        }
        window._tabRuleContentMap = ruleContentMap;
        // 填充 popup，并记录当前编辑的规则id
        if (matchedRule) {
          window._editingRuleId = matchedRule.id;
          if (input) input.value = matchedRule.newTitle;
          if (ruleRadioInputs && ruleRadioInputs.length) {
            ruleRadioInputs.forEach(radio => {
              radio.checked = false;
              const label = document.querySelector(`label[for="rule-type-${radio.value}"]`);
              if (label) label.classList.remove('active');
            });
            const matchedRadio = Array.from(ruleRadioInputs).find(r => r.value === matchedRule.type);
            if (matchedRadio) {
              matchedRadio.checked = true;
              // 强制触发change事件，确保Bootstrap btn-check机制刷新
              matchedRadio.dispatchEvent(new Event('change', { bubbles: true }));
              const label = document.querySelector(`label[for="rule-type-${matchedRadio.value}"]`);
              if (label) label.classList.add('active');
            }
            currentRuleType = matchedRule.type;
          }
          if (ruleContentInput) ruleContentInput.value = matchedRule.rule || tab.url;
        } else {
          window._editingRuleId = null;
          if (input) input.value = tab.title;
          if (ruleRadioInputs && ruleRadioInputs.length) {
            ruleRadioInputs.forEach(radio => {
              radio.checked = false;
              const label = document.querySelector(`label[for="rule-type-${radio.value}"]`);
              if (label) label.classList.remove('active');
            });
            const urlRadio = Array.from(ruleRadioInputs).find(r => r.value === 'url');
            if (urlRadio) {
              urlRadio.checked = true;
              const label = document.querySelector(`label[for="rule-type-url"]`);
              if (label) label.classList.add('active');
            }
            currentRuleType = 'url';
          }
          if (ruleContentInput) ruleContentInput.value = tab.url;
          // 没有匹配规则时，清空缓存
          window._tabRuleContentMap = { url: '', glob: '', regex: '' };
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
      const currentUrl = tab.url;
      // 校验规则能否命中当前页面
      let canMatch = false;
      if (currentRuleType === 'url' && ruleContent === currentUrl) {
        canMatch = true;
      } else if (currentRuleType === 'glob') {
        const globToReg = s => new RegExp('^' + s.replace(/\*/g, '.*') + '$');
        if (globToReg(ruleContent).test(currentUrl)) canMatch = true;
      } else if (currentRuleType === 'regex') {
        try {
          if (new RegExp(ruleContent).test(currentUrl)) canMatch = true;
        } catch (e) {}
      }
      if (!canMatch) {
        status.textContent = '规则无法命中当前页面，请检查规则内容';
        status.style.color = 'red';
        return;
      }

      chrome.storage.local.get({ tabRules: [] }, function (data) {
        let tabRules = Array.isArray(data.tabRules) ? data.tabRules : [];
        // 优先判断是否处于编辑模式（弹窗已加载某条规则）
        let editingRuleId = window._editingRuleId;
        if (editingRuleId) {
          tabRules = tabRules.map(r =>
            r.id === editingRuleId
              ? { ...r, type: currentRuleType, rule: ruleContent, newTitle }
              : r
          );
        } else {
          // 没有编辑模式时，按类型+内容查找是否有命中规则
          let foundId = null;
          for (const rule of tabRules) {
            if (rule.type === currentRuleType && rule.rule === ruleContent) {
              foundId = rule.id;
              break;
            }
          }
          if (foundId) {
            tabRules = tabRules.map(r =>
              r.id === foundId
                ? { ...r, type: currentRuleType, rule: ruleContent, newTitle }
                : r
            );
          } else {
            // 新增规则
            foundId = 'rule_' + Date.now();
            tabRules.push({
              id: foundId,
              type: currentRuleType,
              rule: ruleContent,
              newTitle: newTitle
            });
          }
        }
        // 持久化
        /* console.log('即将保存到 storage:', { tabRules }); */
        chrome.storage.local.set({ tabRules }, function () {
          /* console.log('storage 保存完成'); */
          // 设置标签页标题
          setTabTitle(tab.id, newTitle, function (resp) {
            /* console.log('setTabTitle 响应:', resp); */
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
