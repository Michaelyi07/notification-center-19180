'use strict';

// Notification center client — workspace starting point.
//
// Round 1 (already implemented): list rendering, add form, read toggle,
// connection badge from navigator.onLine, offline/online listeners.
//
// YOUR WORK (rounds 2-3):
//   Round 2 — swipe-to-dismiss via pointer events with velocity threshold
//   0.5 px/ms, and undo that restores the row and the DB row (same _id, same
//   read state). The pending undo must survive a page reload.
//   Round 3 — the same API suite must behave identically on the 375x667 and
//   1280x800 viewports (no client changes are required beyond what rounds 1-2
//   already need, but verify parity with the provided verifier).
//
// The stubs below keep the exact function signatures and call sites; fill them
// in without renaming anything.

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

// TODO(round 2): swipe-to-dismiss via pointer events.
// Requirements: track pointerdown/pointermove/pointerup, compute leftward
// velocity in px/ms, and only when dx <= -MIN_SWIPE_DISTANCE AND velocity
// exceeds VELOCITY_THRESHOLD call dismissRow(row.dataset.id, row). Slower or
// shorter drags must spring back and never call DELETE.
function attachSwipe(row) {
  // TODO(round 2): implement swipe gesture handling here.
}

// TODO(round 2): dismiss a notification.
// Requirements: call DELETE /api/notifications/:id; on 200 remove the row from
// the DOM and from `items`, store { id } as the pending undo (it must survive a
// page reload — see UNDO_STORAGE_KEY), then call showUndoBar(). On failure,
// reload the list instead.
async function dismissRow(id, rowEl) {
  // TODO(round 2): implement dismiss + pending undo bookkeeping here.
}

// TODO(round 2): persist pendingUndo to sessionStorage when set, remove it when
// cleared. Keep the in-memory `pendingUndo` variable in sync either way.
function setPendingUndo(value) {
  // TODO(round 2): implement persistence here.
}

function showUndoBar() {
  undoBar.hidden = !pendingUndo;
}

// TODO(round 2): click handler for the Undo button.
// Requirements: POST /api/notifications/:id/undo with the pending undo id; on
// 200 clear the pending undo, hide the undo bar and reload the list. On 404,
// still clear + hide (the row is gone server-side).
undoBtn.addEventListener('click', async () => {
  // TODO(round 2): implement undo here.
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
  // TODO(round 2): restore any pending undo from sessionStorage
  // (UNDO_STORAGE_KEY) so the undo bar survives a page reload, then call
  // showUndoBar().
  showUndoBar();
  await loadList();
})();
