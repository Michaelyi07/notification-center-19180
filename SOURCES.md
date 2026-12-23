# SOURCES.md — File Origins, Licenses, and Authorization

Bundle: notification-center-cross-viewport task package (order #19180).

## 1. File origins

Every file in this bundle is **self-authored (original work produced for this
package)**. No file is copied or adapted from an existing repository, tutorial,
or product. In particular:

- `workspace/`, `reference-solution/`, `alternate-solution/`, `mutants/*`:
  Express server (`server.js`), idempotent seed (`seed.js`), client
  (`public/index.html`, `public/app.js`, `public/styles.css`), manifests
  (`package.json`) — all written for this package. The workspace "holes" and
  the two mutants are deliberate edits of the same self-authored code.
- `verifier/`: conftest, helpers, and the 20 Playwright test cases — written
  for this package.
- `task-brief.md`, `README.md`, `delivery_brief.md`, `SOURCES.md` — written
  for this package.

## 2. Third-party open-source software (used at runtime / verification)

| Component | Version (pinned) | License | Origin |
|---|---|---|---|
| express | 4.21.2 | MIT | npm registry |
| mongoose | 8.9.5 | MIT | npm registry |
| Node.js | >= 18 (verified on v22) | MIT | nodejs.org |
| playwright (Python) | 1.49.1 | Apache-2.0 | PyPI |
| pytest | 8.3.4 | MIT | PyPI |
| pymongo | 4.9.2 | Apache-2.0 | PyPI |
| Chromium (Playwright browser build) | 131 (chromium-1243) | Chromium license (BSD-style + third-party) | Playwright browser CDN |

MongoDB server 9.0.x is the data store used in verification (SSPL licensed
server software, run locally as infrastructure; no MongoDB code is
redistributed in this bundle).

No other third-party code, datasets, or media are included.

## 3. Data provenance

All notification titles, seed data, and test payloads are **fabricated** for
this package. The bundle contains **no real production data, no credentials or
secrets, and no personal data**.

## 4. Authorization

The author grants permission for this bundle — including all self-authored
code, documentation, and fabricated data — to be used for **AI training,
AI-assisted software evaluation, benchmark/verifier construction, and the
creation of derivative works**. Third-party components remain subject to their
own licenses as listed above (all permit use, reproduction, and distribution
in this context, with license/attribution notices preserved herein).
