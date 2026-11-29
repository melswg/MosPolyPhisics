import importlib
import json
import sqlite3
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from backend import winter
from backend.models import connect, init_db


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("MOSPHYSICS_DATABASE", str(tmp_path / "winter.sqlite"))
    monkeypatch.setenv("SESSION_COOKIE_SECURE", "false")
    import backend.main as main
    importlib.reload(main)
    with TestClient(main.app) as app:
        yield app


def register(client, name="winter_one"):
    r = client.post("/api/register", json={"username": name, "email": name + "@example.org", "password": "winter-physics2026", "accepted_personal_data_processing": True})
    assert r.status_code == 201
    return client.get("/api/user/me").json()


def test_guest_and_csrf_cannot_award_or_save(client):
    assert client.get("/api/user/winter").status_code == 401
    assert client.post("/api/user/winter/visit", json={"page": "/"}).status_code == 401
    assert client.post("/api/user/winter/tree", json={"placements": []}).status_code == 401
    user = register(client)
    for token in (None, "wrong"):
        headers = {"X-CSRF-Token": token} if token else {}
        assert client.post("/api/user/winter/visit", json={"page": "/"}, headers=headers).status_code == 403
        assert client.post("/api/user/winter/tree", json={"placements": []}, headers=headers).status_code == 403
    assert client.get("/api/user/winter").json()["unlocked"] == []


def test_route_is_whitelisted_idempotent_and_not_client_count(client):
    user = register(client)
    headers = {"X-CSRF-Token": user["csrf_token"]}
    for page in ["/login", "/account", "/privacy-consent", "/?all=true", "https://other.example", "/unknown"]:
        assert client.post("/api/user/winter/visit", json={"page": page}, headers=headers).status_code == 422
    assert client.post("/api/user/winter/visit", json={"page": "/", "user_id": 3}, headers=headers).status_code == 422
    for _ in range(2):
        response = client.post("/api/user/winter/visit", json={"page": "/"}, headers=headers)
        assert response.status_code == 200
        assert len(response.json()["unlocked"]) == 1
    assert sum(p["visited"] for p in response.json()["pages"]) == 1


def test_locked_ornament_topper_and_duplicate_placements_rejected(client):
    user = register(client)
    headers = {"X-CSRF-Token": user["csrf_token"]}
    put = lambda placements: client.post("/api/user/winter/tree", json={"placements": placements}, headers=headers)
    assert put([{"slot": 1, "ornament": "ornament-0"}]).status_code == 403
    client.post("/api/user/winter/visit", json={"page": "/"}, headers=headers)
    for placements in [
        [{"slot": 0, "ornament": "ornament-0"}],
        [{"slot": 1, "ornament": "ornament-0"}, {"slot": 2, "ornament": "ornament-0"}],
        [{"slot": True, "ornament": "ornament-0"}],
        [{"slot": 12, "ornament": "ornament-0"}],
    ]:
        assert put(placements).status_code == 422
    assert put([{"slot": 0, "ornament": "topper"}]).status_code == 403
    assert put([{"slot": 1, "ornament": "unknown"}]).status_code == 422
    assert client.get("/api/user/winter").json()["placements"] == []


def test_full_route_tree_persistence_and_owner_isolation(client):
    user = register(client)
    headers = {"X-CSRF-Token": user["csrf_token"]}
    for path in winter.PAGES:
        assert client.post("/api/user/winter/visit", json={"page": path}, headers=headers).status_code == 200
    state = client.get("/api/user/winter")
    assert state.headers["cache-control"] == "no-store"
    assert len(state.json()["unlocked"]) == len(winter.PAGES) + 1
    placements = [{"slot": 0, "ornament": "topper"}, {"slot": 1, "ornament": "ornament-0"}]
    assert client.post("/api/user/winter/tree", json={"placements": placements}, headers=headers).status_code == 200
    client.post("/api/logout", headers=headers)
    register(client, "winter_two")
    assert client.get("/api/user/winter").json()["placements"] == []
    assert client.get("/api/user/winter").json()["unlocked"] == []
    client.post("/api/login", json={"username": "winter_one", "password": "winter-physics2026"})
    assert client.get("/api/user/winter").json()["placements"] == placements


def test_concurrent_tabs_keep_both_visits(client):
    user = register(client)
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(lambda p: winter.record_visit(user["id"], p), ["/", "/about"]))
    assert len(winter.get_winter_state(user["id"])["unlocked"]) == 2


def test_winter_avatars_persist_and_old_configs_still_load(client):
    user = register(client)
    headers = {"X-CSRF-Token": user["csrf_token"]}
    old = {"color": "gold", "face": "wink", "outfit": "hoodie", "accessory": "glasses", "hat": "graduate"}
    with connect() as conn:
        conn.execute("UPDATE users SET avatar_config=? WHERE id=?", (json.dumps(old), user["id"]))
        conn.commit()
    assert client.get("/api/user/me").json()["avatar"] == {**old, "snowflake_color": "ice"}
    for preset in client.get("/api/avatar/options").json()["presets"][-2:]:
        config = preset["config"]
        assert client.post("/api/user/avatar", json=config, headers=headers).status_code == 200
        assert client.get("/api/user/me").json()["avatar"] == config
    invalid = {**config, "snowflake_color": "url(javascript:bad)"}
    assert client.post("/api/user/avatar", json=invalid, headers=headers).status_code == 422
    assert client.get("/api/user/me").json()["avatar"] == config


def test_migration_from_seven_keeps_accounts_avatars_and_materials(tmp_path):
    database = tmp_path / "previous.sqlite"
    assert init_db(database)
    with sqlite3.connect(database) as conn:
        conn.execute("DROP TABLE user_winter")
        conn.execute("DELETE FROM schema_migrations WHERE version=8")
        conn.execute("INSERT INTO users(username,email,password,avatar_config) VALUES ('existing','existing@example.org','keep',?)", (json.dumps({"color": "gold"}),))
        conn.execute("INSERT INTO news(title,content,date) VALUES ('kept','content','2026-11-29')")
    assert init_db(database)
    assert init_db(database)
    with sqlite3.connect(database) as conn:
        assert conn.execute("SELECT username,password,avatar_config FROM users").fetchone() == ("existing", "keep", '{"color": "gold"}')
        assert conn.execute("SELECT title FROM news").fetchone() == ("kept",)
        assert conn.execute("SELECT count(*) FROM user_winter").fetchone() == (0,)
        assert conn.execute("PRAGMA integrity_check").fetchone() == ("ok",)
