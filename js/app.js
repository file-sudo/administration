(function () {
  const $ = (sel, root = document) => root.querySelector(sel);

  const APPS = [
    { id: 'milk', name: 'Молоко — журнал', letter: 'М', color: 'linear-gradient(135deg,#8b5cf6,#a855f7)', enabled: true },
    { id: 'calves', name: 'Телята', letter: 'Т', color: 'linear-gradient(135deg,#e11d48,#f43f5e)', enabled: true },
    { id: 'work', name: 'Работа', letter: 'Р', color: 'linear-gradient(135deg,#0ea5e9,#38bdf8)', enabled: true }
  ];

  const USERS = {
    'u-1001': { name: 'Иванов', subs: { milk: '2027-06-01', calves: '2027-06-01', work: '2027-06-01' } },
    'u-1002': { name: 'Николаев', subs: { milk: '2026-12-31', calves: null, work: null } },
    'u-1003': { name: 'Озеров', subs: { milk: '2026-12-01', calves: '2027-03-01', work: '2027-01-15' } },
    'u-1004': { name: 'Сухарев', subs: { milk: null, calves: null, work: null } }
  };

  let activeAppId = null;

  function fmtDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }
  function daysLeft(iso) {
    if (!iso) return -999;
    return Math.ceil((new Date(iso) - new Date()) / (1000 * 60 * 60 * 24));
  }
  function statusOf(expires) {
    if (!expires) return { cls: 'err', text: 'нет' };
    const left = daysLeft(expires);
    if (left < 0) return { cls: 'err', text: 'истекла' };
    if (left < 30) return { cls: 'warn', text: 'истекает' };
    return { cls: 'ok', text: 'активна' };
  }

  function renderRail() {
    const rail = $('#rail');
    rail.innerHTML = APPS.map(a => `
      <button class="rail-item ${a.id === activeAppId ? 'active' : ''}" data-rail="${a.id}" title="${a.name}">
        ${a.letter}
        <span class="dot ${a.enabled ? 'on' : 'off'}"></span>
      </button>
    `).join('');
    rail.querySelectorAll('[data-rail]').forEach(btn => {
      btn.addEventListener('click', () => openApp(btn.dataset.rail));
    });
  }

  function renderAppList() {
    const list = $('#appList');
    list.innerHTML = APPS.map(a => {
      const activeSubs = Object.values(USERS).filter(u => u.subs[a.id]).length;
      return `
        <div class="app-row ${a.id === activeAppId ? 'active' : ''}" data-row="${a.id}">
          <div class="app-row-icon" style="background:${a.color}">${a.letter}</div>
          <div class="app-row-main">
            <div class="app-row-name">${a.name}
              <span class="status-tag ${a.enabled ? 'on' : 'off'}">${a.enabled ? 'вкл' : 'выкл'}</span>
            </div>
            <div class="app-row-sub">Подписок: ${activeSubs} · пользователей: ${Object.keys(USERS).length}</div>
          </div>
          <button class="switch ${a.enabled ? 'on' : ''}" data-switch="${a.id}"></button>
        </div>`;
    }).join('');

    list.querySelectorAll('[data-switch]').forEach(sw => {
      sw.addEventListener('click', (e) => {
        e.stopPropagation();
        const app = APPS.find(x => x.id === sw.dataset.switch);
        app.enabled = !app.enabled;
        renderRail();
        renderAppList();
      });
    });
    list.querySelectorAll('[data-row]').forEach(row => {
      row.addEventListener('click', () => openApp(row.dataset.row));
    });
  }

  function openApp(id) {
    activeAppId = id;
    renderRail();
    renderAppList();
    renderContent();
    $('#contentScreen').classList.add('open');
  }
  function closeApp() {
    activeAppId = null;
    renderRail();
    renderAppList();
    $('#contentScreen').classList.remove('open');
  }

  function renderContent() {
    const app = APPS.find(a => a.id === activeAppId);
    if (!app) return;
    $('#contentTitle').textContent = app.name;

    const body = $('#contentBody');
    const rows = Object.entries(USERS).map(([uid, u]) => {
      const exp = u.subs[app.id];
      const st = statusOf(exp);
      return `
        <div class="user-row">
          <div class="user-avatar">${u.name[0]}</div>
          <div style="flex:1; min-width:0;">
            <div class="user-name">${u.name}</div>
            <div class="user-sub">${uid} · подписка: ${exp ? fmtDate(exp) : 'нет'}</div>
          </div>
          <span class="badge ${st.cls}">${st.text}</span>
          <div class="user-actions">
            <button class="btn primary" data-key="${uid}">Ключ</button>
          </div>
        </div>`;
    }).join('');

    body.innerHTML = `
      <div class="card">
        <h3>Пользователи приложения</h3>
        ${rows || '<div class="empty">Нет пользователей</div>'}
      </div>`;

    body.querySelectorAll('[data-key]').forEach(btn => {
      btn.addEventListener('click', () => openKeyModal(btn.dataset.key));
    });
  }

  function openKeyModal(uid) {
    const user = USERS[uid];
    if (!user) return;
    const app = APPS.find(a => a.id === activeAppId);

    const defaultDate = new Date();
    defaultDate.setDate(defaultDate.getDate() + 30);

    $('#keyModalTitle').textContent = `Ключ: ${user.name} → ${app.name}`;
    $('#keyModalBody').innerHTML = `
      <div class="field">
        <label>Срок действия</label>
        <input type="date" id="keyDate" value="${defaultDate.toISOString().slice(0, 10)}">
      </div>
      <div class="field">
        <label>Сгенерированный ключ</label>
        <div class="key-box" id="keyBox">—</div>
      </div>
      <div class="modal-actions">
        <button class="btn" id="genBtn">Сгенерировать</button>
        <button class="btn primary" id="sendBtn" disabled>Отправить</button>
      </div>`;
    $('#keyModal').classList.add('open');

    $('#genBtn').addEventListener('click', () => {
      const exp = $('#keyDate').value;
      if (!exp) return;
      const key = window.MilkKeys.generateKey(app.id, uid, exp);
      $('#keyBox').textContent = key;
      $('#sendBtn').disabled = false;
    });

    $('#sendBtn').addEventListener('click', () => {
      const exp = $('#keyDate').value;
      if (!exp) return;
      USERS[uid].subs[app.id] = exp;
      $('#keyModal').classList.remove('open');
      renderContent();
      renderAppList();
      alert('Ключ отправлен пользователю (демо). Срок: ' + fmtDate(exp));
    });
  }

  $('#keyModalClose').addEventListener('click', () => $('#keyModal').classList.remove('open'));
  $('#keyModal').addEventListener('click', (e) => {
    if (e.target === $('#keyModal')) $('#keyModal').classList.remove('open');
  });
  $('#backBtn').addEventListener('click', closeApp);

  renderRail();
  renderAppList();
})();
