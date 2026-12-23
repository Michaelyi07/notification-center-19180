'use strict';

// Alternate correct solution: swipe-to-dismiss implemented with CSS
// scroll-snap (horizontally snap-scrolling rows) + a JS toggle. Undo, badge,
// add form, read toggle and the API usage are identical to the reference.

const VELOCITY_THRESHOLD = 0.5; // kept for parity with the task contract
const SNAP_DISMISS_THRESHOLD = 64; // px of revealed swipe area that toggles dismiss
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

window.addEventListener('online', updateBadge);
window.addEventListener('offline', updateBadge);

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

  // CSS scroll-snap track: [ card ][ reveal ] with snap points at both edges.
  const track = document.createElement('div');
  track.className = 'row-track';

  const card = document.createElement('div');
  card.className = 'row-card';
  const dot = document.createElement('span');
  dot.className = 'dot';
  const title = document.createElement('span');
  title.className = 'row-title';
  title.textContent = item.title;
  card.append(dot, title);

  const reveal = document.createElement('div');
  reveal.className = 'row-reveal';
  reveal.textContent = 'Delete';

  track.append(card, reveal);
  row.appendChild(track);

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

  attachSwipe(row, track);
  return row;
}

// CSS scroll-snap + JS toggle dismissal: while the pointer is down we drive the
// track's scroll position from the pointer movement; when the revealed area
// crosses SNAP_DISMISS_THRESHOLD the row dismisses (JS toggle), otherwise the
// track snaps back to its start.
function attachSwipe(row, track) {
  let dragging = false;
  let dismissed = false;
  let startX = 0;
  let startY = 0;
  let locked = false;
  let startTime = 0;
  let lastVelocity = 0; // px/ms, mirrors the task contract threshold

  track.addEventListener('scroll', () => {
    if (dragging) return; // handled on pointerup
    // Inertial scroll after a fast release may cross the distance threshold;
    // honoring the velocity contract, only fast gestures may dismiss.
    if (!dismissed && track.scrollLeft > SNAP_DISMISS_THRESHOLD
        && lastVelocity > VELOCITY_THRESHOLD) {
      dismissed = true;
      dismissRow(row.dataset.id, row);
    }
  });

  row.addEventListener('pointerdown', (e) => {
    if (dismissed) return;
    dragging = true;
    locked = false;
    startX = e.clientX;
    startY = e.clientY;
    startTime = e.timeStamp;
    lastVelocity = 0;
    track.style.scrollSnapType = 'none';
    try { row.setPointerCapture(e.pointerId); } catch (_) { /* already captured */ }
  });

  row.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (!locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      locked = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (locked === 'x') track.scrollLeft = Math.max(-dx, 0);
  });

  const finish = (e) => {
    if (!dragging) return;
    dragging = false;
    track.style.scrollSnapType = '';
    // Velocity contract (parity with the reference): a slow drag below the
    // 0.5 px/ms threshold must spring back and must not call DELETE, no matter
    // how far it travelled.
    const dt = Math.max(e.timeStamp - startTime, 1);
    lastVelocity = track.scrollLeft / dt;
    if (track.scrollLeft > SNAP_DISMISS_THRESHOLD
        && lastVelocity > VELOCITY_THRESHOLD) {
      dismissed = true;
      dismissRow(row.dataset.id, row);
    } else {
      track.scrollTo({ left: 0 });
    }
  };

  row.addEventListener('pointerup', finish);
  row.addEventListener('pointercancel', () => {
    dragging = false;
    track.style.scrollSnapType = '';
    track.scrollTo({ left: 0 });
  });
}

async function dismissRow(id, rowEl) {
  const { status } = await api(`/api/notifications/${id}`, { method: 'DELETE' });
  if (status !== 200) {
    await loadList();
    return;
  }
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
