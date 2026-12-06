from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from pydantic import BaseModel
from app.models import User, Item, Match, Notification, OwnershipVerification, ChatVerification
from app.schemas import VerificationAnswerBatch
from app import verification_gate as gate_mod
from app.deps import get_current_user

router = APIRouter(prefix="/api/matches/{match_id}/verification", tags=["verification"])


def _load_match(db: Session, match_id: int):
    m = db.query(Match).filter(Match.id == match_id).first()
    if not m or m.status == "closed":
        raise HTTPException(status_code=404, detail="Match not found")
    lost = db.query(Item).filter(Item.id == m.lost_item_id).first()
    found = db.query(Item).filter(Item.id == m.found_item_id).first()
    if not lost or not found:
        raise HTTPException(status_code=404, detail="Match not found")
    return m, lost, found


def compute_verification(db: Session, match_id: int) -> dict:
    """Shared by this router and app/routers/matches.py so both agree on
    what "passed" means: no questions were ever set (or the match hasn't
    been confirmed yet, so no rows exist) counts as passed, otherwise every
    row must be individually correct."""
    rows = db.query(OwnershipVerification).filter(OwnershipVerification.match_id == match_id).all()
    total = len(rows)
    answered = sum(1 for r in rows if r.user_answer is not None)
    correct = sum(1 for r in rows if r.verified)
    required = total > 0
    gate = db.query(ChatVerification).filter(ChatVerification.match_id == match_id).first()
    if gate:
        # The finder's decision is what counts now (see app/verification_gate.py).
        passed = gate.status == "accepted"
    else:
        passed = (not required) or (correct == total)  # older matches, before the gate existed
    return {"required": required, "total": total, "answered": answered, "correct": correct,
            "passed": passed, **(gate_mod.state(gate) or {})}


@router.get("")
def get_pending_questions(match_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    m, lost, found = _load_match(db, match_id)
    if user.id not in (lost.user_id, found.user_id):
        raise HTTPException(status_code=403, detail="You can only view verification for your own matches.")

    rows = gate_mod.ensure_rows(db, m, lost, found)
    gate_mod.get_gate(db, m, found)
    db.commit()
    is_claimant = user.id == lost.user_id

    questions = []
    for r in rows:
        entry = {"id": r.id, "question": r.question, "answered": r.user_answer is not None}
        if is_claimant:
            entry["my_answer"] = r.user_answer
        else:
            # The finder wrote these questions: they see the owner's answer
            # next to their own expected answer. The claimant never gets
            # expected_answer.
            entry["owner_answer"] = r.user_answer
            entry["expected_answer"] = r.expected_answer
            entry["looks_right"] = bool(r.verified) if r.user_answer is not None else None
        questions.append(entry)

    result = compute_verification(db, match_id)
    result["questions"] = questions
    result["is_claimant"] = is_claimant
    return result


@router.post("")
def submit_answers(
    match_id: int, payload: VerificationAnswerBatch,
    db: Session = Depends(get_db), user: User = Depends(get_current_user),
):
    m, lost, found = _load_match(db, match_id)
    if user.id != lost.user_id:
        raise HTTPException(status_code=403, detail="Only the person claiming this item can answer its verification questions.")

    gate_mod.ensure_rows(db, m, lost, found)
    gate = gate_mod.get_gate(db, m, found)
    if gate:
        if gate.status == "locked" or gate.attempts >= gate_mod.MAX_ATTEMPTS and gate.status != "submitted":
            raise HTTPException(status_code=403, detail="No attempts left: this match is locked.")
        if gate.status == "submitted":
            raise HTTPException(status_code=409, detail="Your answers are waiting for the finder's review.")
        if gate.status == "accepted":
            raise HTTPException(status_code=409, detail="Your answers were already accepted.")

    rows = db.query(OwnershipVerification).filter(
        OwnershipVerification.match_id == match_id,
        OwnershipVerification.user_id == user.id,
    ).all()
    rows_by_id = {r.id: r for r in rows}
    if not all(a.id in rows_by_id for a in payload.answers) or len({a.id for a in payload.answers}) != len(rows):
        raise HTTPException(status_code=400, detail="Please answer every question.")

    for a in payload.answers:
        row = rows_by_id.get(a.id)
        if not row:
            continue
        row.user_answer = a.answer
        # Case-insensitive, whitespace-trimmed exact match. A reasonable
        # future improvement would be fuzzy matching (e.g. Levenshtein
        # distance) to tolerate small typos, but exact match keeps the
        # comparison simple and explainable for now.
        row.verified = row.expected_answer.strip().lower() == a.answer.strip().lower()

    if gate:
        gate.attempts += 1
        gate.status = "submitted"
        db.add(Notification(user_id=found.user_id, match_id=m.id, title="Answers to review",
                            message=f'The owner answered your security questions for "{found.title}". Review them to open the chat.'))
    db.commit()

    result = compute_verification(db, match_id)
    contact = None
    if result["passed"] and m.status == "confirmed":
        finder = db.query(User).filter(User.id == found.user_id).first()
        contact = {"name": finder.name, "phone": finder.phone, "email": finder.email}
    result["contact"] = contact
    return result


class Decision(BaseModel):
    accept: bool


@router.post("/decision")
def decide(match_id: int, payload: Decision, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """The finder (who wrote the questions) accepts or rejects the owner's answers."""
    m, lost, found = _load_match(db, match_id)
    if user.id != found.user_id:
        raise HTTPException(status_code=403, detail="Only the person who found the item can accept or reject the answers.")
    gate = gate_mod.get_gate(db, m, found, create=False)
    if not gate or gate.status != "submitted":
        raise HTTPException(status_code=409, detail="There are no answers waiting for review.")

    if payload.accept:
        gate.status = "accepted"
        title, msg = "Answers accepted", f'The finder accepted your answers for "{lost.title}". You can now chat.'
    elif gate.attempts >= gate_mod.MAX_ATTEMPTS:
        gate.status = "locked"
        title, msg = "Match locked", f'Your answers for "{lost.title}" were not accepted and no attempts are left.'
    else:
        gate.status = "rejected"
        left = gate_mod.MAX_ATTEMPTS - gate.attempts
        title, msg = "Answers not accepted", f'The finder did not accept your answers for "{lost.title}". You have {left} attempt(s) left.'
    db.add(Notification(user_id=lost.user_id, match_id=m.id, title=title, message=msg))
    db.commit()
    return {"match_id": m.id, **gate_mod.state(gate)}
