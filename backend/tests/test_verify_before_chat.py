"""Private chat is locked until the finder accepts the owner's answers."""
from datetime import date
import itertools

import pytest

from app.deps import get_current_user
from app.main import app
from app.models import Match, User

_seq = itertools.count()


def _user(db, email):
    u = db.query(User).filter(User.email == email).first()
    if not u:
        u = User(name=email.split("@")[0].title(), email=email, phone="0788000222", password_hash="x", role="user")
        db.add(u)
        db.commit()
        db.refresh(u)
    return u


def _as(user):
    app.dependency_overrides[get_current_user] = lambda: user


def _pair(client, db, questions):
    """LOST report by `owner`, matching FOUND report by `finder` (with questions)."""
    n = next(_seq)
    owner, finder = _user(db, f"vowner{n}@mizero.rw"), _user(db, f"vfinder{n}@mizero.rw")
    base = {"category": "Backpack", "location": "Huye", "landmark": "Campus gate",
            "event_date": date.today().isoformat()}
    _as(owner)
    lost = client.post("/api/items", json={**base, "status": "LOST", "title": f"Grey school backpack {n}",
                       "description": "Grey school backpack with a red keyring and maths books"}).json()["id"]
    _as(finder)
    body = {**base, "status": "FOUND", "title": f"Grey school backpack found {n}",
            "description": "Grey school backpack with a red keyring and maths books"}
    if questions:
        body["verification_questions"] = questions
    found = client.post("/api/items", json=body).json()["id"]
    m = db.query(Match).filter(Match.lost_item_id == lost, Match.found_item_id == found).first()
    assert m, "reports should match"
    return {"owner": owner, "finder": finder, "match": m.id}


QUESTIONS = [
    {"question": "What colour is the keyring?", "expected_answer": "red"},
    {"question": "Which subject's books were inside?", "expected_answer": "maths"},
]


def _open_chat(client, p):
    _as(p["owner"])
    return client.post("/api/conversations", json={"match_id": p["match"]}).json()


def _answer(client, p, answers):
    _as(p["owner"])
    qs = client.get(f"/api/matches/{p['match']}/verification").json()["questions"]
    return client.post(f"/api/matches/{p['match']}/verification",
                       json={"answers": [{"id": q["id"], "answer": a} for q, a in zip(qs, answers)]})


def test_no_questions_chat_opens_as_before(client, db):
    p = _pair(client, db, questions=None)
    conv = _open_chat(client, p)
    assert conv["locked"] is False and conv["verification"] is None
    assert client.post(f"/api/conversations/{conv['id']}/messages", json={"body": "Hi!"}).status_code == 200


def test_chat_locked_until_finder_accepts(client, db):
    p = _pair(client, db, QUESTIONS)
    conv = _open_chat(client, p)
    assert conv["locked"] is True and conv["verification"]["status"] == "pending"
    for who in ("owner", "finder"):
        _as(p[who])
        assert client.post(f"/api/conversations/{conv['id']}/messages", json={"body": "hello"}).status_code == 403

    # The owner sees the questions but never the expected answers.
    _as(p["owner"])
    mine = client.get(f"/api/matches/{p['match']}/verification").json()
    assert [q["question"] for q in mine["questions"]] == [q["question"] for q in QUESTIONS]
    assert all("expected_answer" not in q for q in mine["questions"])
    values = {str(v).lower() for q in mine["questions"] for v in q.values()}
    assert not values & {"red", "maths"}, "expected answers must not reach the owner"

    assert _answer(client, p, ["Red", "Maths"]).status_code == 200
    _as(p["owner"])
    assert client.post(f"/api/conversations/{conv['id']}/messages", json={"body": "hello"}).status_code == 403

    # The finder sees the owner's answers (and their own expected ones) and accepts.
    _as(p["finder"])
    review = client.get(f"/api/matches/{p['match']}/verification").json()
    assert review["status"] == "submitted"
    assert [q["owner_answer"] for q in review["questions"]] == ["Red", "Maths"]
    assert [q["looks_right"] for q in review["questions"]] == [True, True]
    assert client.post(f"/api/matches/{p['match']}/verification/decision", json={"accept": True}).json()["status"] == "accepted"

    for who in ("owner", "finder"):
        _as(p[who])
        summary = client.get(f"/api/conversations/{conv['id']}").json()
        assert summary["locked"] is False
        assert client.post(f"/api/conversations/{conv['id']}/messages", json={"body": f"hi from {who}"}).status_code == 200


def test_three_rejections_lock_the_match(client, db):
    p = _pair(client, db, QUESTIONS)
    conv = _open_chat(client, p)
    for attempt in range(1, 4):
        assert _answer(client, p, ["blue", "history"]).status_code == 200
        _as(p["owner"])  # can't resubmit while waiting for review
        assert _answer(client, p, ["blue", "history"]).status_code == 409
        _as(p["finder"])
        res = client.post(f"/api/matches/{p['match']}/verification/decision", json={"accept": False}).json()
        assert res["status"] == ("locked" if attempt == 3 else "rejected")
        assert res["attempts_left"] == 3 - attempt
    assert _answer(client, p, ["red", "maths"]).status_code == 403
    _as(p["owner"])
    assert client.get(f"/api/conversations/{conv['id']}").json()["locked"] is True
    assert client.post(f"/api/conversations/{conv['id']}/messages", json={"body": "please"}).status_code == 403


def test_only_the_right_person_can_answer_or_decide(client, db):
    p = _pair(client, db, QUESTIONS)
    _open_chat(client, p)
    _as(p["finder"])  # the finder can't answer their own questions
    qs = client.get(f"/api/matches/{p['match']}/verification").json()["questions"]
    assert client.post(f"/api/matches/{p['match']}/verification",
                       json={"answers": [{"id": q["id"], "answer": "x"} for q in qs]}).status_code == 403
    assert client.post(f"/api/matches/{p['match']}/verification/decision", json={"accept": True}).status_code == 409
    assert _answer(client, p, ["red", "maths"]).status_code == 200
    _as(p["owner"])  # the owner can't accept their own answers
    assert client.post(f"/api/matches/{p['match']}/verification/decision", json={"accept": True}).status_code == 403
    _as(_user(db, "outsider@mizero.rw"))
    assert client.get(f"/api/matches/{p['match']}/verification").status_code == 403
    assert client.post(f"/api/matches/{p['match']}/verification/decision", json={"accept": True}).status_code == 403


def test_unanswered_questions_are_rejected(client, db):
    p = _pair(client, db, QUESTIONS)
    _open_chat(client, p)
    _as(p["owner"])
    qs = client.get(f"/api/matches/{p['match']}/verification").json()["questions"]
    res = client.post(f"/api/matches/{p['match']}/verification", json={"answers": [{"id": qs[0]["id"], "answer": "red"}]})
    assert res.status_code == 400
