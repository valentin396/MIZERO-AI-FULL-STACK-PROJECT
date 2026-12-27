"""Report-creation and search helpers shared by both chat backends: the
rule-based FSM (app/chat_flow.py + app/routers/chat.py) and the LLM-driven
conversational path (app/llm_chat.py). Keeping this logic in one place means
a report created via a button-driven flow and one created via free-form
conversation with the AI end up identical rows in the database.
"""
import re
from datetime import datetime

from sqlalchemy.orm import Session

from app.matching.text import build_search_text, tokenize
from app.models import Item


_DATE_FORMATS = (
    "%Y-%m-%d", "%d/%m/%Y", "%m/%d/%Y", "%d-%m-%Y", "%d.%m.%Y", "%Y/%m/%d",
    "%d %B %Y", "%d %b %Y", "%B %d, %Y", "%b %d, %Y", "%B %d %Y", "%b %d %Y",
)
_WEEKDAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")


def parse_event_date(text: str | None, today=None):
    """Turn what the user or the model wrote into a date.

    Handles ISO dates, common written formats, and words such as "yesterday",
    "last night", "3 days ago" and "last Monday". Only when nothing can be
    understood does it fall back to today."""
    from datetime import timedelta
    today = today or datetime.utcnow().date()
    if not text:
        return today
    raw = text.strip()
    low = raw.lower()
    if low[:10].count("-") == 2:  # 2026-12-05T18:30:00 and similar
        try:
            return datetime.strptime(low[:10], "%Y-%m-%d").date()
        except ValueError:
            pass
    for fmt in _DATE_FORMATS:
        try:
            return datetime.strptime(raw, fmt).date()
        except ValueError:
            continue
    if any(w in low for w in ("yesterday", "last night", "hier", "ejo")):
        return today - timedelta(days=1)
    m = re.search(r"(\d+)\s*(day|days|jour|jours)\s*ago", low)
    if m:
        return today - timedelta(days=int(m.group(1)))
    if "last week" in low:
        return today - timedelta(days=7)
    for i, name in enumerate(_WEEKDAYS):
        if name in low:
            back = (today.weekday() - i) % 7 or 7
            return today - timedelta(days=back)
    return today


def create_item_from_draft(db: Session, user_id: int, draft: dict) -> Item:
    search_text = build_search_text(
        draft.get("title", ""), draft.get("description", ""), draft.get("category", ""),
        draft.get("location", ""), draft.get("landmark", ""),
    )
    item = Item(
        user_id=user_id,
        status=draft.get("status"),
        category=draft.get("category"),
        title=draft.get("title"),
        description=draft.get("description"),
        location=draft.get("location"),
        landmark=draft.get("landmark"),
        event_date=parse_event_date(draft.get("date_occurred")),
        search_text=search_text,
    )
    # Contact info comes from the account for both chat paths, matching the
    # classic report-form behavior — chat never asks for it separately.
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


def search_items(db: Session, query: str, category: str | None, location: str | None, limit: int = 5) -> list[dict]:
    """Only returns fields safe to show a stranger (no user_id, no contact
    info, no verification_questions) — this result set is what both chat
    backends show directly to the user, and what the LLM path also feeds
    back into the model as a tool result."""
    q_tokens = set(tokenize(query or "").split())
    q = db.query(Item)
    if category:
        q = q.filter(Item.category == category)
    if location:
        q = q.filter(Item.location == location)
    candidates = q.order_by(Item.created_at.desc()).limit(200).all()

    scored = []
    for it in candidates:
        it_tokens = set(tokenize(it.search_text or "").split())
        hits = len(q_tokens & it_tokens)
        if hits > 0 or category or location:
            scored.append((hits, it))
    scored.sort(key=lambda x: x[0], reverse=True)
    top = [it for _, it in scored[:limit]]

    return [{
        "id": it.id, "title": it.title, "status": it.status,
        "category": it.category, "location": it.location, "landmark": it.landmark,
    } for it in top]
