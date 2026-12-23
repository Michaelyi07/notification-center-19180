'use strict';

// Round 2: adds swipe-to-dismiss (pointer events, velocity threshold 0.5 px/ms)
// and undo that restores the row and the DB row. Pending undo survives reload
// via sessionStorage.

const VELOCITY_THRESHOLD = 0.5; // px/ms — a left swipe faster than this dismisses
const MIN_SWIPE_DISTANCE = 40;  // px — shorter drags are taps, never dismiss
const UNDO_STORAGE_KEY = 'notification.pendingUndo';

const listEl = document.getElementById('list');
const badgeEl = document.getElementById('conn-badge');
const undoBar = document.getElementById('undo-bar');
const undoBtn = document.getElementById('undo-btn');
const undoDismissBtn = document.getElementById('undo-dismiss');
const newTitleEl = document.getElementById('new-title');
const addBtn = document.getElementById('add-btn');

let items = [];
let pendingUndo = null;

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

  attachSwipe(row);
  return row;
}

// Swipe-to-dismiss via pointer events. A fast left swipe (dx <= -MIN_SWIPE_DISTANCE
// and leftward velocity > VELOCITY_THRESHOLD px/ms) dismisses the row; slower or
// shorter drags spring back.
function attachSwipe(row) {
  let dragging = false;
  let locked = false;
  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let dx = 0;

  row.addEventListener('pointerdown', (e) => {
    dragging = true;
    locked = false;
    dx = 0;
    startX = e.clientX;
    startY = e.clientY;
    startTime = e.timeStamp;
    try { row.setPointerCapture(e.pointerId); } catch (_) { /* already captured */ }
  });

  row.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (!locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      locked = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (locked === 'x') {
      row.style.transform = `translateX(${Math.max(dx, -240)}px)`;
    }
  });

  const finish = (e) => {
    if (!dragging) return;
    dragging = false;
    const dt = Math.max(e.timeStamp - startTime, 1);
    const velocity = dx / dt; // px/ms (signed)
    row.style.transform = '';
    const isFastLeftSwipe =
      dx <= -MIN_SWIPE_DISTANCE && -velocity > VELOCITY_THRESHOLD;
    if (isFastLeftSwipe) dismissRow(row.dataset.id, row);
  };

  row.addEventListener('pointerup', finish);
  row.addEventListener('pointercancel', () => {
    dragging = false;
    row.style.transform = '';
  });
}

async function dismissRow(id, rowEl) {
  // MUTANT (dismiss without DELETE): the row is removed from the DOM and
  // queued for undo without ever calling DELETE /api/notifications/:id.
  // The server-side row stays live, so the dismissal is not persisted.
  items = items.filter((it) => it._id !== id);
  if (rowEl && rowEl.isConnected) rowEl.remove();
  setPendingUndo({ id });
  showUndoBar();
}

function setPendingUndo(value) {
  pendingUndo = value;
  try {
    if (value) sessionStorage.setItem(UNDO_STORAGE_KEY, JSON.stringify(value));
    else sessionStorage.removeItem(UNDO_STORAGE_KEY);
  } catch (_) { /* storage unavailable */ }
}

function showUndoBar() {
  undoBar.hidden = !pendingUndo;
}

undoBtn.addEventListener('click', async () => {
  if (!pendingUndo) return;
  const { id } = pendingUndo;
  const { status } = await api(`/api/notifications/${id}/undo`, { method: 'POST' });
  setPendingUndo(null);
  showUndoBar();
  if (status === 200) await loadList();
});

undoDismissBtn.addEventListener('click', () => {
  setPendingUndo(null);
  showUndoBar();
});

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

// Round 3: keep the badge in sync with connectivity changes (offline boundary,
// back online without a reload) and assert the same API suite on both viewports.

window.addEventListener('online', updateBadge);
window.addEventListener('offline', updateBadge);

updateBadge();

(async function init() {
  try {
    const raw = sessionStorage.getItem(UNDO_STORAGE_KEY);
    if (raw) pendingUndo = JSON.parse(raw);
  } catch (_) {
    pendingUndo = null;
  }
  showUndoBar();
  await loadList();
})();
