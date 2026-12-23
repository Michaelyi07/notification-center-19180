"""Round 1 keep-list: notifications CRUD, read state, connection badge (7 cases)."""

import pytest

from conftest import get_base_url
from helpers import api_patch, api_post, create_via_api, list_via_api


@pytest.mark.keep
def test_r1_health_ok(app_server, clean_db, desktop_page):
    resp = desktop_page.request.get(get_base_url() + "/health")
    assert resp.status == 200
    body = resp.json()
    assert body["ok"] is True
    assert body["db"] == "connected"


@pytest.mark.keep
def test_r1_list_payload_shape(app_server, clean_db, mobile_page):
    create_via_api(mobile_page, "alpha")
    create_via_api(mobile_page, "beta")
    resp = mobile_page.request.get(get_base_url() + "/api/notifications")
    assert resp.status == 200
    body = resp.json()
    assert set(body.keys()) == {"notifications"}
    items = body["notifications"]
    assert len(items) == 2
    for item in items:
        assert set(item.keys()) == {"_id", "title", "read", "ts"}
        assert isinstance(item["_id"], str) and len(item["_id"]) == 24
        assert isinstance(item["read"], bool)
        assert isinstance(item["ts"], int)
    # sorted by ts desc
    assert items[0]["ts"] >= items[1]["ts"]


@pytest.mark.keep
def test_r1_create_returns_201(app_server, clean_db, mobile_page):
    resp = api_post(mobile_page, "/api/notifications", {"title": "created item"})
    assert resp.status == 201
    body = resp.json()
    assert set(body.keys()) == {"notification"}
    n = body["notification"]
    assert n["title"] == "created item"
    assert n["read"] is False
    assert isinstance(n["ts"], int)


@pytest.mark.keep
def test_r1_create_rejects_blank_title(app_server, clean_db, mobile_page):
    resp = api_post(mobile_page, "/api/notifications", {"title": "   "})
    assert resp.status == 400
    assert "error" in resp.json()
    resp = api_post(mobile_page, "/api/notifications", {})
    assert resp.status == 400
    assert "error" in resp.json()


@pytest.mark.keep
def test_r1_patch_marks_read_and_persists(app_server, clean_db, mobile_page):
    n = create_via_api(mobile_page, "mark me")
    resp = api_patch(mobile_page, f"/api/notifications/{n['_id']}", {"read": True})
    assert resp.status == 200
    body = resp.json()
    assert body["notification"]["read"] is True
    assert body["notification"]["_id"] == n["_id"]
    # persisted
    items = list_via_api(mobile_page)
    match = [i for i in items if i["_id"] == n["_id"]]
    assert match and match[0]["read"] is True


@pytest.mark.keep
def test_r1_patch_unknown_id_404(app_server, clean_db, mobile_page):
    resp = api_patch(
        mobile_page, "/api/notifications/" + "0" * 24, {"read": True}
    )
    assert resp.status == 404
    assert "error" in resp.json()


@pytest.mark.keep
def test_r1_badge_shows_online_on_both_viewports(app_server, clean_db, mobile_page, desktop_page):
    badge_m = mobile_page.locator("#conn-badge")
    badge_d = desktop_page.locator("#conn-badge")
    assert badge_m.text_content().strip() == "Online"
    assert badge_m.get_attribute("data-state") == "online"
    assert badge_d.text_content().strip() == "Online"
    assert badge_d.get_attribute("data-state") == "online"
