"""Photo + text -> report draft, for the chatbot.

A user sends one chat message with a photo (already uploaded through
/api/upload) and some text. The existing OpenAI model looks at both and
returns structured JSON; this module then checks every value in code before
it reaches the draft:

* district / landmark / date are only kept if the user's own words say them
  (the model is told this too, but the code enforces it);
* category must be one of our categories, status LOST or FOUND;
* a photo showing an ID/passport/bank-card number or a close-up face is
  deleted and never attached.

Nothing here saves a report. The draft is shown to the user as a summary
card, and only the user's Submit button saves it, through POST /api/items
(the same endpoint and validation as the report form).

Bot messages are returned as i18n keys (frontend/src/services/i18n.js) plus
the detected language; the English text below is only the fallback stored
in chat history.
"""
import base64
import json
import logging
import os
import re
from datetime import date

from app.image_storage import UPLOAD_DIR, is_cloudinary_configured
from app.llm_chat import MODEL, LLMUnavailableError, _get_client, is_llm_available
from app.nlp.intent import detect_action, detect_category, detect_date, detect_location
from app.nlp.language import detect_language
from app.rwanda_data import CATEGORIES

logger = logging.getLogger("mizero.photo_report")

PHOTO_ASK = "PHOTO_ASK"
PHOTO_REVIEW = "PHOTO_REVIEW"
PHOTO_STEPS = (PHOTO_ASK, PHOTO_REVIEW)

# Asked in this order, one at a time. description is composed, never asked.
REQUIRED_FIELDS = ["status", "category", "title", "location", "date_occurred"]
ASK_KEYS = {
    "status": "photo_ask_status",
    "category": "photo_ask_category",
    "title": "photo_ask_title",
    "location": "photo_ask_location",
    "date_occurred": "photo_ask_date",
    "photo": "photo_ask_new_photo",
}
EN = {  # fallback text for chat history; the UI shows the translated i18n key
    "photo_ask_status": "Did you lose this item, or did you find it?",
    "photo_ask_category": "What kind of item is it? For example: Smartphone, Wallet, Backpack, Keys.",
    "photo_ask_title": "Give the item a short name, for example \"Black Samsung phone\".",
    "photo_ask_location": "In which district did this happen? For example Gasabo, Nyarugenge or Musanze.",
    "photo_ask_date": "On what day did this happen? You can say today, yesterday, or a date like 2026-12-05.",
    "photo_ask_new_photo": "Please send another photo of the item, without any card numbers or faces.",
    "photo_review": "Here is the report I prepared from your photo and message. Check it, then press Submit or Edit.",
    "photo_review_reminder": "Your report is ready in the card above. Press Submit to save it, or Edit to change something.",
    "photo_privacy_document": "This photo seems to show an ID, passport or bank card number. For your safety I did not keep it. Please send another photo that doesn't show the number.",
    "photo_privacy_face": "This photo seems to show a close-up of someone's face. For privacy I did not keep it. Please send another photo of just the item.",
    "photo_unavailable": "I can't read photos right now. Please describe the item in words instead.",
}

ALLOWED_EXT = ("jpg", "jpeg", "png", "webp", "gif")
_LOCAL_RE = re.compile(r"^/uploads/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(%s)$" % "|".join(ALLOWED_EXT))
_HASH_RE = re.compile(r"^[0-9a-f]{16}$")  # dHash from app/matching/image.py


# --- upload checks ---------------------------------------------------------

def _cloudinary_re():
    cloud = os.getenv("CLOUDINARY_CLOUD_NAME")
    if not cloud:
        return None
    return re.compile(
        r"^https://res\.cloudinary\.com/%s/image/upload/(v\d+/)?mizero/[A-Za-z0-9_-]+\.(%s)$"
        % (re.escape(cloud), "|".join(ALLOWED_EXT))
    )


def is_our_upload(url: str | None) -> bool:
    """Only the two shapes /api/upload returns (app/image_storage.py): a local
    /uploads/<uuid>.<ext> path, or this account's Cloudinary mizero/ folder."""
    if not url or len(url) > 500:
        return False
    if _LOCAL_RE.match(url):
        return True
    pattern = _cloudinary_re()
    return bool(pattern and pattern.match(url))


def is_valid_hash(value: str | None) -> bool:
    return value is None or bool(_HASH_RE.match(value))


def _local_path(url: str) -> str:
    return os.path.join(UPLOAD_DIR, url.rsplit("/", 1)[-1])


def delete_upload(url: str) -> None:
    """Best effort: removes a rejected photo from wherever /api/upload put it."""
    try:
        if url.startswith("/uploads/"):
            path = _local_path(url)
            if os.path.exists(path):
                os.remove(path)
        elif is_cloudinary_configured():
            import cloudinary.uploader
            from app.image_storage import _configure_once
            _configure_once()
            public_id = re.sub(r"^.*/image/upload/(v\d+/)?", "", url).rsplit(".", 1)[0]
            cloudinary.uploader.destroy(public_id, resource_type="image")
    except Exception as e:  # never let cleanup break the chat
        logger.warning("Could not delete rejected chat photo %s: %s", url, e)


def _image_for_model(url: str) -> str:
    """OpenAI can fetch a public Cloudinary URL itself; a local /uploads file
    isn't reachable from OpenAI, so it is sent inline as a data URL."""
    if not url.startswith("/uploads/"):
        return url
    ext = url.rsplit(".", 1)[-1].lower()
    mime = "image/jpeg" if ext in ("jpg", "jpeg") else f"image/{ext}"
    with open(_local_path(url), "rb") as f:
        return f"data:{mime};base64,{base64.b64encode(f.read()).decode()}"


# --- model call ------------------------------------------------------------

def _system_prompt(today: date) -> str:
    return (
        "You help people in Rwanda report lost or found items. Look at the photo and the user's "
        "message and return ONLY a JSON object with these keys:\n"
        '{"status": "LOST"|"FOUND"|null, "category": one of the categories or null, '
        '"title": short item name or null, "colour": string or null, "brand": string or null, '
        '"features": distinguishing features visible or described, or null, '
        '"district": district name or null, "landmark": sector or landmark or null, '
        '"date": "YYYY-MM-DD" or null, "date_text": the exact words from the message that gave the date, or null, '
        '"confidence": {each field above: number 0..1}, '
        '"privacy": {"document_number_visible": bool, "face_closeup": bool}}\n'
        f"Today's date is {today.isoformat()}. Convert words like 'yesterday', 'ejo', 'hier' using it.\n"
        f"Categories: {', '.join(CATEGORIES)}.\n"
        "Rules: status, district, landmark and date must come from the user's message, never from the "
        "photo or your guesses. If the message does not say them, use null. Never invent a district or date. "
        "Set document_number_visible true if a bank card, ID card or passport number is readable in the photo. "
        "Set face_closeup true if the photo is a clear close-up of a person's face. "
        "You only extract; you never submit anything."
    )


def _call_model(text: str, image_url: str, today: date) -> dict:
    """The single OpenAI call. Tests replace this function."""
    if not is_llm_available():
        raise LLMUnavailableError("no OpenAI key")
    try:
        response = _get_client().chat.completions.create(
            model=MODEL,
            max_tokens=500,
            temperature=0,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": _system_prompt(today)},
                {"role": "user", "content": [
                    {"type": "text", "text": text or "(no text, photo only)"},
                    {"type": "image_url", "image_url": {"url": _image_for_model(image_url), "detail": "low"}},
                ]},
            ],
        )
        return json.loads(response.choices[0].message.content or "{}")
    except LLMUnavailableError:
        raise
    except Exception as e:
        logger.warning("Photo extraction failed: %s", e)
        raise LLMUnavailableError(str(e)) from e


# --- turning model output into a checked draft -----------------------------

def _clean(value) -> str | None:
    if value is None:
        return None
    value = str(value).strip()
    return value or None


def _mentioned(phrase: str | None, corpus: str) -> bool:
    return bool(phrase) and phrase.strip().lower() in corpus.lower()


_LOST_RE = re.compile(r"\b(lost|nataye|natakaje|yatakaye|perdu|perdue|j'ai perdu)\b")
_FOUND_RE = re.compile(r"\b(found|nabonye|natoraguye|trouvé|trouve|trouvée)\b")


def status_from_text(text: str) -> str | None:
    """LOST/FOUND from the user's words: the existing NLU cues first, then a
    few extra en/rw/fr verbs it doesn't cover (e.g. 'nataye')."""
    low = (text or "").lower()
    action, _ = detect_action(low)
    if action in ("lost", "found"):
        return action.upper()
    lost, found = _LOST_RE.search(low), _FOUND_RE.search(low)
    if lost and not found:
        return "LOST"
    if found and not lost:
        return "FOUND"
    return None


def build_draft(extracted: dict, corpus: str, today: date) -> dict:
    """Applies the code-level rules to the model's JSON. `corpus` is
    everything the user has typed in this chat (the only allowed source for
    place and date)."""
    draft: dict = {}
    conf = extracted.get("confidence") or {}

    status = (_clean(extracted.get("status")) or "").upper()
    if status in ("LOST", "FOUND"):
        draft["status"] = status
    elif status_from_text(corpus):
        draft["status"] = status_from_text(corpus)

    category = _clean(extracted.get("category"))
    match = next((c for c in CATEGORIES if category and c.lower() == category.lower()), None)
    if match:
        draft["category"] = match

    for key, field in (("title", "title"), ("colour", "color"), ("brand", "brand"), ("features", "features")):
        value = _clean(extracted.get(key))
        if value:
            draft[field] = value[:200]

    # Place: only what the user's own words name, resolved with our own
    # district/sector data (never the model's geography).
    district, sector, _ = detect_location(corpus)
    if district:
        draft["location"] = district
        landmark = _clean(extracted.get("landmark"))
        if landmark and _mentioned(landmark, corpus):
            draft["landmark"] = landmark[:200]
        elif sector:
            draft["landmark"] = sector

    # Date: the model's conversion is accepted only if the words it used are
    # in the message; otherwise fall back to our own today/yesterday parser.
    model_date, date_text = _clean(extracted.get("date")), _clean(extracted.get("date_text"))
    accepted = None
    if model_date and _mentioned(date_text, corpus):
        try:
            parsed = date.fromisoformat(model_date)
            if parsed <= today:
                accepted = parsed.isoformat()
        except ValueError:
            pass
    if not accepted:
        accepted, _ = detect_date(corpus.lower())
    if accepted:
        draft["date_occurred"] = accepted

    draft["_confidence"] = {
        f: round(float(conf.get(k, 0) or 0), 2)
        for f, k in (("status", "status"), ("category", "category"), ("title", "title"), ("color", "colour"),
                     ("brand", "brand"), ("features", "features"), ("location", "district"),
                     ("landmark", "landmark"), ("date_occurred", "date"))
        if f in draft
    }
    return draft


def privacy_problem(extracted: dict) -> str | None:
    p = extracted.get("privacy") or {}
    if p.get("document_number_visible"):
        return "photo_privacy_document"
    if p.get("face_closeup"):
        return "photo_privacy_face"
    return None


def compose_description(draft: dict, user_text: str) -> str:
    parts = [user_text.strip()] if user_text and user_text.strip() else []
    for label, key in (("Colour", "color"), ("Brand", "brand"), ("Features", "features")):
        if draft.get(key):
            parts.append(f"{label}: {draft[key]}.")
    return " ".join(parts) or draft.get("title") or ""


def next_missing(draft: dict) -> str | None:
    return next((f for f in REQUIRED_FIELDS if not draft.get(f)), None)


def apply_answer(field: str, answer: str, draft: dict) -> dict:
    """Fills one asked-for field from the user's reply, using the same
    deterministic parsers as the rule-based chat."""
    text = (answer or "").strip()
    low = text.lower()
    draft = dict(draft)
    if field == "status":
        draft["status"] = status_from_text(text) or draft.get("status")
    elif field == "category":
        exact = next((c for c in CATEGORIES if c.lower() == low), None)
        draft["category"] = exact or detect_category(low)[0] or draft.get("category")
    elif field == "title":
        if text:
            draft["title"] = text[:200]
    elif field == "location":
        district, sector, _ = detect_location(text)
        if district:
            draft["location"] = district
            if sector and not draft.get("landmark"):
                draft["landmark"] = sector
    elif field == "date_occurred":
        parsed, _ = detect_date(low)
        if parsed and date.fromisoformat(parsed) <= date.today():
            draft["date_occurred"] = parsed
    return {k: v for k, v in draft.items() if v is not None}


def public_draft(draft: dict) -> dict:
    """What the summary card shows / submits (no internal _ keys)."""
    keys = ("status", "category", "title", "description", "color", "brand", "features",
            "location", "landmark", "date_occurred", "image_url", "image_hash")
    out = {k: draft.get(k) for k in keys}
    out["confidence"] = draft.get("_confidence", {})
    return out


def language_of(text: str, fallback: str | None) -> str:
    if text and len(text.split()) >= 3:
        lang, _ = detect_language(text)
        return lang
    return fallback if fallback in ("en", "rw", "fr") else "en"
