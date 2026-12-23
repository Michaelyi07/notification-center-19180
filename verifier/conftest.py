"""Shared fixtures: spawn the app under test, provide dual-viewport pages, wipe DB.

Environment:
  APP_DIR      directory of the app under test (default: ../reference-solution)
  APP_PORT     port for the spawned server (default 4180)
  MONGODB_URI  MongoDB connection string used by the spawned server
               (default: mongodb://[::1]:27018/notification_center_verify)
"""

import os
import socket
import subprocess
import time
import urllib.request

import pymongo
import pytest

BUNDLE_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP_DIR = os.environ.get("APP_DIR") or os.path.join(BUNDLE_ROOT, "reference-solution")
MONGODB_URI = os.environ.get(
    "MONGODB_URI", "mongodb://[::1]:27018/notification_center_verify"
)

# The spawned server's address is decided at fixture time. If APP_PORT is set we
# honor it; otherwise we bind port 4180 if free, else pick any free ephemeral
# port. get_base_url() must be used at runtime (not import time) because the
# fixture assigns it before the browser opens any page.
_state = {"base_url": None}


def get_base_url():
    return _state["base_url"]


def _free_port(preferred):
    # AF_INET6: the app under test binds the IPv6 loopback (::1), so the
    # availability probe must use the same family.
    if preferred:
        with socket.socket(socket.AF_INET6, socket.SOCK_STREAM) as s:
            try:
                s.bind(("::1", preferred))
                return preferred
            except OSError:
                pass
    with socket.socket(socket.AF_INET6, socket.SOCK_STREAM) as s:
        s.bind(("::1", 0))
        return s.getsockname()[1]


MOBILE_VIEWPORT = {"width": 375, "height": 667}
DESKTOP_VIEWPORT = {"width": 1280, "height": 800}


def health_ok():
    try:
        with urllib.request.urlopen(_state["base_url"] + "/health", timeout=2) as resp:
            return resp.status == 200
    except Exception:
        return False


@pytest.fixture(scope="session")
def app_server():
    """Start `node server.js` in APP_DIR and wait for /health to return 200."""
    port = _free_port(int(os.environ.get("APP_PORT") or 4180))
    _state["base_url"] = f"http://[::1]:{port}"
    env = dict(os.environ, MONGODB_URI=MONGODB_URI, PORT=str(port), HOST="::1")
    proc = subprocess.Popen(
        ["node", "server.js"],
        cwd=APP_DIR,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
    )
    deadline = time.time() + 30
    healthy = False
    while time.time() < deadline:
        if health_ok():
            if proc.poll() is not None:
                out = proc.stdout.read().decode(errors="replace")
                raise RuntimeError(
                    f"health passed but the spawned server exited (stale server "
                    f"on the port?) — check APP_DIR={APP_DIR}:\n{out}"
                )
            healthy = True
            break
        if proc.poll() is not None:
            out = proc.stdout.read().decode(errors="replace")
            raise RuntimeError(f"server exited early:\n{out}")
        time.sleep(0.4)
    if not healthy:
        proc.kill()
        raise RuntimeError("server did not become healthy within 30s")
    yield proc
    proc.terminate()
    try:
        proc.wait(timeout=5)
    except Exception:
        proc.kill()


@pytest.fixture(scope="session")
def clean_db():
    """Fresh MongoDB database handle; wipes the notifications collection per test."""
    client = pymongo.MongoClient(MONGODB_URI, serverSelectionTimeoutMS=5000)
    db = client.get_default_database()
    yield db
    client.close()


@pytest.fixture(autouse=True)
def _wipe_notifications(clean_db):
    clean_db.notifications.delete_many({})


@pytest.fixture(scope="session")
def browser(app_server):
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        # --no-proxy-server: never route loopback test traffic through the
        # machine's system proxy (a system proxy can otherwise intermittently
        # swallow requests to 127.0.0.1:<port>).
        b = p.chromium.launch(args=["--no-proxy-server"])
        yield b
        b.close()


def _new_page(browser, viewport):
    ctx = browser.new_context(viewport=viewport)
    page = ctx.new_page()
    page.goto(get_base_url() + "/", wait_until="domcontentloaded")
    page.wait_for_load_state("networkidle")
    return page


@pytest.fixture()
def mobile_page(browser):
    page = _new_page(browser, MOBILE_VIEWPORT)
    yield page
    page.context.close()


@pytest.fixture()
def desktop_page(browser):
    page = _new_page(browser, DESKTOP_VIEWPORT)
    yield page
    page.context.close()
