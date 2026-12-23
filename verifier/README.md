# Verifier — 20 Playwright cases (375x667 vs 1280x800)

Python Playwright suite. It spawns the app under test itself (`node server.js`
in `APP_DIR`, MongoDB via `MONGODB_URI`, default
`mongodb://[::1]:27018/notification_center_verify`), wipes the
notifications collection before every test, and drives a real Chromium browser
on two viewports: mobile 375x667 and desktop 1280x800.

## Setup

```bash
python -m venv .venv
.venv/Scripts/python -m pip install --isolated -i https://mirrors.aliyun.com/pypi/simple/ -r requirements.txt
# chromium download (set HTTPS_PROXY to your local proxy if the direct CDN is unreachable):
HTTPS_PROXY=<your-proxy> .venv/Scripts/python -m playwright install chromium
```

## Run (one command per target)

```bash
# full suite against a target app directory
APP_DIR=../reference-solution .venv/Scripts/python -m pytest -v

# regression: earlier-round keep-list cases re-run after later rounds
APP_DIR=../reference-solution .venv/Scripts/python -m pytest -m keep
```

Targets: `../workspace` (learner output), `../reference-solution`,
`../alternate-solution`, `../mutants/*`.

## Case map (20)

| # | Case | Viewport(s) | Kind |
|---|---|---|---|
| 1 | r1_health_ok | desktop | correctness |
| 2 | r1_list_payload_shape | mobile | correctness |
| 3 | r1_create_returns_201 | mobile | correctness |
| 4 | r1_create_rejects_blank_title | mobile | edge (400) |
| 5 | r1_patch_marks_read_and_persists | mobile | correctness |
| 6 | r1_patch_unknown_id_404 | mobile | edge (404) |
| 7 | r1_badge_shows_online_on_both_viewports | both | correctness |
| 8 | r2_swipe_delete_calls_delete_and_removes_row_mobile | mobile | interaction |
| 9 | r2_swipe_delete_desktop | desktop | interaction |
| 10 | r2_slow_drag_below_velocity_keeps_row | mobile | boundary (< 0.5 px/ms) |
| 11 | r2_undo_button_restores_row | mobile | interaction |
| 12 | r2_undo_restores_read_state | mobile | interaction + DB |
| 13 | r2_undo_restores_db_row_after_reload | mobile | interaction + reload |
| 14 | r2_delete_unknown_id_404 | mobile | edge (404) |
| 15 | r3_api_suite_status_parity | both | regression/parity |
| 16 | r3_api_suite_payload_shape_parity | both | regression/parity |
| 17 | r3_offline_badge_shows_offline | mobile | boundary (offline) |
| 18 | r3_back_online_badge_restores | mobile | boundary (online) |
| 19 | r3_list_render_count_parity | both | correctness |
| 20 | r3_undo_hidden_without_deletion | mobile | edge |

Keep-lists (`pytest -m keep` re-runs them as regression after later rounds):
all 7 Round 1 cases; Round 2: cases 8, 11, 12, 13; Round 3: cases 15, 17, 18.

## Environment notes

- The spawned server gets a free port automatically (`APP_PORT` env to pin);
  the suite verifies the spawned process is the actual listener (guards
  against stale servers occupying the port).
- Chromium is launched with `--no-proxy-server` so loopback traffic never goes
  through a machine-wide system proxy.
- Correctness cases assert concrete status codes and payload shapes
  (e.g. list shape `{notifications: [[_id, read, title, ts]]}`, 201/400/404
  per route), not just "a response arrived".
