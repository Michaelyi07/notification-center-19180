"""Round 2: pointer-events swipe-to-dismiss (velocity 0.5 px/ms) + undo (7 cases)."""

import pytest

from conftest import get_base_url
from helpers import (
    api_patch,
    api_post,
    create_via_api,
    list_via_api,
    reload_page,
    swipe_left,
    track_delete_requests,
)


@pytest.mark.keep
def test_r2_swipe_delete_calls_delete_and_removes_row_mobile(
    app_server, clean_db, mobile_page
):
    n = create_via_api(mobile_page, "swipe me away")
    reload_page(mobile_page)
    rows = mobile_page.locator(".row")
    assert rows.count() == 1

    seen_deletes = track_delete_requests(mobile_page)
    mobile_page.wait_for_timeout(150)  # let pointer listeners settle
    with mobile_page.expect_request(
        lambda r: r.method == "DELETE" and "/api/notifications/" in r.url, timeout=5000
    ) as req_info:
        swipe_left(mobile_page)
    req = req_info.value
    assert req.url.endswith(f"/api/notifications/{n['_id']}")
    assert n["_id"] in seen_deletes[0]

    mobile_page.wait_for_function(
        f"document.querySelectorAll('.row').length === 0", timeout=5000
    )
    assert rows.count() == 0
    assert list_via_api(mobile_page) == []  # DB row hidden (soft-deleted)


def test_r2_swipe_delete_desktop(app_server, clean_db, desktop_page):
    n = create_via_api(desktop_page, "desktop swipe target")
    reload_page(desktop_page)
    assert desktop_page.locator(".row").count() == 1

    desktop_page.wait_for_timeout(150)  # let pointer listeners settle
    with desktop_page.expect_request(
        lambda r: r.method == "DELETE" and "/api/notifications/" in r.url, timeout=5000
    ) as req_info:
        swipe_left(desktop_page)
    assert req_info.value.url.endswith(f"/api/notifications/{n['_id']}")
    desktop_page.wait_for_function(
        "document.querySelectorAll('.row').length === 0", timeout=5000
    )


def test_r2_slow_drag_below_velocity_keeps_row(app_server, clean_db, mobile_page):
    """Boundary case: slow drag (~0.3 px/ms < 0.5 px/ms threshold) must NOT dismiss.

    distance=100px (not 50px): a distance-only implementation with a dismiss
    threshold between 50 and 100 px would otherwise pass this suite.
    """
    n = create_via_api(mobile_page, "slow drag target")
    reload_page(mobile_page)
    seen_deletes = track_delete_requests(mobile_page)

    swipe_left(mobile_page, distance=100, steps=3, slow=True, step_delay_ms=110)
    mobile_page.wait_for_timeout(800)

    assert seen_deletes == []  # no DELETE call
    assert mobile_page.locator(".row").count() == 1
    assert mobile_page.locator(".row").first.get_attribute("data-id") == n["_id"]
    assert len(list_via_api(mobile_page)) == 1


@pytest.mark.keep
def test_r2_undo_button_restores_row(app_server, clean_db, mobile_page):
    create_via_api(mobile_page, "keep me")
    gone = create_via_api(mobile_page, "dismiss me")
    reload_page(mobile_page)
    assert mobile_page.locator(".row").count() == 2

    swipe_left(mobile_page)
    mobile_page.wait_for_function(
        "document.querySelectorAll('.row').length === 1", timeout=5000
    )
    undo_bar = mobile_page.locator("#undo-bar")
    assert undo_bar.is_visible()

    mobile_page.locator("#undo-btn").click()
    mobile_page.wait_for_function(
        "document.querySelectorAll('.row').length === 2", timeout=5000
    )
    assert not undo_bar.is_visible()
    titles = [r.get_attribute("data-title") for r in mobile_page.locator(".row").all()]
    assert "dismiss me" in titles and "keep me" in titles
    assert len(list_via_api(mobile_page)) == 2


@pytest.mark.keep
def test_r2_undo_restores_read_state(app_server, clean_db, mobile_page):
    n = create_via_api(mobile_page, "read then dismissed")
    resp = api_patch(mobile_page, f"/api/notifications/{n['_id']}", {"read": True})
    assert resp.status == 200
    reload_page(mobile_page)
    row = mobile_page.locator(".row").first
    assert row.get_attribute("data-read") == "true"

    swipe_left(mobile_page)
    mobile_page.wait_for_function(
        "document.querySelectorAll('.row').length === 0", timeout=5000
    )
    mobile_page.locator("#undo-btn").click()
    mobile_page.wait_for_function(
        "document.querySelectorAll('.row').length === 1", timeout=5000
    )
    row = mobile_page.locator(".row").first
    assert row.get_attribute("data-id") == n["_id"]
    assert row.get_attribute("data-read") == "true"
    items = list_via_api(mobile_page)
    assert items[0]["read"] is True  # DB read state restored
    assert items[0]["_id"] == n["_id"]


@pytest.mark.keep
def test_r2_undo_restores_db_row_after_reload(app_server, clean_db, mobile_page):
    """The pending undo survives a page reload; undo restores the same DB row."""
    n = create_via_api(mobile_page, "undo across reload")
    reload_page(mobile_page)
    swipe_left(mobile_page)
    mobile_page.wait_for_function(
        "document.querySelectorAll('.row').length === 0", timeout=5000
    )

    reload_page(mobile_page)
    undo_bar = mobile_page.locator("#undo-bar")
    assert undo_bar.is_visible(), "undo bar must survive a reload"

    mobile_page.locator("#undo-btn").click()
    mobile_page.wait_for_function(
        "document.querySelectorAll('.row').length === 1", timeout=5000
    )
    items = list_via_api(mobile_page)
    assert [i["_id"] for i in items] == [n["_id"]]  # same DB row restored
    assert items[0]["title"] == "undo across reload"


def test_r2_delete_unknown_id_404(app_server, clean_db, mobile_page):
    resp = mobile_page.request.delete(
        get_base_url() + "/api/notifications/" + "0" * 24, timeout=10000
    )
    assert resp.status == 404
    assert "error" in resp.json()
