// options.js
// 侧边导航切换与规则列表渲染

function i18nHtml(html, messages) {
  // 替换所有 __MSG_xxx__ 占位符为 messages[key].message
  return html.replace(/__MSG_(\w+)__/g, function (m, key) {
    const msg = messages && messages[key] ? messages[key].message : undefined;
    if (!msg) {
      console.warn('[i18n] 未找到 key:', key, '，占位符:', m);
    }
    return msg || m;
  });
}

function applyI18n() {
  // 递归替换所有节点的 __MSG_xxx__ 占位符
  function replaceNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      // 全局替换所有 __MSG_xxx__ 占位符
      node.textContent = node.textContent.replace(/__MSG_(\w+)__/g, function (m, key) {
        const msg = chrome.i18n.getMessage(key);
        return msg || m;
      });
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      Array.from(node.attributes).forEach(function (attr) {
        const val = attr.value;
        const match = val.match(/__MSG_(\w+)__/);
        if (match) {
          const msg = chrome.i18n.getMessage(match[1]);
          if (msg) node.setAttribute(attr.name, msg);
        }
      });
      node.childNodes.forEach(replaceNode);
    }
  }
  replaceNode(document.body);
}

document.addEventListener('DOMContentLoaded', function () {
  // darkmode 读取与应用
  function applyDarkmode(isDark) {
    const container = document.querySelector('.options-container');
    const contentArea = document.querySelector('.content-area');
    if (isDark) {
      document.body.classList.add('darkmode');
      if (container) container.classList.add('darkmode');
      if (contentArea) contentArea.classList.add('darkmode');
    } else {
      document.body.classList.remove('darkmode');
      if (container) container.classList.remove('darkmode');
      if (contentArea) contentArea.classList.remove('darkmode');
    }
  }
  chrome.storage.local.get({ darkmode: false }, function(data) {
    applyDarkmode(data.darkmode);
  });

  // 国际化渲染函数，支持即时切换语言
  function renderI18n(lang) {
    fetch(chrome.runtime.getURL('_locales/' + lang + '/messages.json'))
      .then(res => res.json())
      .then(messages => {
        // 递归替换所有 __MSG_xxx__ 占位符
        function applyI18n(node) {
          if (node.nodeType === Node.TEXT_NODE) {
            node.textContent = node.textContent.replace(/__MSG_(\w+)__/g, (m, key) => messages[key] ? messages[key].message : m);
          } else if (node.nodeType === Node.ELEMENT_NODE) {
            Array.from(node.attributes).forEach(attr => {
              attr.value = attr.value.replace(/__MSG_(\w+)__/g, (m, key) => messages[key] ? messages[key].message : m);
            });
            node.childNodes.forEach(applyI18n);
          }
        }
        applyI18n(document.body);
        // 替换页面 <title> 和主标题国际化
        const extTitle = messages['extensionName'] ? messages['extensionName'].message : '';
        const titleTag = document.querySelector('title');
        if (titleTag && extTitle) titleTag.textContent = extTitle;
        const h1Tag = document.querySelector('h1');
        if (h1Tag && extTitle) h1Tag.textContent = extTitle;
        // 渲染规则列表（需在国际化后渲染）
        if (typeof renderRulesList === 'function') renderRulesList(messages);
      });
  }
  // 初始化语言选择
  const langSelect = document.getElementById('lang-select');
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
  // 页面结构诊断
  const container = document.querySelector('.options-container');
  if (container) {
    // console.log('options-container offsetWidth:', container.offsetWidth);
    // console.log('options-container offsetHeight:', container.offsetHeight);
    // console.log('options-container rect:', container.getBoundingClientRect());
    // console.log('window.innerWidth:', window.innerWidth);
    // console.log('window.innerHeight:', window.innerHeight);
    const computed = window.getComputedStyle(container);
    // console.log('options-container computed width:', computed.width);
    // console.log('options-container computed height:', computed.height);
    // console.log('options-container computed position:', computed.position);
    // console.log('options-container computed display:', computed.display);
    // console.log('options-container computed flex:', computed.flex);
  } else {
    console.log('options-container not found');
  }

  // 简单页面切换
  const btns = document.querySelectorAll('.sidebar-btn');
  const pages = {
    rules: document.getElementById('page-rules'),
    instances: document.getElementById('page-instances'),
    test: document.getElementById('page-test')
  };
  btns.forEach(btn => {
    btn.addEventListener('click', () => {
      btns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      Object.keys(pages).forEach(key => {
        pages[key].style.display = (btn.dataset.page === key) ? '' : 'none';
      });
      // 切换到规则页面时刷新
      if (btn.dataset.page === 'rules') renderRulesList();
    });
  });

  // 新增规则表单
  function renderAddRuleForm(messages) {
    const rulesList = document.getElementById('rules-list');
    if (!rulesList) return;
    const formDiv = document.createElement('div');
    formDiv.style.marginBottom = '18px';
    formDiv.innerHTML = i18nHtml(`
      <form id="add-rule-form" style="display:flex;gap:12px;align-items:center;margin-bottom:10px;">
        <input type="text" id="add-rule-id" placeholder="__MSG_id__" style="width:60px;" required />
        <select id="add-rule-type" style="width:70px;">
          <option value="url">url</option>
          <option value="glob">glob</option>
          <option value="regex">regex</option>
        </select>
        <input type="text" id="add-rule-content" placeholder="__MSG_ruleContent__" style="width:120px;" required />
        <input type="text" id="add-rule-title" placeholder="__MSG_newTabName__" style="width:120px;" required />
        <button type="submit" style="padding:4px 16px;background:#409eff;color:#fff;border:none;border-radius:4px;cursor:pointer;">__MSG_addRule__</button>
      </form>
    `, messages);
    rulesList.parentNode.insertBefore(formDiv, rulesList);

    formDiv.querySelector('#add-rule-form').addEventListener('submit', function(e) {
      e.preventDefault();
      const id = formDiv.querySelector('#add-rule-id').value.trim();
      const type = formDiv.querySelector('#add-rule-type').value;
      const ruleContent = formDiv.querySelector('#add-rule-content').value.trim();
      const newTitle = formDiv.querySelector('#add-rule-title').value.trim();
      if (!id || !ruleContent || !newTitle) {
        alert('ID、规则内容和新标签名不能为空');
        return;
      }
      chrome.storage.local.get({ tabRules: [] }, function(data) {
        let tabRules = Array.isArray(data.tabRules) ? data.tabRules : [];
        if (tabRules.some(r => r.id === id)) {
          alert('ID已存在，请使用唯一ID');
          return;
        }
        tabRules.push({
          id, // 直接用用户输入，无前缀
          type,
          rule: ruleContent,
          newTitle
        });
        chrome.storage.local.set({ tabRules }, function () {
          renderRulesList(messages);
        });
      });
    });
  }

  // 渲染 tabRules 列表
  function renderRulesList(messages) {
    const rulesList = document.getElementById('rules-list');
    if (!rulesList) return;
    if (!chrome || !chrome.storage || !chrome.storage.local) {
      rulesList.textContent = messages && messages['cannotAccessStorage'] ? messages['cannotAccessStorage'].message : '无法访问插件存储。';
      return;
    }
    // 渲染新增规则表单
    if (!document.getElementById('add-rule-form')) {
      renderAddRuleForm(messages);
    }
    chrome.storage.local.get({ tabRules: [] }, function(data) {
      const tabRules = Array.isArray(data.tabRules) ? data.tabRules : [];
      // 页面控制台打印 newTitle 匹配情况（根据当前页面 url 匹配规则）
      const currentUrl = window.location.href;
      let matched = false;
      for (const r of tabRules) {
        if (!r.newTitle || !r.newTitle.trim()) continue;
        if (r.type === 'url' && r.rule === currentUrl) {
          matched = true;
          break;
        }
        if (r.type === 'glob') {
          // 简单 glob 匹配（* 号支持）
          const globToReg = s => new RegExp('^' + s.replace(/\*/g, '.*') + '$');
          if (globToReg(r.rule).test(currentUrl)) {
            matched = true;
            break;
          }
        }
        if (r.type === 'regex') {
          try {
            if (new RegExp(r.rule).test(currentUrl)) {
              matched = true;
              break;
            }
          } catch (e) {}
        }
      }
      if (matched) {
        window.console.log('找到 newTitle');
      } else {
        window.console.log('没有找到 newTitle');
      }
      if (tabRules.length === 0) {
        rulesList.textContent = messages && messages['noRules'] ? messages['noRules'].message : '__MSG_noRules__';
        return;
      }
      let html = '<table style="width:100%;border-collapse:collapse;"><thead><tr>' +
        '<th style="border-bottom:1px solid #eee;padding:8px;">__MSG_id__</th>' +
        '<th style="border-bottom:1px solid #eee;padding:8px;">__MSG_type__</th>' +
        '<th style="border-bottom:1px solid #eee;padding:8px;">__MSG_ruleContent__</th>' +
        '<th style="border-bottom:1px solid #eee;padding:8px;">__MSG_newTabName__</th>' +
        '<th style="border-bottom:1px solid #eee;padding:8px;">__MSG_action__</th>' +
        '</tr></thead><tbody>';
      for (const rule of tabRules) {
        // 去掉 rule_ 前缀
        const ruleId = (rule.id || '').replace(/^rule_/, '');
        html += `<tr data-rule-id="${rule.id}">
          <td style="border-bottom:1px solid #f0f0f0;padding:8px;">${ruleId}</td>
          <td style="border-bottom:1px solid #f0f0f0;padding:8px;">${rule.type || ''}</td>
          <td style="border-bottom:1px solid #f0f0f0;padding:8px;">${rule.rule || ''}</td>
          <td style="border-bottom:1px solid #f0f0f0;padding:8px;">${rule.newTitle || ''}</td>
          <td style="border-bottom:1px solid #f0f0f0;padding:8px;">
            <button class="edit-rule-btn" style="margin-right:8px;">__MSG_edit__</button>
            <button class="delete-rule-btn" style="color:#fff;background:#ff4d4f;border:none;padding:4px 10px;border-radius:4px;cursor:pointer;">__MSG_delete__</button>
          </td>
        </tr>`;
      }
      html += '</tbody></table>';
      rulesList.innerHTML = i18nHtml(html, messages);

      // 绑定删除事件
      rulesList.querySelectorAll('.delete-rule-btn').forEach(btn => {
        btn.addEventListener('click', function () {
          const tr = btn.closest('tr');
          const ruleId = tr.getAttribute('data-rule-id');
          if (!ruleId) return;
          if (!confirm(messages && messages['confirmDelete'] ? messages['confirmDelete'].message : '确定要删除该规则吗？')) return;
          chrome.storage.local.get({ tabRules: [] }, function(data) {
            let tabRules = Array.isArray(data.tabRules) ? data.tabRules : [];
            tabRules = tabRules.filter(r => r.id !== ruleId);
            chrome.storage.local.set({ tabRules }, function () {
              renderRulesList(messages);
            });
          });
        });
      });

      // 绑定编辑事件
      rulesList.querySelectorAll('.edit-rule-btn').forEach(btn => {
        btn.addEventListener('click', function () {
          const tr = btn.closest('tr');
          const ruleId = tr.getAttribute('data-rule-id');
          if (!ruleId) return;
          // 获取当前行数据
          chrome.storage.local.get({ tabRules: [] }, function(data) {
            let tabRules = Array.isArray(data.tabRules) ? data.tabRules : [];
            const rule = tabRules.find(r => r.id === ruleId);
            if (!rule) return;
            // 替换为可编辑行
            tr.innerHTML = i18nHtml(`
              <td><input type="text" value="${(rule.id || '').replace(/^rule_/, '')}" disabled style="width:60px;background:#f5f5f5;border:1px solid #eee;border-radius:3px;padding:2px 4px;" /></td>
              <td>
                <select style="width:70px;" class="edit-type">
                  <option value="url" ${rule.type === 'url' ? 'selected' : ''}>url</option>
                  <option value="glob" ${rule.type === 'glob' ? 'selected' : ''}>glob</option>
                  <option value="regex" ${rule.type === 'regex' ? 'selected' : ''}>regex</option>
                </select>
              </td>
              <td><input type="text" class="edit-rule" value="${rule.rule || ''}" style="width:120px;" placeholder="__MSG_ruleContent__" /></td>
              <td><input type="text" class="edit-title" value="${rule.newTitle || ''}" style="width:120px;" placeholder="__MSG_newTabName__" /></td>
              <td>
                <button class="save-edit-btn" style="margin-right:8px;">__MSG_saveEdit__</button>
                <button class="cancel-edit-btn">__MSG_cancelEdit__</button>
              </td>
            `, messages);
            // 保存
            tr.querySelector('.save-edit-btn').addEventListener('click', function () {
              const newType = tr.querySelector('.edit-type').value;
              const newRule = tr.querySelector('.edit-rule').value.trim();
              const newTitle = tr.querySelector('.edit-title').value.trim();
              if (!newRule || !newTitle) {
                alert(messages && messages['ruleContentPlaceholder'] ? messages['ruleContentPlaceholder'].message : '规则内容和新标签名不能为空');
                return;
              }
              rule.type = newType;
              rule.rule = newRule;
              rule.newTitle = newTitle;
              chrome.storage.local.set({ tabRules }, function () {
                renderRulesList(messages);
              });
            });
            // 取消
            tr.querySelector('.cancel-edit-btn').addEventListener('click', function () {
              renderRulesList(messages);
            });
          });
        });
      });
    });
  }
  // 初始渲染
  // renderRulesList(); // 由 renderI18n(messages) 调用
});
