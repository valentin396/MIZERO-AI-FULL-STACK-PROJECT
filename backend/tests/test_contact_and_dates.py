"""Contact details gate, admin user list, and date parsing."""
from datetime import date, timedelta

from app.chat_shared import parse_event_date
from app.deps import get_current_user, get_current_user_optional
from app.main import app
from app.models import ChatVerification, Match, User
from tests.test_delete_report import _report, _user


TODAY = date(2026, 12, 7)  # a Monday


def test_dates_written_forms():
    assert parse_event_date("2026-12-05", TODAY) == date(2026, 12, 5)
    assert parse_event_date("2026-12-05T18:30:00", TODAY) == date(2026, 12, 5)
    assert parse_event_date("5 December 2026", TODAY) == date(2026, 12, 5)
    assert parse_event_date("Dec 5, 2026", TODAY) == date(2026, 12, 5)
    assert parse_event_date("05-12-2026", TODAY) == date(2026, 12, 5)


def test_dates_relative_words():
    assert parse_event_date("yesterday", TODAY) == TODAY - timedelta(days=1)
    assert parse_event_date("last night", TODAY) == TODAY - timedelta(days=1)
    assert parse_event_date("2 days ago", TODAY) == TODAY - timedelta(days=2)
    assert parse_event_date("last Friday", TODAY) == date(2026, 12, 4)
    assert parse_event_date("Monday", TODAY) == date(2026, 11, 30)  # a past Monday, not today
    assert parse_event_date("", TODAY) == TODAY
    assert parse_event_date("no idea", TODAY) == TODAY


def test_admin_user_list_has_no_password_hash(client, db):
    admin = _user(db, "root-admin@mizero.rw", role="admin")
    app.dependency_overrides[get_current_user] = lambda: admin
    res = client.get("/api/admin/users")
    assert res.status_code == 200
    assert res.json()
    for row in res.json():
        assert "password_hash" not in row


def test_contact_hidden_until_finder_accepts(client, db):
    owner, finder = _user(db, "own-c@mizero.rw"), _user(db, "fin-c@mizero.rw")
    lost = _report(client, owner, "LOST", "Brown leather wallet cc")
    found = _report(client, finder, "FOUND", "Brown leather wallet found cc")
    m = db.query(Match).filter(Match.lost_item_id == lost, Match.found_item_id == found).first()
    m.status = "confirmed"
    db.commit()

    app.dependency_overrides[get_current_user] = lambda: owner
    app.dependency_overrides[get_current_user_optional] = lambda: owner
    body = client.get(f"/api/matches/{m.id}").json()
    assert body["contact"] is None  # confirmed, but the finder has not accepted anything

    db.add(ChatVerification(match_id=m.id, status="accepted", attempts=1))
    db.commit()
    body = client.get(f"/api/matches/{m.id}").json()
    assert body["contact"] and body["contact"]["email"] == finder.email
