from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, Notification, Match, Item
from app.deps import get_current_user

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


@router.get("")
def list_notifications(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = db.query(Notification).filter(Notification.user_id == user.id).order_by(
        Notification.created_at.desc()
    ).all()
    return [{
        "id": n.id, "title": n.title, "message": n.message, "read_status": n.read_status,
        "match_id": n.match_id, "created_at": n.created_at,
        # The reader's own report in that match (for "Delete this report").
        "item": _my_item(db, n.match_id, user),
    } for n in rows]


def _my_item(db: Session, match_id, user: User):
    if not match_id:
        return None
    m = db.query(Match).filter(Match.id == match_id).first()
    if not m or m.status == "closed":
        return None
    item = db.query(Item).filter(Item.id.in_([m.lost_item_id, m.found_item_id]), Item.user_id == user.id).first()
    return {"id": item.id, "title": item.title, "status": item.status} if item else None


@router.delete("/{notification_id}")
def dismiss(notification_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Removes just this notification; the report and match are untouched."""
    n = db.query(Notification).filter(Notification.id == notification_id).first()
    if not n or n.user_id != user.id:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(n)
    db.commit()
    return {"id": notification_id, "dismissed": True}


@router.put("/{notification_id}/read")
def mark_read(notification_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    n = db.query(Notification).filter(Notification.id == notification_id).first()
    if not n or n.user_id != user.id:
        raise HTTPException(status_code=404, detail="Not found")
    n.read_status = True
    db.commit()
    return {"id": n.id, "read_status": True}
