// options.js
// 侧边导航切换与规则列表渲染

document.addEventListener('DOMContentLoaded', function () {
  // 页面结构诊断
  const container = document.querySelector('.options-container');
  if (container) {
    console.log('options-container offsetWidth:', container.offsetWidth);
    console.log('options-container offsetHeight:', container.offsetHeight);
    console.log('options-container rect:', container.getBoundingClientRect());
    console.log('window.innerWidth:', window.innerWidth);
    console.log('window.innerHeight:', window.innerHeight);
    const computed = window.getComputedStyle(container);
    console.log('options-container computed width:', computed.width);
    console.log('options-container computed height:', computed.height);
    console.log('options-container computed position:', computed.position);
    console.log('options-container computed display:', computed.display);
    console.log('options-container computed flex:', computed.flex);
  } else {
    console.log('options-container 未找到');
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
  function renderAddRuleForm() {
    const rulesList = document.getElementById('rules-list');
    if (!rulesList) return;
    const formDiv = document.createElement('div');
    formDiv.style.marginBottom = '18px';
    formDiv.innerHTML = `
      <form id="add-rule-form" style="display:flex;gap:12px;align-items:center;margin-bottom:10px;">
        <input type="text" id="add-rule-id" placeholder="ID" style="width:60px;" required />
        <select id="add-rule-type" style="width:70px;">
          <option value="url">url</option>
          <option value="glob">glob</option>
          <option value="regex">regex</option>
        </select>
        <input type="text" id="add-rule-content" placeholder="规则内容" style="width:120px;" required />
        <input type="text" id="add-rule-title" placeholder="新标签名" style="width:120px;" required />
        <button type="submit" style="padding:4px 16px;background:#409eff;color:#fff;border:none;border-radius:4px;cursor:pointer;">新增规则</button>
      </form>
    `;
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
          renderRulesList();
        });
      });
    });
  }

  // 渲染 tabRules 列表
  function renderRulesList() {
    const rulesList = document.getElementById('rules-list');
    if (!rulesList) return;
    if (!chrome || !chrome.storage || !chrome.storage.local) {
      rulesList.textContent = '无法访问插件存储。';
      return;
    }
    // 渲染新增规则表单
    if (!document.getElementById('add-rule-form')) {
      renderAddRuleForm();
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
        rulesList.textContent = '暂无规则。';
        return;
      }
      let html = '<table style="width:100%;border-collapse:collapse;"><thead><tr>' +
        '<th style="border-bottom:1px solid #eee;padding:8px;">ID</th>' +
        '<th style="border-bottom:1px solid #eee;padding:8px;">类型</th>' +
        '<th style="border-bottom:1px solid #eee;padding:8px;">规则内容</th>' +
        '<th style="border-bottom:1px solid #eee;padding:8px;">新标签名</th>' +
        '<th style="border-bottom:1px solid #eee;padding:8px;">操作</th>' +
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
            <button class="edit-rule-btn" style="margin-right:8px;">编辑</button>
            <button class="delete-rule-btn" style="color:#fff;background:#ff4d4f;border:none;padding:4px 10px;border-radius:4px;cursor:pointer;">删除</button>
          </td>
        </tr>`;
      }
      html += '</tbody></table>';
      rulesList.innerHTML = html;

      // 绑定删除事件
      rulesList.querySelectorAll('.delete-rule-btn').forEach(btn => {
        btn.addEventListener('click', function () {
          const tr = btn.closest('tr');
          const ruleId = tr.getAttribute('data-rule-id');
          if (!ruleId) return;
          if (!confirm('确定要删除该规则吗？')) return;
          chrome.storage.local.get({ tabRules: [] }, function(data) {
            let tabRules = Array.isArray(data.tabRules) ? data.tabRules : [];
            tabRules = tabRules.filter(r => r.id !== ruleId);
            chrome.storage.local.set({ tabRules }, function () {
              renderRulesList();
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
            tr.innerHTML = `
              <td><input type="text" value="${(rule.id || '').replace(/^rule_/, '')}" disabled style="width:60px;background:#f5f5f5;border:1px solid #eee;border-radius:3px;padding:2px 4px;" /></td>
              <td>
                <select style="width:70px;" class="edit-type">
                  <option value="url" ${rule.type === 'url' ? 'selected' : ''}>url</option>
                  <option value="glob" ${rule.type === 'glob' ? 'selected' : ''}>glob</option>
                  <option value="regex" ${rule.type === 'regex' ? 'selected' : ''}>regex</option>
                </select>
              </td>
              <td><input type="text" class="edit-rule" value="${rule.rule || ''}" style="width:120px;" /></td>
              <td><input type="text" class="edit-title" value="${rule.newTitle || ''}" style="width:120px;" /></td>
              <td>
                <button class="save-edit-btn" style="margin-right:8px;">保存</button>
                <button class="cancel-edit-btn">取消</button>
              </td>
            `;
            // 保存
            tr.querySelector('.save-edit-btn').addEventListener('click', function () {
              const newType = tr.querySelector('.edit-type').value;
              const newRule = tr.querySelector('.edit-rule').value.trim();
              const newTitle = tr.querySelector('.edit-title').value.trim();
              if (!newRule || !newTitle) {
                alert('规则内容和新标签名不能为空');
                return;
              }
              rule.type = newType;
              rule.rule = newRule;
              rule.newTitle = newTitle;
              chrome.storage.local.set({ tabRules }, function () {
                renderRulesList();
              });
            });
            // 取消
            tr.querySelector('.cancel-edit-btn').addEventListener('click', function () {
              renderRulesList();
            });
          });
        });
      });
    });
  }
  // 初始渲染
  renderRulesList();
});
