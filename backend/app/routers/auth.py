from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import (
    User, Item, Match, Notification, ChatSession, ChatMessage, ChatVerification,
    OwnershipVerification, Conversation, Message,
)
from pydantic import BaseModel
from app.schemas import UserRegister, UserLogin, UserOut, TokenOut
from app.auth.jwt import hash_password, verify_password, create_access_token
from app.deps import get_current_user

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=UserOut, status_code=201)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=409, detail="An account with that email already exists.")

    user = User(
        name=payload.name,
        email=payload.email,
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role="user",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=TokenOut)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect email or password.")

    token = create_access_token({"user_id": user.id})
    return TokenOut(access_token=token, user=user)


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return current_user


class DeleteAccountIn(BaseModel):
    password: str


@router.delete("/me", status_code=204)
def delete_my_account(
    payload: DeleteAccountIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Permanently delete the signed-in user's account and everything tied to
    it (reports, matches, chats, notifications). Needed for the Play Store and
    App Store account-deletion rules. Asks for the password again so a stolen
    token alone cannot erase an account."""
    if current_user.role == "admin":
        raise HTTPException(status_code=403, detail="Admin accounts cannot be deleted here.")
    if not verify_password(payload.password, current_user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect password.")

    uid = current_user.id
    # include soft-deleted reports too: they still belong to this user
    item_ids = [
        i for (i,) in db.query(Item.id).filter(Item.user_id == uid)
        .execution_options(include_deleted=True).all()
    ]
    match_ids = []
    if item_ids:
        match_ids = [
            m for (m,) in db.query(Match.id).filter(
                (Match.lost_item_id.in_(item_ids)) | (Match.found_item_id.in_(item_ids))
            ).all()
        ]
    conv_ids = [
        c for (c,) in db.query(Conversation.id).filter(
            (Conversation.match_id.in_(match_ids)) | (Conversation.owner_id == uid) | (Conversation.finder_id == uid)
        ).all()
    ] if match_ids else [
        c for (c,) in db.query(Conversation.id).filter(
            (Conversation.owner_id == uid) | (Conversation.finder_id == uid)
        ).all()
    ]
    if conv_ids:
        db.query(Message).filter(Message.conversation_id.in_(conv_ids)).delete(synchronize_session=False)
        db.query(Conversation).filter(Conversation.id.in_(conv_ids)).delete(synchronize_session=False)
    db.query(Message).filter(Message.sender_id == uid).delete(synchronize_session=False)

    session_ids = [s for (s,) in db.query(ChatSession.id).filter(ChatSession.user_id == uid).all()]
    if session_ids:
        db.query(ChatMessage).filter(ChatMessage.session_id.in_(session_ids)).delete(synchronize_session=False)
        db.query(ChatSession).filter(ChatSession.id.in_(session_ids)).delete(synchronize_session=False)
    if item_ids:
        # sessions of other users can only point at this user's items by accident; unlink them
        db.query(ChatSession).filter(ChatSession.item_id.in_(item_ids)).update(
            {ChatSession.item_id: None}, synchronize_session=False)

    if match_ids:
        db.query(ChatVerification).filter(ChatVerification.match_id.in_(match_ids)).delete(synchronize_session=False)
        db.query(OwnershipVerification).filter(OwnershipVerification.match_id.in_(match_ids)).delete(synchronize_session=False)
        db.query(Notification).filter(Notification.match_id.in_(match_ids)).delete(synchronize_session=False)
    db.query(OwnershipVerification).filter(OwnershipVerification.user_id == uid).delete(synchronize_session=False)
    db.query(Notification).filter(Notification.user_id == uid).delete(synchronize_session=False)
    if match_ids:
        db.query(Match).filter(Match.id.in_(match_ids)).delete(synchronize_session=False)
    if item_ids:
        db.query(Item).filter(Item.id.in_(item_ids)).delete(synchronize_session=False)
    db.query(User).filter(User.id == uid).delete(synchronize_session=False)
    db.commit()
    return None
