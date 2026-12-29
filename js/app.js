/* Администрация: логика с Firebase */
import { auth, db, ref, get, set, update, onValue } from './firebase.js';
import { initAuth } from './auth.js';

const $ = (sel, root = document) => root.querySelector(sel);

/* --- приложения --- */
const APPS = [
  { id: 'milk', name: 'Молоко — журнал', letter: 'М', color: 'linear-gradient(135deg,#8b5cf6,#a855f7)' },
  { id: 'calves', name: 'Телята', letter: 'Т', color: 'linear-gradient(135deg,#e11d48,#f43f5e)' },
  { id: 'work', name: 'Работа', letter: 'Р', color: 'linear-gradient(135deg,#0ea5e9,#38bdf8)' }
];

/* --- пользователи (демо, потом в базе) --- */
const USERS = {
  'u-1001': { name: 'Иванов' },
  'u-1002': { name: 'Николаев' },
  'u-1003': { name: 'Озеров' },
  'u-1004': { name: 'Сухарев' }
};

let activeAppId = null;
let appEnabled = {};        // appId → bool
let subscriptions = {};     // appId → { userId → expiresAt }

/* --- утилиты --- */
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

/* --- загрузка из Firebase --- */
function loadData() {
  const appsRef = ref(db, 'apps');
  onValue(appsRef, (snap) => {
    const v = snap.val() || {};
    APPS.forEach(a => { appEnabled[a.id] = v[a.id]?.enabled ?? true; });
    renderRail(); renderAppList(); if (activeAppId) renderContent();
  });

  const subsRef = ref(db, 'subscriptions');
  onValue(subsRef, (snap) => {
    subscriptions = snap.val() || {};
    renderAppList(); if (activeAppId) renderContent();
  });
}

/* --- rail --- */
function renderRail() {
  const rail = $('#rail');
  rail.innerHTML = APPS.map(a => `
    <button class="rail-item ${a.id === activeAppId ? 'active' : ''}" data-rail="${a.id}" title="${a.name}">
      ${a.letter}
      <span class="dot ${appEnabled[a.id] ? 'on' : 'off'}"></span>
    </button>
  `).join('');
  rail.querySelectorAll('[data-rail]').forEach(btn => {
    btn.addEventListener('click', () => openApp(btn.dataset.rail));
  });
}

/* --- список приложений --- */
function renderAppList() {
  const list = $('#appList');
  list.innerHTML = APPS.map(a => {
    const enabled = appEnabled[a.id] ?? true;
    const subs = subscriptions[a.id] || {};
    const activeSubs = Object.keys(subs).length;
    return `
      <div class="app-row ${a.id === activeAppId ? 'active' : ''}" data-row="${a.id}">
        <div class="app-row-icon" style="background:${a.color}">${a.letter}</div>
        <div class="app-row-main">
          <div class="app-row-name">${a.name}
            <span class="status-tag ${enabled ? 'on' : 'off'}">${enabled ? 'вкл' : 'выкл'}</span>
          </div>
          <div class="app-row-sub">Подписок: ${activeSubs} · пользователей: ${Object.keys(USERS).length}</div>
        </div>
        <button class="switch ${enabled ? 'on' : ''}" data-switch="${a.id}"></button>
      </div>`;
  }).join('');

  list.querySelectorAll('[data-switch]').forEach(sw => {
    sw.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = sw.dataset.switch;
      const newVal = !(appEnabled[id] ?? true);
      await set(ref(db, `apps/${id}/enabled`), newVal);
    });
  });
  list.querySelectorAll('[data-row]').forEach(row => {
    row.addEventListener('click', () => openApp(row.dataset.row));
  });
}

/* --- открытие приложения --- */
function openApp(id) {
  activeAppId = id;
  renderRail(); renderAppList();
  renderContent();
  $('#contentScreen').classList.add('open');
}
function closeApp() {
  activeAppId = null;
  renderRail(); renderAppList();
  $('#contentScreen').classList.remove('open');
}

/* --- содержимое --- */
function renderContent() {
  const app = APPS.find(a => a.id === activeAppId);
  if (!app) return;
  $('#contentTitle').textContent = app.name;

  const body = $('#contentBody');
  const subs = subscriptions[app.id] || {};

  const rows = Object.entries(USERS).map(([uid, u]) => {
    const exp = subs[uid] || null;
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

/* --- модалка ключа --- */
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
      <input type="date" id="keyDate" value="${defaultDate.toISOString().slice(0,10)}">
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
    $('#sendBtn').dataset.key = key;
  });

  $('#sendBtn').addEventListener('click', async () => {
    const exp = $('#keyDate').value;
    if (!exp) return;
    const key = $('#sendBtn').dataset.key;
    // пишем подписку и ключ в базу
    await update(ref(db, `subscriptions/${app.id}`), { [uid]: exp });
    await set(ref(db, `keys/${app.id}/${uid}`), {
      key, exp, issuedAt: new Date().toISOString()
    });
    $('#keyModal').classList.remove('open');
    alert('Ключ сохранён в базе. Срок: ' + fmtDate(exp));
  });
}

$('#keyModalClose').addEventListener('click', () => $('#keyModal').classList.remove('open'));
$('#keyModal').addEventListener('click', (e) => {
  if (e.target === $('#keyModal')) $('#keyModal').classList.remove('open');
});
$('#backBtn').addEventListener('click', closeApp);

/* --- старт --- */
initAuth(
  (user) => {
    console.log('Вошёл:', user.email);
    loadData();
    renderRail(); renderAppList();
  },
  () => {
    console.log('Вышел');
  }
);
