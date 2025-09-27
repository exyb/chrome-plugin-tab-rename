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

  // 国际化渲染函数，优先使用自定义语言
  // popup 主体模板（只包含 .popup-container 内部结构）
  const popupContainerTemplate = `
    <div class="d-flex align-items-center justify-content-between mb-2" style="min-height:40px;">
      <h2 class="h5 mb-0">__MSG_popupTitle__</h2>
      <div class="d-flex align-items-center" style="gap:6px;">
        <select id="lang-select" class="form-select form-select-sm" style="width:70px;min-width:0;padding:2px 8px;background:transparent;border:none;">
          <option value="zh_CN">中文</option>
          <option value="en">English</option>
        </select>
        <button id="darkmode-btn" title="Dark Mode" class="btn btn-sm" style="font-size:18px;background:transparent;border:none;padding:2px 8px;">
          <span id="darkmode-icon">🌙</span>
        </button>
        <button id="settings-btn" title="__MSG_settings__" class="btn btn-sm" style="background:transparent;border:none;padding:2px 8px;">
          <span>⚙️</span>
        </button>
      </div>
    </div>
    <div class="rule-section">
      <div class="mb-2">
        <div id="rule-tabs" class="btn-group" role="group" aria-label="__MSG_ruleTypeLabel__">
          <input type="radio" class="btn-check" name="rule-type" id="rule-type-url" value="url" autocomplete="off" >
          <label class="btn btn-outline-primary btn-sm" for="rule-type-url">__MSG_ruleTypeUrl__</label>
          <input type="radio" class="btn-check" name="rule-type" id="rule-type-glob" value="glob" autocomplete="off">
          <label class="btn btn-outline-primary btn-sm" for="rule-type-glob">__MSG_ruleTypeGlob__</label>
          <input type="radio" class="btn-check" name="rule-type" id="rule-type-regex" value="regex" autocomplete="off">
          <label class="btn btn-outline-primary btn-sm" for="rule-type-regex">__MSG_ruleTypeRegex__</label>
        </div>
      </div>
      <div class="mb-3">
        <label for="rule-content-input" class="form-label">__MSG_ruleContentLabel__</label>
        <textarea id="rule-content-input" class="form-control form-control-sm" rows="2" style="resize:vertical;width:100%;" placeholder="__MSG_ruleContentPlaceholder__"></textarea>
      </div>
    </div>
    <div class="mb-3">
      <label for="tab-title-input" class="form-label">__MSG_tabTitleLabel__</label>
      <textarea id="tab-title-input" class="form-control form-control-sm" rows="2" style="resize:vertical;width:100%;" placeholder="__MSG_tabTitlePlaceholder__"></textarea>
    </div>
    <button id="rename-btn" class="btn btn-primary btn-sm w-100 mb-2">__MSG_save__</button>
    <div id="status" class="text-center small"></div>
  `;

  function renderI18n(lang) {
    // 读取 messages.json
    let messages = {};
    function i18nHtml(html, messages) {
      return html.replace(/__MSG_(\w+)__/g, function (m, key) {
        return messages[key] ? messages[key].message : m;
      });
    }
    // 加载对应语言的 messages.json
    fetch(chrome.runtime.getURL('_locales/' + lang + '/messages.json'))
      .then(res => res.json())
      .then(json => {
        messages = json;
        // 重新渲染 .popup-container
        const container = document.querySelector('.popup-container');
        if (container) {
          container.innerHTML = i18nHtml(popupContainerTemplate, messages);
        }
        // 替换 title
        if (messages['popupTitle'] && document.title) {
          document.title = messages['popupTitle'].message;
        }
        // 重新绑定事件（darkmode、lang-select、settings、radio等）
        bindPopupEvents(lang);
      });
  }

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
    if (ruleRadioInputs && ruleRadioInputs.length) {
      ruleRadioInputs.forEach(radio => {
        radio.addEventListener('change', function () {
          if (this.checked) {
            currentRuleType = this.value;
            if (!ruleContentInput.value) {
              ruleContentInput.value = window._currentTabUrl || '';
            }
            if (currentRuleType === 'url' && (!input.value || input.value === '')) {
              input.value = window._currentTabUrl || '';
            }
          }
        });
      });
    }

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
              } catch (e) {}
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

  // 初始化语言选择
  const langSelect = document.getElementById('lang-select');
  chrome.storage.local.get({ lang: '' }, function (data) {
    let lang = data.lang || chrome.i18n.getUILanguage();
    if (lang !== 'zh_CN' && lang !== 'en') lang = 'zh_CN';
    langSelect.value = lang;
    renderI18n(lang);
  });

  // 监听语言切换
  langSelect.addEventListener('change', function () {
    const lang = langSelect.value;
    chrome.storage.local.set({ lang }, function () {
      renderI18n(lang);
    });
  });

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

      // 只根据 tabRules 匹配并填充
      chrome.storage.local.get({ tabRules: [] }, function (data) {
        const tabRules = Array.isArray(data.tabRules) ? data.tabRules : [];
        let matchedRule = null;
        // 匹配规则，优先顺序：url > glob > regex
        /* console.log('[popup调试] 当前tab.url:', tab.url); */
        /* console.log('[popup调试] 当前tabRules:', tabRules); */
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
              const isMatch = new RegExp(pattern).test(tab.url);
              /* console.log('[popup调试] 尝试glob:', rule.rule, '->', isMatch); */
              if (isMatch) {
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
                const isMatch = new RegExp(rule.rule).test(tab.url);
                /* console.log('[popup调试] 尝试regex:', rule.rule, '->', isMatch); */
                if (isMatch) {
                  matchedRule = rule;
                  break;
                }
              } catch (e) {}
            }
          }
        }
        /* console.log('[popup调试] 最终matchedRule:', matchedRule); */
        // 填充 popup，并记录当前编辑的规则id
        if (matchedRule) {
          /* console.log('[popup调试] matchedRule.type:', matchedRule.type); */
          window._editingRuleId = matchedRule.id;
          if (input) input.value = matchedRule.newTitle;
          if (ruleRadioInputs && ruleRadioInputs.length) {
            // 先全部 radio 取消 checked，label 移除 active
            ruleRadioInputs.forEach(radio => {
              radio.checked = false;
              const label = document.querySelector(`label[for="rule-type-${radio.value}"]`);
              if (label) label.classList.remove('active');
            });
            // 只为命中类型设置 checked 和 label active
            const matchedRadio = Array.from(ruleRadioInputs).find(r => r.value === matchedRule.type);
            if (matchedRadio) {
              /* console.log('[popup调试] matchedRadio:', matchedRadio, '设置 checked = true 前:', matchedRadio.checked); */
              matchedRadio.checked = true;
              /* console.log('[popup调试] matchedRadio:', matchedRadio, '设置 checked = true 后:', matchedRadio.checked); */
              // 强制触发change事件，确保Bootstrap btn-check机制刷新
              matchedRadio.dispatchEvent(new Event('change', { bubbles: true }));
              const label = document.querySelector(`label[for="rule-type-${matchedRadio.value}"]`);
              if (label) label.classList.add('active');
            }
            // 调试：输出所有radio状态
            ruleRadioInputs.forEach(radio => {
              /* console.log('[popup调试] radio', radio.value, 'checked:', radio.checked, 'id:', radio.id); */
            });
            currentRuleType = matchedRule.type;
          }
          if (ruleContentInput) ruleContentInput.value = matchedRule.rule || tab.url;
        } else {
          window._editingRuleId = null;
          if (input) input.value = tab.title;
          if (input) input.value = tab.title;
          if (ruleRadioInputs && ruleRadioInputs.length) {
            // 先全部 radio 取消 checked，label 移除 active
            ruleRadioInputs.forEach(radio => {
              radio.checked = false;
              const label = document.querySelector(`label[for="rule-type-${radio.value}"]`);
              if (label) label.classList.remove('active');
            });
            // 只为 url 类型设置 checked 和 label active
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
