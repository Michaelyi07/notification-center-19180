# Notification Center — Cross-Viewport Adaptation (Express + MongoDB)

Express + mongoose backend, vanilla JS + HTML client, responsive for mobile
(375x667) and desktop (1280x800) viewports with the same API suite.

## Start (one command)

```bash
npm install && npm start
```

- Server: `http://127.0.0.1:4180`
- Health check: `GET /health` → `200 {"ok":true,"db":"connected"}`
- MongoDB URI defaults to `mongodb://127.0.0.1:27017/notification_center`;
  override with `MONGODB_URI`, e.g.
  `MONGODB_URI=mongodb://127.0.0.1:27018/notification_center npm start`
- Optional idempotent demo seed (upserts by title): `npm run seed`

## API

| Method | Route | Success | Errors |
|---|---|---|---|
| GET | `/health` | 200 `{ok,db}` | 503 if DB down |
| GET | `/api/notifications` | 200 `{notifications:[{_id,title,read,ts}]}` | — |
| POST | `/api/notifications` | 201 `{notification}` | 400 blank/missing title |
| PATCH | `/api/notifications/:id` | 200 `{notification}` | 400 non-boolean read, 404 unknown id |
| DELETE | `/api/notifications/:id` | 200 `{ok:true,id}` | 404 unknown id (soft-delete) |
| POST | `/api/notifications/:id/undo` | 200 `{notification}` | 404 unknown/not-deleted id |

## Client features

- Round 1: list, add form, read toggle (double-click marks read), connection badge
  from `navigator.onLine`; offline/online event listeners keep the badge current.
- Round 2: swipe-to-dismiss via pointer events with velocity threshold 0.5 px/ms;
  undo bar restores the row and the DB row (same `_id`, same `read` state);
  pending undo survives reload via `sessionStorage`.
- Round 3: same API suite asserted on both viewports; offline badge boundary.

## Cross-viewport API parity

The identical API suite (routes, status codes, payload shapes) is exercised and
asserted equal on the 375x667 and 1280x800 viewports by the verifier.
