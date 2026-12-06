# Thesis Conference

Стек БД: PostgreSQL + SQLAlchemy 2.0 + Alembic.

## Как развернуть БД у себя

1. Клонируем репозиторий:

    git clone https://github.com/Bavtyta/thesis-conference
    cd thesis-conference

2. Создаём и активируем виртуальное окружение (Windows):

    python -m venv .venv
    .\.venv\Scripts\Activate.ps1

3. Устанавливаем зависимости:

    python -m pip install -r requirements.txt

4. Создаём в PostgreSQL пустую БД thesis_conference.

5. Копируем .env.example в .env и указываем свои данные для подключения к БД.

6. Запускаем миграцию:

    alembic upgrade head

После этого все таблицы должны появиться в БД.

Проверить текущую миграцию:

    alembic current

Если нужно откатить миграцию:

    alembic downgrade base

При откате таблицы все данные удаляются.

.env в гит не заливать, для этого есть .env.example.
