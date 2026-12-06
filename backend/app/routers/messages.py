"""Private finder <-> owner chat, one conversation per match.

Only the two people behind a match can open or read its conversation.
Contact details are never exposed here: people talk inside MIZERO and
decide for themselves when to share a phone number.
"""
import os
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy.sql import func

from app.database import get_db
from app.deps import get_current_user
from app.models import User, Item, Match, Notification, Conversation, Message
from app import verification_gate

router = APIRouter(prefix="/api/conversations", tags=["conversations"])


def _is_our_upload(url: str) -> bool:
    """Chat photos go through POST /api/upload, which returns a Cloudinary
    secure_url when Cloudinary is configured and a local /uploads/... path
    otherwise (see app/image_storage.py). Accept exactly those two shapes so
    nobody can embed an arbitrary third-party image URL in a message."""
    if url.startswith("/uploads/"):
        return True
    cloud = os.getenv("CLOUDINARY_CLOUD_NAME")
    return bool(cloud) and url.startswith(f"https://res.cloudinary.com/{cloud}/")


class StartConversation(BaseModel):
    match_id: int


class SendMessage(BaseModel):
    body: str = Field(default="", max_length=1000)
    image_url: Optional[str] = Field(default=None, max_length=500)


def _msg(m: Message) -> dict:
    return {
        "id": m.id, "sender_id": m.sender_id, "body": m.body,
        "image_url": m.image_url, "created_at": m.created_at,
        "read": m.read_at is not None,
    }


def _load(db: Session, conv_id: int, user: User) -> Conversation:
    c = db.query(Conversation).filter(Conversation.id == conv_id).first()
    if not c or user.id not in (c.owner_id, c.finder_id):
        raise HTTPException(status_code=404, detail="Conversation not found")
    return c


def _is_closed(db: Session, c: Conversation) -> bool:
    """A chat becomes read-only once either report behind its match is deleted."""
    m = db.query(Match).filter(Match.id == c.match_id).first()
    return not m or m.status == "closed"


def _summary(db: Session, c: Conversation, user: User) -> dict:
    m = db.query(Match).filter(Match.id == c.match_id).first()
    # Deleted reports are still shown here (titles only) so the history makes sense.
    lost = db.query(Item).execution_options(include_deleted=True).filter(Item.id == m.lost_item_id).first()
    found = db.query(Item).execution_options(include_deleted=True).filter(Item.id == m.found_item_id).first()
    other_id = c.finder_id if user.id == c.owner_id else c.owner_id
    other = db.query(User).filter(User.id == other_id).first()
    last = (db.query(Message).filter(Message.conversation_id == c.id)
            .order_by(Message.id.desc()).first())
    unread = (db.query(Message).filter(
        Message.conversation_id == c.id, Message.sender_id != user.id,
        Message.read_at.is_(None)).count())
    return {
        "id": c.id, "match_id": c.match_id,
        "my_role": "owner" if user.id == c.owner_id else "finder",
        "other_user": {"id": other.id, "name": other.name},
        "lost_item": {"id": lost.id, "title": lost.title, "image_url": lost.image_url,
                      "location": lost.location},
        "found_item": {"id": found.id, "title": found.title, "image_url": found.image_url,
                       "location": found.location},
        "match_status": m.status,
        "closed": m.status == "closed" or bool(lost.deleted_at or found.deleted_at),
        # Ownership check before chatting (app/verification_gate.py).
        "locked": verification_gate.chat_locked(db, m, found),
        "verification": verification_gate.state(verification_gate.get_gate(db, m, found, create=False)), "score": m.final_score,
        "last_message": _msg(last) if last else None,
        "unread": unread, "updated_at": c.updated_at or c.created_at,
    }


@router.get("")
def my_conversations(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    convs = (db.query(Conversation)
             .filter((Conversation.owner_id == user.id) | (Conversation.finder_id == user.id))
             .all())
    out = [_summary(db, c, user) for c in convs]
    out.sort(key=lambda x: (x["last_message"]["created_at"] if x["last_message"] else x["updated_at"]) or datetime.min,
             reverse=True)
    return out


@router.get("/unread-count")
def unread_count(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ids = [c.id for c in db.query(Conversation).filter(
        (Conversation.owner_id == user.id) | (Conversation.finder_id == user.id)).all()]
    if not ids:
        return {"unread": 0}
    n = db.query(Message).filter(Message.conversation_id.in_(ids),
                                 Message.sender_id != user.id,
                                 Message.read_at.is_(None)).count()
    return {"unread": n}


@router.post("")
def start_conversation(payload: StartConversation, db: Session = Depends(get_db),
                       user: User = Depends(get_current_user)):
    m = db.query(Match).filter(Match.id == payload.match_id).first()
    if not m or m.status == "closed":
        raise HTTPException(status_code=404, detail="Match not found")
    lost = db.query(Item).filter(Item.id == m.lost_item_id).first()
    found = db.query(Item).filter(Item.id == m.found_item_id).first()
    if not lost or not found:
        raise HTTPException(status_code=404, detail="Match not found")
    if user.id not in (lost.user_id, found.user_id):
        raise HTTPException(status_code=403, detail="Only the two people behind this match can chat.")
    if lost.user_id == found.user_id:
        raise HTTPException(status_code=400, detail="Both reports belong to the same account.")
    if m.status == "rejected":
        raise HTTPException(status_code=400, detail="This match was marked as not a match.")

    c = db.query(Conversation).filter(Conversation.match_id == m.id).first()
    if not c:
        c = Conversation(match_id=m.id, owner_id=lost.user_id, finder_id=found.user_id)
        db.add(c)
    # If the found report has security questions, set up the check now so
    # both people see it as soon as the chat opens.
    verification_gate.ensure_rows(db, m, lost, found)
    verification_gate.get_gate(db, m, found)
    db.commit()
    db.refresh(c)
    return _summary(db, c, user)


@router.get("/{conv_id}")
def get_conversation(conv_id: int, db: Session = Depends(get_db),
                     user: User = Depends(get_current_user)):
    c = _load(db, conv_id, user)
    return _summary(db, c, user)


@router.get("/{conv_id}/messages")
def list_messages(conv_id: int, after: int = 0, db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)):
    """`after` lets the browser poll cheaply: it only gets messages newer
    than the last id it already has."""
    c = _load(db, conv_id, user)
    now = datetime.now(timezone.utc)
    unread = db.query(Message).filter(
        Message.conversation_id == c.id, Message.sender_id != user.id,
        Message.read_at.is_(None)).all()
    for m in unread:
        m.read_at = now
    if unread:
        db.commit()
    msgs = (db.query(Message).filter(Message.conversation_id == c.id, Message.id > after)
            .order_by(Message.id).all())
    return {"messages": [_msg(m) for m in msgs]}


@router.post("/{conv_id}/messages")
def send_message(conv_id: int, payload: SendMessage, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    c = _load(db, conv_id, user)
    if _is_closed(db, c):
        raise HTTPException(status_code=409, detail="This report is no longer available.")
    m = db.query(Match).filter(Match.id == c.match_id).first()
    found = db.query(Item).filter(Item.id == m.found_item_id).first()
    if found and verification_gate.chat_locked(db, m, found):
        raise HTTPException(status_code=403, detail="This chat opens after the finder accepts the ownership answers.")
    body = (payload.body or "").strip()
    if not body and not payload.image_url:
        raise HTTPException(status_code=400, detail="Write a message or attach a photo.")
    if payload.image_url and not _is_our_upload(payload.image_url):
        raise HTTPException(status_code=400, detail="Photos must be uploaded through MIZERO first.")

    msg = Message(conversation_id=c.id, sender_id=user.id, body=body, image_url=payload.image_url)
    db.add(msg)
    # Bump so the inbox can sort/show "last activity" without a join.
    c.updated_at = func.now()

    # One notification per burst: only if the other person has no unread
    # message from me already (avoids flooding their bell).
    other_id = c.finder_id if user.id == c.owner_id else c.owner_id
    already = db.query(Message).filter(
        Message.conversation_id == c.id, Message.sender_id == user.id,
        Message.read_at.is_(None)).count()
    if already == 0:
        db.add(Notification(user_id=other_id, match_id=c.match_id,
                            title="New message",
                            message=f"{user.name} sent you a message about your match."))
    db.commit()
    db.refresh(msg)
    return _msg(msg)
