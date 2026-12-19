"""Create a staff account without exposing credentials on the command line."""

import argparse
from getpass import getpass

from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import select

from app.db import SessionLocal
from app.models import User
from app.security import hash_password


def main():
    parser = argparse.ArgumentParser(description="Создать служебную учётную запись")
    parser.add_argument("role", choices=("organizer", "reviewer"))
    parser.add_argument("email")
    parser.add_argument("full_name")
    args = parser.parse_args()
    try:
        email = TypeAdapter(EmailStr).validate_python(args.email).lower()
    except ValidationError:
        parser.error("Укажите допустимый email")
    full_name = args.full_name.strip()
    if not 1 <= len(full_name) <= 150:
        parser.error("Укажите имя длиной от 1 до 150 символов")
    password = getpass("Пароль: ")
    if len(password) < 8 or len(password.encode("utf-8")) > 72:
        parser.error("Пароль должен содержать не менее 8 символов и занимать до 72 байт")
    if getpass("Повторите пароль: ") != password:
        parser.error("Пароли не совпадают")
    with SessionLocal.begin() as db:
        if db.scalar(select(User.id).where(User.email == email)):
            parser.error("Этот адрес уже зарегистрирован")
        db.add(User(email=email, full_name=full_name, role=args.role, password_hash=hash_password(password)))
    print("Учётная запись создана.")


if __name__ == "__main__":
    main()
