# Thesis Conference

Сайт тезисной конференции включает кабинет участника, рецензента и организатора, публичный реестр и API на FastAPI. Данные хранятся в PostgreSQL, миграции выполняются через Alembic.

## Запуск через Docker Compose

Скопируйте `.env.example` в `.env` и заполните параметры для своего окружения. Затем выполните

```sh
docker compose up --build
```

Фронтенд доступен по адресу [http://localhost:8080](http://localhost:8080), документация API по адресу [http://localhost:8000/docs](http://localhost:8000/docs), журнал Mailpit по адресу [http://localhost:8025](http://localhost:8025).

Compose запускает PostgreSQL, миграции, API, веб-приложение и Mailpit. Данные PostgreSQL и загруженные файлы сохраняются в отдельных томах. Для остановки используйте `docker compose down`.

## Запуск без Compose

Установите Python, PostgreSQL и Node.js. Создайте виртуальное окружение и установите зависимости

```sh
python -m venv .venv
python -m pip install -r requirements.txt
python -m alembic upgrade head
python -m uvicorn app.main:app --reload
```

Перед запуском укажите параметры подключения из `.env.example`. Команды предполагают активированное виртуальное окружение.

В другом терминале запустите фронтенд

```sh
npm ci
npm run dev
```

Vite направляет запросы с префиксом `/api` на локальный API. Для отправки писем доступны параметры `SMTP_HOST`, `SMTP_PORT` и `SMTP_FROM`. По умолчанию используется локальный SMTP на порту 1025.

## API и состояние интеграции

Swagger описывает операции и схемы. Основные группы маршрутов

- `/sections` и `/abstracts` для секций, заявок, версий и истории событий.
- `/reviews` и `/organizer/abstracts` для заключений и решений.
- `/organizer/mailings` для предпросмотра, отправки и журнала рассылок.
- `/registry` для публичного списка принятых докладов.

Публичный реестр интерфейса использует API. Кабинеты пока используют демонстрационные сервисы браузера. Их подключение к API и получение файлов через сервер остаются незавершёнными. Описание интерфейса демонстрационной версии находится в [руководстве](docs/frontend-guide.md).

## Проверки

```sh
python -m unittest discover -s tests -v
npm run build
npm run lint
npm run format:check
```

Тесты проверяют переходы статусов и запись результата SMTP. Для проверки полного сценария необходимы работающие PostgreSQL и Mailpit.
