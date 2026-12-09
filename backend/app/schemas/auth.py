from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    """Request payload for registering a new user account."""

    username: str = Field(..., min_length=3, max_length=50, pattern=r"^[a-zA-Z0-9_.-]+$")
    password: str = Field(..., min_length=6, max_length=128)


class LoginRequest(BaseModel):
    """Request payload for logging in with username and password."""

    username: str = Field(..., min_length=3, max_length=50)
    password: str = Field(..., min_length=6, max_length=128)


class UserResponse(BaseModel):
    """Public user profile returned by auth endpoints."""

    id: str
    username: str


class AuthResponse(BaseModel):
    """Access token and user profile returned on register/login."""

    access_token: str
    token_type: str = "bearer"
    user: UserResponse
