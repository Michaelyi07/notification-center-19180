# Task: Notification Center — Cross-Viewport Adaptation (Express + MongoDB)

You are building a **notification center** (notifications list) that works on both a
**mobile viewport (375x667)** and a **desktop viewport (1280x800)** with the **same API
suite** behind it. The stack is **Express + MongoDB** (mongoose driver). The client is a
lightweight vanilla JS + HTML single page served by Express.

The initial `workspace/` starts and serves the list, but the **swipe-to-dismiss and undo
core logic has been removed** (stubs keep the function signatures and call sites). You
will implement the feature across **3 rounds**. After each round, every case from the
round's keep-list must still pass — earlier keep-lists are re-run as regression after
later rounds.

## Run the environment (one command)

```bash
npm install && npm start
# server: http://[::1]:4180  (health check: GET /health -> 200 {"ok":true,...})
```

- MongoDB connection string defaults to `mongodb://[::1]:27017/notification_center`;
  override with the `MONGODB_URI` environment variable.
- Idempotent demo seed (optional): `npm run seed` (upserts by title, safe to re-run).
- Node >= 18. Dependency versions are pinned in `package.json` — do not change them.

## API contract (must remain identical on both viewports)

All timestamps are epoch milliseconds. Deleted rows are soft-deleted (`deletedAt`) and
hidden from `GET /api/notifications`; an undo restores the **same DB row** (same `_id`,
same `read` state). The server in `workspace/` already implements this contract — do not
change routes, status codes, or payload shapes.

| Method | Route | Success | Notes |
|---|---|---|---|
| GET | `/health` | 200 `{"ok":true,...}` | also 503 while DB is down |
| GET | `/api/notifications` | 200 `{"notifications":[{_id,title,read,ts}]}` | non-deleted, `ts` desc |
| POST | `/api/notifications` | 201 `{notification:{_id,title,read:false,ts}}` | body `{title}`; blank/missing title → 400 |
| PATCH | `/api/notifications/:id` | 200 `{notification:{...}}` | body `{read:boolean}`; non-boolean → 400, unknown id → 404 |
| DELETE | `/api/notifications/:id` | 200 `{ok:true,id}` | soft-delete; unknown id → 404 |
| POST | `/api/notifications/:id/undo` | 200 `{notification:{...}}` | restores the soft-deleted row; unknown/not-deleted id → 404 |

## Round 1 — Notifications CRUD, read state, connection badge

Implement in the client (server routes already exist):

- List rendering: each row shows the title and a read/unread indicator.
- Add form: creating via the form produces `POST /api/notifications` and refreshes the list.
- Read toggle: marking a row read calls `PATCH /api/notifications/:id` with `{read:true}`.
- Connection badge: the header badge reflects `navigator.onLine` ("Online"/"Offline").

**Keep-list (regression after rounds 2 and 3):** all Round 1 cases
(health, list payload shape, create 201, blank title 400, patch read + persistence,
patch unknown id 404, badge online on both viewports).

## Round 2 — Mobile swipe-to-dismiss (pointer events) + undo

- Swipe-to-dismiss via **pointer events** with a **velocity threshold of 0.5 px/ms**:
  a fast left swipe (velocity above 0.5 px/ms and displacement of at least 40 px) calls
  `DELETE /api/notifications/:id` and then removes the row from the list; a slow drag
  below the velocity threshold springs back and must NOT call DELETE.
- Undo: after a dismissal an undo bar appears; clicking **Undo** calls
  `POST /api/notifications/:id/undo`, restores the row in the UI and restores the DB row
  (same `_id`, same `read` state). The pending undo survives a page reload
  (e.g. `sessionStorage`) so the row can still be restored after reload.
- The undo bar must be hidden when nothing has been dismissed.

**Keep-list:** swipe-delete calls DELETE and removes the row (mobile), undo restores row,
undo restores read state, undo restores the DB row after reload.

## Round 3 — Cross-viewport API parity + offline badge boundary

- The **same API suite** (list / create / patch / delete / undo / error paths) must be
  asserted on both viewports: identical routes, status codes, and payload shapes.
- Offline boundary: with the browser offline (`navigator.onLine === false`) the badge
  shows "Offline"; when connectivity returns it shows "Online" again without a reload.
- The list renders the same number of rows on both viewports.

**Keep-list:** API suite parity (both viewports), offline badge, back-online badge.

## Edge & boundary cases to respect (covered by the verifier)

- Blank/missing `title` on create → 400; unknown id on PATCH/DELETE/undo → 404.
- Slow drag below 0.5 px/ms never triggers DELETE.
- Undo bar hidden on a fresh session with no dismissal.
- Badge states on both `offline` and `online` transitions.
