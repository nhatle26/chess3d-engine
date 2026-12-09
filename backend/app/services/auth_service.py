from datetime import UTC, datetime, timedelta
from uuid import uuid4

import jwt
from pwdlib import PasswordHash
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.chess_models import UserModel

_password_hasher = PasswordHash.recommended()
_JWT_ALGORITHM = "HS256"


class UsernameTakenError(Exception):
    """Raised when registering with a username that already exists."""


class InvalidCredentialsError(Exception):
    """Raised when username or password is invalid."""


class InvalidTokenError(Exception):
    """Raised when a JWT access token is invalid or expired."""


def hash_password(password: str) -> str:
    """Hash a plaintext password using Argon2."""
    return _password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    """Verify a plaintext password against its stored hash."""
    return _password_hasher.verify(password, password_hash)


def create_access_token(
    user_id: str,
    *,
    secret_key: str,
    expire_minutes: int,
) -> str:
    """Create a signed JWT token for user_id."""
    now = datetime.now(UTC)
    payload = {
        "sub": user_id,
        "iat": now,
        "exp": now + timedelta(minutes=expire_minutes),
    }
    return jwt.encode(payload, secret_key, algorithm=_JWT_ALGORITHM)


def decode_access_token(token: str, *, secret_key: str) -> str:
    """Decode and validate a JWT token, returning the subject user_id."""
    try:
        payload = jwt.decode(token, secret_key, algorithms=[_JWT_ALGORITHM])
    except jwt.PyJWTError as exc:
        raise InvalidTokenError("Invalid or expired access token.") from exc

    subject = payload.get("sub")
    if not isinstance(subject, str) or not subject:
        raise InvalidTokenError("Token missing subject.")
    return subject


def register_user(db: Session, username: str, password: str) -> UserModel:
    """Register a new user in the database."""
    normalized = username.strip()
    existing = db.scalar(select(UserModel).where(UserModel.username == normalized))
    if existing is not None:
        raise UsernameTakenError(f"Username '{normalized}' is already taken.")

    user = UserModel(
        id=str(uuid4()),
        username=normalized,
        password_hash=hash_password(password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, username: str, password: str) -> UserModel:
    """Authenticate a user by username and password."""
    normalized = username.strip()
    user = db.scalar(select(UserModel).where(UserModel.username == normalized))
    if user is None or not verify_password(password, user.password_hash):
        raise InvalidCredentialsError("Invalid username or password.")
    return user


def get_user_by_id(db: Session, user_id: str) -> UserModel | None:
    """Fetch a user by ID, or None if not found."""
    return db.get(UserModel, user_id)
