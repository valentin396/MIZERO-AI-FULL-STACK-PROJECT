"""Ownership check before the private finder <-> owner chat opens.

If the FOUND report has security questions, the chat for each of its
matches stays locked until:
  1. the LOST reporter (the claimant) submits answers, and
  2. the FOUND reporter (who wrote the questions) accepts them.
The claimant gets MAX_ATTEMPTS submissions; a rejection after the last one
locks the match for good. Reports without questions keep an open chat.

Questions and answers live in ownership_verifications (one row per
question, as before); the per-match status lives in chat_verifications.
The expected answers are only ever shown to the finder who wrote them.
"""
import json

from sqlalchemy.orm import Session

from app.models import ChatVerification, Item, Match, OwnershipVerification

MAX_ATTEMPTS = 3


def found_questions(found: Item) -> list[dict]:
    try:
        raw = json.loads(found.verification_questions or "[]")
    except (TypeError, ValueError):
        return []
    out = []
    for q in raw[:3]:
        question = (q.get("question") or "").strip()
        expected = (q.get("expected_answer") or "").strip()
        if question and expected:
            out.append({"question": question, "expected_answer": expected})
    return out


def ensure_rows(db: Session, m: Match, lost: Item, found: Item) -> list[OwnershipVerification]:
    """One ownership_verifications row per question, created on first need
    (previously only when a match was confirmed)."""
    rows = db.query(OwnershipVerification).filter(OwnershipVerification.match_id == m.id) \
             .order_by(OwnershipVerification.id).all()
    if rows:
        return rows
    for q in found_questions(found):
        db.add(OwnershipVerification(match_id=m.id, user_id=lost.user_id,
                                     question=q["question"], expected_answer=q["expected_answer"]))
    db.flush()
    return db.query(OwnershipVerification).filter(OwnershipVerification.match_id == m.id) \
             .order_by(OwnershipVerification.id).all()


def get_gate(db: Session, m: Match, found: Item, create: bool = True) -> ChatVerification | None:
    """The gate row, or None when the found report has no questions."""
    gate = db.query(ChatVerification).filter(ChatVerification.match_id == m.id).first()
    if gate or not found_questions(found):
        return gate
    if not create:
        return None
    gate = ChatVerification(match_id=m.id, status="pending", attempts=0)
    db.add(gate)
    db.flush()
    return gate


def chat_locked(db: Session, m: Match, found: Item) -> bool:
    if not found_questions(found):
        return False
    gate = get_gate(db, m, found, create=False)
    return not gate or gate.status != "accepted"


def state(gate: ChatVerification | None) -> dict | None:
    if not gate:
        return None
    return {
        "status": gate.status,
        "attempts": gate.attempts,
        "attempts_left": max(0, MAX_ATTEMPTS - gate.attempts),
        "max_attempts": MAX_ATTEMPTS,
    }
