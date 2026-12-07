FROM node:24-bookworm-slim AS build-web
WORKDIR /workspace
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig*.json vite.config.ts index.html ./
COPY src/ src/
COPY public/ public/
RUN npm run build

FROM nginx:stable-alpine AS web
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build-web /workspace/dist/ /usr/share/nginx/html/

FROM python:3.14-slim AS migrate
WORKDIR /workspace
COPY requirements.txt .
RUN python -m pip install --no-cache-dir -r requirements.txt
COPY app/ app/
COPY migrations/ migrations/
COPY alembic.ini .
CMD ["python", "-m", "alembic", "upgrade", "head"]
