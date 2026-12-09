from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.database import get_db
from app.models.chess_models import UserModel
from app.schemas.auth import AuthResponse, LoginRequest, RegisterRequest, UserResponse
from app.services.auth_service import (
    InvalidCredentialsError,
    InvalidTokenError,
    UsernameTakenError,
    authenticate_user,
    create_access_token,
    decode_access_token,
    get_user_by_id,
    register_user,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])

_bearer_scheme = HTTPBearer(auto_error=False)
DbDep = Annotated[Session, Depends(get_db)]
CredentialsDep = Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer_scheme)]


def get_optional_user(db: DbDep, credentials: CredentialsDep) -> UserModel | None:
    """Return authenticated user if valid Bearer token is present, else None."""
    if credentials is None:
        return None
    settings = get_settings()
    try:
        user_id = decode_access_token(credentials.credentials, secret_key=settings.jwt_secret_key)
    except InvalidTokenError:
        return None
    return get_user_by_id(db, user_id)


def get_current_user(db: DbDep, credentials: CredentialsDep) -> UserModel:
    """Require a valid Bearer token and return the authenticated user."""
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )
    settings = get_settings()
    try:
        user_id = decode_access_token(credentials.credentials, secret_key=settings.jwt_secret_key)
    except InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
        ) from exc

    user = get_user_by_id(db, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found.",
        )
    return user


CurrentUserDep = Annotated[UserModel, Depends(get_current_user)]


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: DbDep) -> AuthResponse:
    """Register a new user and return an access token."""
    try:
        user = register_user(db, payload.username, payload.password)
    except UsernameTakenError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

    settings = get_settings()
    token = create_access_token(
        user.id,
        secret_key=settings.jwt_secret_key,
        expire_minutes=settings.jwt_expire_minutes,
    )
    return AuthResponse(
        access_token=token,
        user=UserResponse(id=user.id, username=user.username),
    )


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: DbDep) -> AuthResponse:
    """Authenticate user credentials and return an access token."""
    try:
        user = authenticate_user(db, payload.username, payload.password)
    except InvalidCredentialsError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc

    settings = get_settings()
    token = create_access_token(
        user.id,
        secret_key=settings.jwt_secret_key,
        expire_minutes=settings.jwt_expire_minutes,
    )
    return AuthResponse(
        access_token=token,
        user=UserResponse(id=user.id, username=user.username),
    )


@router.get("/me", response_model=UserResponse)
def me(current_user: CurrentUserDep) -> UserResponse:
    """Return the currently authenticated user's profile."""
    return UserResponse(id=current_user.id, username=current_user.username)
