"""DELETE /api/auth/me: the user and everything tied to them goes away."""
from app.auth.jwt import hash_password
from app.deps import get_current_user
from app.main import app
from app.models import Item, Match, Notification, User
from tests.test_delete_report import _report, _user  # reuse helpers


def _login_as(user):
    app.dependency_overrides[get_current_user] = lambda: user


def _user_with_password(db, email, password="secret123"):
    u = _user(db, email)
    u.password_hash = hash_password(password)
    db.commit()
    return u


def test_wrong_password_keeps_account(client, db):
    u = _user_with_password(db, "keep@mizero.rw")
    _login_as(u)
    res = client.request("DELETE", "/api/auth/me", json={"password": "nope"})
    assert res.status_code == 401
    assert db.query(User).filter(User.id == u.id).first() is not None


def test_admin_cannot_be_deleted(client, db):
    admin = _user(db, "boss@mizero.rw", role="admin")
    admin.password_hash = hash_password("secret123")
    db.commit()
    _login_as(admin)
    res = client.request("DELETE", "/api/auth/me", json={"password": "secret123"})
    assert res.status_code == 403


def test_delete_removes_user_reports_matches_and_notifications(client, db):
    owner = _user_with_password(db, "owner-del@mizero.rw")
    finder = _user_with_password(db, "finder-del@mizero.rw")
    lost_id = _report(client, owner, "LOST", "Brown leather wallet zz")
    found_id = _report(client, finder, "FOUND", "Brown leather wallet found zz")
    match = db.query(Match).filter(Match.lost_item_id == lost_id, Match.found_item_id == found_id).first()
    assert match
    db.add(Notification(user_id=finder.id, match_id=match.id, title="New match", message="..."))
    db.commit()
    owner_id, finder_id, match_id = owner.id, finder.id, match.id

    _login_as(owner)
    res = client.request("DELETE", "/api/auth/me", json={"password": "secret123"})
    assert res.status_code == 204

    db.expire_all()
    assert db.query(User).filter(User.id == owner_id).first() is None
    assert db.query(Item).filter(Item.id == lost_id).execution_options(include_deleted=True).first() is None
    assert db.query(Match).filter(Match.id == match_id).first() is None
    assert db.query(Notification).filter(Notification.match_id == match_id).count() == 0
    # the other person's account and report are untouched
    assert db.query(User).filter(User.id == finder_id).first() is not None
    assert db.query(Item).filter(Item.id == found_id).first() is not None


def test_mobile_app_origins_are_allowed_by_cors(client):
    for origin in ("https://localhost", "capacitor://localhost"):
        res = client.options(
            "/api/health",
            headers={"Origin": origin, "Access-Control-Request-Method": "GET"},
        )
        assert res.headers.get("access-control-allow-origin") == origin
