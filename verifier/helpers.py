"""Shared helpers: API suite runner (identical suite asserted on both viewports)
and swipe gesture simulation (pointer events, fast vs slow)."""

import json
import re

from conftest import get_base_url

ID_RE = re.compile(r"\b[0-9a-f]{24}\b")
DEAD_ID = "0" * 24


def api_post(page, path, payload=None):
    if payload is None:
        return page.request.post(get_base_url() + path, timeout=10000)
    return page.request.post(
        get_base_url() + path,
        data=json.dumps(payload),
        headers={"Content-Type": "application/json"},
        timeout=10000,
    )


def api_patch(page, path, payload):
    return page.request.patch(
        get_base_url() + path,
        data=json.dumps(payload),
        headers={"Content-Type": "application/json"},
        timeout=10000,
    )


def create_via_api(page, title):
    resp = api_post(page, "/api/notifications", {"title": title})
    assert resp.status == 201, f"create failed: {resp.status} {resp.text()}"
    return resp.json()["notification"]


def list_via_api(page):
    resp = page.request.get(get_base_url() + "/api/notifications", timeout=10000)
    assert resp.status == 200
    return resp.json()["notifications"]


def _shape(body):
    """Structural fingerprint of a JSON payload (keys + value types, no values)."""
    if body is None:
        return None
    if isinstance(body, list):
        return ["list", sorted(body[0].keys())] if body and isinstance(body[0], dict) else ["list"]
    if isinstance(body, dict):
        out = {}
        for k, v in body.items():
            if isinstance(v, dict):
                out[k] = sorted(v.keys())
            elif isinstance(v, list):
                out[k] = [
                    sorted(i.keys()) if isinstance(i, dict) else type(i).__name__ for i in v
                ]
            else:
                out[k] = type(v).__name__
        return out
    return type(body).__name__


def run_api_suite(page):
    """Run the identical API suite through this page's request context.

    Returns a list of [route_template, method, status, payload_shape] records.
    24-hex ids in routes are replaced with <id> so runs on different viewports
    are directly comparable.
    """
    records = []

    def req(method, path, payload=None):
        if method == "GET":
            resp = page.request.get(get_base_url() + path, timeout=10000)
        elif method == "POST":
            resp = api_post(page, path, payload)
        elif method == "PATCH":
            resp = api_patch(page, path, payload)
        elif method == "DELETE":
            resp = page.request.delete(get_base_url() + path, timeout=10000)
        else:
            raise ValueError(method)
        try:
            body = resp.json()
        except Exception:
            body = None
        records.append(
            [ID_RE.sub("<id>", path), method, resp.status, _shape(body)]
        )
        return resp

    req("GET", "/health")
    req("GET", "/api/notifications")
    resp = req("POST", "/api/notifications", {"title": "parity probe"})
    nid = resp.json()["notification"]["_id"]
    req("PATCH", f"/api/notifications/{nid}", {"read": True})
    req("GET", "/api/notifications")
    req("DELETE", f"/api/notifications/{nid}")
    req("POST", f"/api/notifications/{nid}/undo")
    req("GET", "/api/notifications")
    req("DELETE", f"/api/notifications/{nid}")          # delete again
    req("POST", f"/api/notifications/{nid}/undo")        # undo again -> 200
    req("DELETE", f"/api/notifications/{nid}")           # leave deleted
    req("POST", "/api/notifications", {"title": "   "})  # blank title -> 400
    req("POST", "/api/notifications", {})                # missing title -> 400
    req("PATCH", f"/api/notifications/{DEAD_ID}", {"read": True})  # 404
    req("PATCH", f"/api/notifications/{DEAD_ID}", {"read": "yes"})  # 400
    req("DELETE", f"/api/notifications/{DEAD_ID}")       # 404
    req("POST", f"/api/notifications/{DEAD_ID}/undo")    # 404
    req("GET", "/api/notifications")
    return records


def track_delete_requests(page):
    """Return a list that accumulates DELETE request URLs made by the page."""
    seen = []
    page.on(
        "request",
        lambda r: seen.append(r.url) if r.method == "DELETE" else None,
    )
    return seen


def swipe_left(page, distance=160, steps=1, slow=False, step_delay_ms=110,
               row_sel=".row"):
    """Simulate a left swipe on the first row via pointer events.

    The app computes velocity from e.timeStamp (real clock). Under heavy load
    the CDP round-trip makes real-mouse gestures arbitrarily slow, pushing the
    measured velocity below the 0.5 px/ms threshold (flaky dismiss). The fast
    branch therefore dispatches the full pointerdown/move/up sequence inside a
    single JS tick: dt ~= 0 -> velocity ~160 px/ms, structurally decoupled from
    dispatch overhead. The slow branch keeps the real-clock mouse path (its
    assertion is "below threshold must NOT dismiss", so larger dt stays valid).
    """
    if not slow:
        page.evaluate(
            """([sel, dist]) => {
                const row = document.querySelector(sel);
                if (!row) throw new Error('row not found: ' + sel);
                const box = row.getBoundingClientRect();
                const sx = box.x + box.width * 0.8;
                const sy = box.y + box.height / 2;
                const mk = (type, x) => new PointerEvent(type, {
                    bubbles: true, cancelable: true, pointerId: 1,
                    pointerType: 'mouse', isPrimary: true,
                    clientX: x, clientY: sy, buttons: type === 'pointerup' ? 0 : 1,
                });
                row.dispatchEvent(mk('pointerdown', sx));
                row.dispatchEvent(mk('pointermove', sx - dist));
                row.dispatchEvent(mk('pointerup', sx - dist));
            }""",
            [row_sel, distance],
        )
        return
    row = page.locator(row_sel).first
    box = row.bounding_box()
    sx = box["x"] + box["width"] * 0.8
    sy = box["y"] + box["height"] / 2
    page.mouse.move(sx, sy)
    page.mouse.down()
    step = distance / steps
    for i in range(steps):
        page.mouse.move(sx - step * (i + 1), sy)
        page.wait_for_timeout(step_delay_ms)
    page.mouse.up()


def reload_page(page):
    page.reload(wait_until="domcontentloaded")
    page.wait_for_load_state("networkidle")
