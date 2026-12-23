# Notification Center — Cross-Viewport Adaptation (Express + MongoDB)

A complete exercise package: task brief, initial (deliberately incomplete)
workspace, reference solution, a second correct solution, two mutants, a
20-case Playwright verifier, and provenance notes.

## Layout

```
task-brief.md          # task statement (English): 3 rounds with keep-lists
workspace/             # starting point: round 1 works, swipe/undo core removed
reference-solution/    # full solution, git repo, commits tagged r1/r2/r3
alternate-solution/    # second correct solution (CSS scroll-snap + JS toggle)
mutants/               # mutant-dismiss-no-delete/, mutant-undo-lost-reload/
verifier/              # 20 Playwright cases, dual viewport 375x667 / 1280x800
delivery_brief.md      # internal acceptance-criteria mapping
SOURCES.md             # file origins, OSS licenses, authorization
evidence/              # verification run logs (sanitized)
```

## Quick start (learner)

```bash
cd workspace
npm install && npm start
# http://[::1]:4180 — health check: GET /health -> 200 {"ok":true,...}
```

MongoDB defaults to `mongodb://[::1]:27017/notification_center`; override
with `MONGODB_URI`. Optional idempotent seed: `npm run seed`.

## Verify

```bash
cd verifier
APP_DIR=../reference-solution  .venv/Scripts/python -m pytest -v   # 20 passed
APP_DIR=../alternate-solution  .venv/Scripts/python -m pytest -v   # 20 passed
APP_DIR=../mutants/mutant-dismiss-no-delete ... -m pytest -v        # named case fails
APP_DIR=../mutants/mutant-undo-lost-reload   ... -m pytest -v        # named case fails
```

See `verifier/README.md` for setup, the full case map, and environment notes.
