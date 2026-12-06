"""DELETE /api/items/{id}: soft delete and everything that hangs off it."""
from datetime import date

import pytest

from app.chat_shared import search_items
from app.deps import get_current_user
from app.main import app
from app.models import Item, Match, Message, Notification, User
from app.routers.items import _run_matching


def _user(db, email, role="user"):
    u = db.query(User).filter(User.email == email).first()
    if not u:
        u = User(name=email.split("@")[0].title(), email=email, phone="0788000111", password_hash="x", role=role)
        db.add(u)
        db.commit()
        db.refresh(u)
    return u


def _as(user):
    app.dependency_overrides[get_current_user] = lambda: user


def _report(client, user, status, title, location="Musanze"):
    _as(user)
    res = client.post("/api/items", json={
        "status": status, "category": "Wallet", "title": title,
        "description": f"{title}, brown leather with a red zip, near the taxi park",
        "location": location, "landmark": "Taxi park", "event_date": date.today().isoformat(),
    })
    assert res.status_code == 201, res.text
    return res.json()["id"]


@pytest.fixture()
def pair(client, db):
    """A LOST report by `owner` and a matching FOUND report by `finder`."""
    owner, finder = _user(db, "owner@mizero.rw"), _user(db, "finder2@mizero.rw")
    tag = str(len(db.query(Item).execution_options(include_deleted=True).all()))
    lost_id = _report(client, owner, "LOST", f"Brown leather wallet {tag}")
    found_id = _report(client, finder, "FOUND", f"Brown leather wallet found {tag}")
    match = db.query(Match).filter(Match.lost_item_id == lost_id, Match.found_item_id == found_id).first()
    assert match, "the two reports should match"
    db.add(Notification(user_id=finder.id, match_id=match.id, title="New match", message="..."))
    db.commit()
    return {"owner": owner, "finder": finder, "lost": lost_id, "found": found_id, "match": match.id}


def test_owner_can_delete(client, pair):
    _as(pair["owner"])
    res = client.delete(f"/api/items/{pair['lost']}")
    assert res.status_code == 200 and res.json()["deleted"] is True
    assert client.get(f"/api/items/{pair['lost']}").status_code == 404
    # Already deleted -> 404, not a second delete.
    assert client.delete(f"/api/items/{pair['lost']}").status_code == 404


def test_other_user_gets_403_and_missing_is_404(client, pair):
    _as(pair["finder"])
    assert client.delete(f"/api/items/{pair['lost']}").status_code == 403
    assert client.delete("/api/items/999999").status_code == 404
    _as(pair["owner"])
    assert client.get(f"/api/items/{pair['lost']}").status_code == 200  # untouched


def test_admin_can_delete_any_report(client, db, pair):
    _as(_user(db, "admin2@mizero.rw", role="admin"))
    assert client.delete(f"/api/items/{pair['found']}").status_code == 200


def test_deleted_item_disappears_everywhere(client, db, pair):
    _as(pair["owner"])
    title = client.get(f"/api/items/{pair['lost']}").json()["item"]["title"]
    areas_before = {a["location"]: a["count"] for a in client.get("/api/rwanda/popular-areas").json()}
    total_before = client.get("/api/rwanda/platform-stats").json()["total_reports"]
    dash_before = client.get("/api/dashboard").json()

    assert client.delete(f"/api/items/{pair['lost']}").status_code == 200

    ids = lambda rows: {r["id"] for r in rows}  # noqa: E731
    assert pair["lost"] not in ids(client.get("/api/items").json())
    assert pair["lost"] not in ids(client.get("/api/items", params={"q": title}).json())
    assert pair["lost"] not in ids(client.get("/api/rwanda/map-items").json())
    assert {a["location"]: a["count"] for a in client.get("/api/rwanda/popular-areas").json()}.get("Musanze", 0) \
        == areas_before["Musanze"] - 1
    assert client.get("/api/rwanda/platform-stats").json()["total_reports"] == total_before - 1
    dash = client.get("/api/dashboard").json()
    assert dash["lost_count"] == dash_before["lost_count"] - 1
    assert pair["lost"] not in ids(dash["recent_reports"])
    # The chatbot's search can't find it either.
    assert pair["lost"] not in ids(search_items(db, title, "Wallet", "Musanze"))

    # Matches: closed, hidden from both users, gone from the matcher.
    db.expire_all()
    assert db.query(Match).get(pair["match"]).status == "closed"
    for who in ("owner", "finder"):
        _as(pair[who])
        assert pair["match"] not in ids(client.get("/api/matches").json())
        assert client.get(f"/api/matches/{pair['match']}").status_code == 404
    _run_matching(db)
    db.expire_all()
    assert db.query(Match).get(pair["match"]).status == "closed", "the matcher must not revive it"
    # Notifications about it are removed.
    assert db.query(Notification).filter(Notification.match_id == pair["match"]).count() == 0
    # The row (and its photo) is kept for undo.
    assert db.query(Item).execution_options(include_deleted=True).get(pair["lost"]).deleted_at is not None


def test_chat_on_deleted_item_is_read_only(client, db, pair):
    _as(pair["owner"])
    conv = client.post("/api/conversations", json={"match_id": pair["match"]}).json()
    assert client.post(f"/api/conversations/{conv['id']}/messages", json={"body": "Is it brown?"}).status_code == 200

    assert client.delete(f"/api/items/{pair['lost']}").status_code == 200

    _as(pair["finder"])  # the other person
    summary = client.get(f"/api/conversations/{conv['id']}").json()
    assert summary["closed"] is True
    res = client.post(f"/api/conversations/{conv['id']}/messages", json={"body": "Yes!"})
    assert res.status_code == 409
    history = client.get(f"/api/conversations/{conv['id']}/messages").json()["messages"]
    assert [m["body"] for m in history] == ["Is it brown?"], "messages are kept, nothing new added"
    assert db.query(Message).filter(Message.conversation_id == conv["id"]).count() == 1
    assert conv["id"] in {c["id"] for c in client.get("/api/conversations").json()}
    # And a new chat about that match can't be started.
    assert client.post("/api/conversations", json={"match_id": pair["match"]}).status_code == 404


def test_notification_dismiss_only_removes_the_notification(client, db, pair):
    _as(pair["finder"])
    notes = client.get("/api/notifications").json()
    note = next(n for n in notes if n["match_id"] == pair["match"])
    assert note["item"]["id"] == pair["found"]  # the finder's own report, for "Delete this report"
    assert client.delete(f"/api/notifications/{note['id']}").status_code == 200
    assert note["id"] not in {n["id"] for n in client.get("/api/notifications").json()}
    assert client.get(f"/api/items/{pair['found']}").status_code == 200
    _as(pair["owner"])
    assert client.delete(f"/api/notifications/{note['id']}").status_code == 404
