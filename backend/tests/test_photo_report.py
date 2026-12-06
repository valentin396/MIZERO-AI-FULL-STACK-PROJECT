"""Chatbot photo + text -> report draft (app/photo_report.py, app/routers/chat.py)."""
import os
import uuid
from datetime import date, timedelta

import pytest

from app import photo_report
from app.models import Item

TODAY = date.today()
YESTERDAY = (TODAY - timedelta(days=1)).isoformat()
HASH = "0123456789abcdef"


@pytest.fixture(autouse=True)
def _tmp_uploads(tmp_path, monkeypatch):
    """Keep test photos out of the real backend/uploads folder."""
    monkeypatch.setattr(photo_report, "UPLOAD_DIR", str(tmp_path))


def _upload_file() -> str:
    """A real file at the path /api/upload would have produced."""
    name = f"{uuid.uuid4()}.jpg"
    with open(os.path.join(photo_report.UPLOAD_DIR, name), "wb") as f:
        f.write(b"\xff\xd8\xff fake jpeg for tests")
    return f"/uploads/{name}"


def _model(**overrides):
    base = {
        "status": None, "category": None, "title": None, "colour": None, "brand": None,
        "features": None, "district": None, "landmark": None, "date": None, "date_text": None,
        "confidence": {}, "privacy": {"document_number_visible": False, "face_closeup": False},
    }
    base.update(overrides)
    return lambda text, image_url, today: base


def _start(client) -> int:
    return client.post("/api/chat", json={"message": ""}).json()["session_id"]


def test_text_and_photo_make_a_full_draft(client, db, monkeypatch):
    monkeypatch.setattr(photo_report, "_call_model", _model(
        status="LOST", category="Smartphone", title="Black Samsung phone", colour="black", brand="Samsung",
        features="cracked top-left corner", district="Gasabo", landmark="Remera",
        date=YESTERDAY, date_text="yesterday",
        confidence={"status": 0.95, "category": 0.9, "title": 0.85, "district": 0.8, "date": 0.9},
    ))
    url = _upload_file()
    sid = _start(client)
    items_before = db.query(Item).count()

    res = client.post("/api/chat", json={
        "session_id": sid, "image_url": url, "image_hash": HASH,
        "message": "I lost my black Samsung phone yesterday at Remera, the corner is cracked",
    })
    assert res.status_code == 200
    body = res.json()
    assert body["step"] == "PHOTO_REVIEW"
    assert body["reply_key"] == "photo_review"
    assert body["lang"] == "en"
    d = body["report_draft"]
    assert (d["status"], d["category"], d["title"]) == ("LOST", "Smartphone", "Black Samsung phone")
    assert (d["location"], d["landmark"], d["date_occurred"]) == ("Gasabo", "Remera", YESTERDAY)
    assert (d["color"], d["brand"]) == ("black", "Samsung")
    assert d["image_url"] == url and d["image_hash"] == HASH
    assert d["description"] and "cracked" in d["description"]
    assert d["confidence"]["location"] == 0.8
    # The chatbot never saves: the user's Submit (POST /api/items) does.
    assert db.query(Item).count() == items_before


def test_missing_district_triggers_one_question(client, monkeypatch):
    # The model "guesses" a district the user never said; it must be dropped.
    monkeypatch.setattr(photo_report, "_call_model", _model(
        status="FOUND", category="Keys", title="Bunch of keys", district="Kicukiro",
        date=TODAY.isoformat(), date_text="today",
    ))
    sid = _start(client)
    res = client.post("/api/chat", json={
        "session_id": sid, "image_url": _upload_file(), "image_hash": HASH,
        "message": "I found these keys on the road today near a shop",
    }).json()
    assert res["step"] == "PHOTO_ASK"
    assert res["reply_key"] == "photo_ask_location"
    assert res["report_draft"] is None

    res = client.post("/api/chat", json={"session_id": sid, "message": "Kicukiro"}).json()
    assert res["step"] == "PHOTO_REVIEW"
    assert res["report_draft"]["location"] == "Kicukiro"


def test_kinyarwanda_message_gets_kinyarwanda_question(client, monkeypatch):
    monkeypatch.setattr(photo_report, "_call_model", _model(category="Wallet", title="Ipochi y'umukara"))
    sid = _start(client)
    res = client.post("/api/chat", json={
        "session_id": sid, "image_url": _upload_file(), "image_hash": HASH,
        "message": "Nataye ipochi yanjye ejo i Nyamirambo",
    }).json()
    assert res["lang"] == "rw"
    # status from "nataye", district from the Nyamirambo sector, date from "ejo"
    assert res["reply_key"] == "photo_review"
    d = res["report_draft"]
    assert (d["status"], d["location"], d["date_occurred"]) == ("LOST", "Nyarugenge", YESTERDAY)


def test_document_photo_is_rejected_and_not_kept(client, monkeypatch):
    monkeypatch.setattr(photo_report, "_call_model", _model(
        status="FOUND", category="National ID", title="National ID card",
        privacy={"document_number_visible": True, "face_closeup": False},
    ))
    url = _upload_file()
    sid = _start(client)
    res = client.post("/api/chat", json={
        "session_id": sid, "image_url": url, "image_hash": HASH,
        "message": "I found this ID card in Gasabo today",
    }).json()
    assert res["reply_key"] == "photo_privacy_document"
    assert res["report_draft"] is None
    assert not os.path.exists(os.path.join(photo_report.UPLOAD_DIR, url.rsplit("/", 1)[-1])), "photo must be deleted"

    # Text answers don't skip the new-photo request.
    res = client.post("/api/chat", json={"session_id": sid, "message": "ok"}).json()
    assert res["reply_key"] == "photo_ask_new_photo"


@pytest.mark.parametrize("bad_url", [
    "https://evil.example/photo.jpg",
    "https://res.cloudinary.com/someoneelse/image/upload/v1/mizero/abc.jpg",
    "/uploads/../../etc/passwd",
    "/uploads/not-a-uuid.jpg",
    "javascript:alert(1)",
])
def test_fake_image_url_is_rejected(client, monkeypatch, bad_url):
    called = []
    monkeypatch.setattr(photo_report, "_call_model", lambda *a: called.append(a) or {})
    sid = _start(client)
    res = client.post("/api/chat", json={"session_id": sid, "image_url": bad_url, "message": "lost phone"})
    assert res.status_code == 400
    assert not called, "the model must never see a non-MIZERO image"


def test_our_cloudinary_url_is_accepted():
    assert photo_report.is_our_upload("https://res.cloudinary.com/testcloud/image/upload/v17/mizero/q4tret7yji.jpg")


def test_date_without_matching_words_is_dropped():
    draft = photo_report.build_draft(
        {"date": "2026-01-01", "date_text": "last new year"}, "I lost my phone at Remera", TODAY)
    assert "date_occurred" not in draft
    assert draft["location"] == "Gasabo"
