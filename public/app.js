'use strict';

// Round 1: list rendering, add form, read toggle, connection badge (navigator.onLine).

const listEl = document.getElementById('list');
const badgeEl = document.getElementById('conn-badge');
const undoBar = document.getElementById('undo-bar');
const undoBtn = document.getElementById('undo-btn');
const undoDismissBtn = document.getElementById('undo-dismiss');
const newTitleEl = document.getElementById('new-title');
const addBtn = document.getElementById('add-btn');

let items = [];

function updateBadge() {
  const online = navigator.onLine;
  badgeEl.textContent = online ? 'Online' : 'Offline';
  badgeEl.dataset.state = online ? 'online' : 'offline';
  badgeEl.classList.toggle('badge-online', online);
  badgeEl.classList.toggle('badge-offline', !online);
}

async function api(path, opts) {
  const res = await fetch(path, opts);
  let body = null;
  try { body = await res.json(); } catch (_) { /* empty body */ }
  return { status: res.status, body };
}

async function loadList() {
  const { status, body } = await api('/api/notifications');
  if (status === 200 && body && Array.isArray(body.notifications)) {
    items = body.notifications;
    render();
  }
}

function render() {
  listEl.textContent = '';
  for (const item of items) listEl.appendChild(buildRow(item));
}

function buildRow(item) {
  const row = document.createElement('div');
  row.className = 'row' + (item.read ? ' read' : '');
  row.dataset.id = item._id;
  row.dataset.title = item.title;
  row.dataset.read = String(item.read);

  const dot = document.createElement('span');
  dot.className = 'dot';

  const title = document.createElement('span');
  title.className = 'row-title';
  title.textContent = item.title;

  row.append(dot, title);

  // Read toggle: PATCH /api/notifications/:id {read:true}
  row.addEventListener('dblclick', async () => {
    if (row.classList.contains('read')) return;
    const { status } = await api(`/api/notifications/${row.dataset.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ read: true }),
    });
    if (status === 200) {
      row.classList.add('read');
      row.dataset.read = 'true';
    }
  });

  return row;
}

addBtn.addEventListener('click', async () => {
  const title = newTitleEl.value.trim();
  if (!title) return;
  const { status } = await api('/api/notifications', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  });
  if (status === 201) {
    newTitleEl.value = '';
    await loadList();
  }
});

updateBadge();

(async function init() {
  await loadList();
})();
