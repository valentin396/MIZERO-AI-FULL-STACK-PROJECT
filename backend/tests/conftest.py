"""Test setup: a throwaway SQLite database, no real OpenAI or Cloudinary.

Environment variables are set before the app is imported; python-dotenv
does not override variables that are already set, so backend/.env is
ignored for these keys.
"""
import os
import tempfile

_DB_FILE = os.path.join(tempfile.mkdtemp(prefix="mizero-tests-"), "test.db")
os.environ["DATABASE_URL"] = f"sqlite:///{_DB_FILE}"
os.environ["OPENAI_API_KEY"] = ""
os.environ["CLOUDINARY_CLOUD_NAME"] = "testcloud"
os.environ["CLOUDINARY_API_KEY"] = ""
os.environ["CLOUDINARY_API_SECRET"] = ""

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402

from app.main import app  # noqa: E402
from app.database import Base, get_db  # noqa: E402
from app.deps import get_current_user  # noqa: E402
from app.models import User  # noqa: E402

engine = create_engine(f"sqlite:///{_DB_FILE}", connect_args={"check_same_thread": False})
TestSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base.metadata.create_all(bind=engine)


@pytest.fixture()
def db():
    session = TestSession()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def client(db):
    user = db.query(User).filter(User.email == "tester@mizero.rw").first()
    if not user:
        user = User(name="Test User", email="tester@mizero.rw", phone="0788123456", password_hash="x", role="user")
        db.add(user)
        db.commit()
        db.refresh(user)

    def _db():
        s = TestSession()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_current_user] = lambda: user
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
