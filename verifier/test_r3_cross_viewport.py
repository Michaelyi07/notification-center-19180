"""Round 3: cross-viewport API parity + offline badge boundary (6 cases)."""

import pytest

from helpers import create_via_api, reload_page, run_api_suite


@pytest.mark.keep
def test_r3_api_suite_status_parity(app_server, clean_db, mobile_page, desktop_page):
    """The same API suite returns identical routes + status codes on both viewports."""
    mobile = run_api_suite(mobile_page)
    desktop = run_api_suite(desktop_page)
    m = [(r[0], r[1], r[2]) for r in mobile]
    d = [(r[0], r[1], r[2]) for r in desktop]
    assert len(m) == len(d)
    assert m == d
    # sanity: the suite covers the required routes and error paths
    statuses = [r[2] for r in m]
    assert statuses.count(200) >= 10
    assert statuses.count(201) == 1
    assert statuses.count(400) == 3   # blank title, missing title, non-boolean read
    assert statuses.count(404) == 3   # unknown id on PATCH / DELETE / undo


def test_r3_api_suite_payload_shape_parity(app_server, clean_db, mobile_page, desktop_page):
    """Identical payload shapes (keys + value types) on both viewports."""
    mobile = run_api_suite(mobile_page)
    desktop = run_api_suite(desktop_page)
    m = [(r[0], r[1], r[3]) for r in mobile]
    d = [(r[0], r[1], r[3]) for r in desktop]
    assert m == d
    # list payload shape: notifications -> [[_id, read, title, ts]] on a non-empty GET
    list_shapes = [
        r[3] for r in mobile if r[0] == "/api/notifications" and r[1] == "GET"
    ]
    assert {"notifications": [["_id", "read", "title", "ts"]]} in list_shapes


@pytest.mark.keep
def test_r3_offline_badge_shows_offline(app_server, clean_db, mobile_page):
    """Boundary: going offline flips the badge to Offline (live, no reload)."""
    assert mobile_page.locator("#conn-badge").text_content().strip() == "Online"
    mobile_page.context.set_offline(True)
    mobile_page.wait_for_function(
        "document.getElementById('conn-badge').textContent.trim() === 'Offline'",
        timeout=5000,
    )
    badge = mobile_page.locator("#conn-badge")
    assert badge.get_attribute("data-state") == "offline"


@pytest.mark.keep
def test_r3_back_online_badge_restores(app_server, clean_db, mobile_page):
    """Going offline then back online updates the badge live, without a reload."""
    badge = mobile_page.locator("#conn-badge")
    mobile_page.context.set_offline(True)
    mobile_page.wait_for_function(
        "document.getElementById('conn-badge').textContent.trim() === 'Offline'",
        timeout=5000,
    )
    mobile_page.context.set_offline(False)
    mobile_page.wait_for_function(
        "document.getElementById('conn-badge').textContent.trim() === 'Online'",
        timeout=5000,
    )
    assert badge.get_attribute("data-state") == "online"


def test_r3_list_render_count_parity(app_server, clean_db, mobile_page, desktop_page):
    for t in ("one", "two", "three"):
        create_via_api(mobile_page, t)
    reload_page(mobile_page)
    reload_page(desktop_page)
    assert mobile_page.locator(".row").count() == 3
    assert desktop_page.locator(".row").count() == 3
    titles_m = [r.get_attribute("data-title") for r in mobile_page.locator(".row").all()]
    titles_d = [r.get_attribute("data-title") for r in desktop_page.locator(".row").all()]
    assert titles_m == titles_d


def test_r3_undo_hidden_without_deletion(app_server, clean_db, mobile_page):
    """Boundary: fresh session with no dismissal must not show the undo bar."""
    create_via_api(mobile_page, "nothing dismissed")
    reload_page(mobile_page)
    assert mobile_page.locator(".row").count() == 1
    assert not mobile_page.locator("#undo-bar").is_visible()
