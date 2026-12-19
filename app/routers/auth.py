import os

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.deps import get_current_user, get_db
from app.models import User
from app.schemas.auth import (
    TokenResponse,
    UserLogin,
    UserRegister,
    UserResponse,
)
from app.security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(data: UserRegister, db: Session = Depends(get_db)):
    if len(data.password.encode("utf-8")) > 72:
        raise HTTPException(422, "Пароль должен занимать не более 72 байт")
    email = data.email.lower()
    existing = db.scalar(select(User).where(User.email == email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Пользователь с таким email уже зарегистрирован",
        )
    user = User(
        full_name=data.full_name,
        email=email,
        password_hash=hash_password(data.password),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(400, "Пользователь с таким email уже зарегистрирован") from None
    db.refresh(user)
    return user


@router.post("/login", response_model=TokenResponse)
def login(data: UserLogin, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    if user is None or not verify_password(data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверный email или пароль",
        )
    return TokenResponse(access_token=create_access_token(str(user.id)))


@router.get("/me", response_model=UserResponse)
def me(user: User = Depends(get_current_user)):
    return user


@router.post("/session", response_model=UserResponse)
def create_session(data: UserLogin, request: Request, response: Response, db: Session = Depends(get_db)):
    if request.headers.get("X-Conference-Request") != "1":
        raise HTTPException(403, "Требуется заголовок запроса")
    token = login(data, db)
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    response.set_cookie(
        "conference_session", token.access_token, httponly=True, samesite="strict",
        secure=os.getenv("COOKIE_SECURE", "false").lower() == "true", path="/api",
    )
    return user


@router.delete("/session", status_code=204)
def end_session(request: Request, response: Response):
    if request.headers.get("X-Conference-Request") != "1":
        raise HTTPException(403, "Требуется заголовок запроса")
    response.delete_cookie("conference_session", path="/api")
