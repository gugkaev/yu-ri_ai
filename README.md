# LawLegends

Платформа AI-юриста: чат с документами, OCR-парсинг, генерация и анализ правовых документов.

**Production**: https://yu-ri.ru | **API docs**: https://yu-ri.ru/api/docs/

---

## Содержание

- [LawLegends](#lawlegends)
  - [Содержание](#содержание)
  - [Стек технологий](#стек-технологий)
  - [Архитектура проекта](#архитектура-проекта)
    - [Поток запроса](#поток-запроса)
  - [Docker-сервисы](#docker-сервисы)
  - [Быстрый старт](#быстрый-старт)
  - [Переменные окружения](#переменные-окружения)
  - [Аутентификация](#аутентификация)
    - [Регистрация](#регистрация)
    - [Вход](#вход)
    - [Обновление токена](#обновление-токена)
    - [Верификация email](#верификация-email)
  - [API Reference](#api-reference)
    - [Чаты — `/api/chat/`](#чаты--apichat)
    - [Документы — `/api/files/`](#документы--apifiles)
    - [Проекты — `/api/projects/`](#проекты--apiprojects)
  - [WebSocket](#websocket)
    - [События от сервера](#события-от-сервера)
  - [Документы и OCR](#документы-и-ocr)
    - [Поток обработки](#поток-обработки)
    - [Приоритеты хранения](#приоритеты-хранения)
  - [Медиафайлы](#медиафайлы)
  - [Тесты](#тесты)

---

## Стек технологий

| Слой | Технологии |
|---|---|
| Backend | Django 4.x, Django REST Framework, Django Channels (WebSocket) |
| Очереди | Celery + Redis (два воркера: `default` и `documents`) |
| Парсинг документов | Unstructured API (self-hosted, OCR + структурированный текст) |
| AI | Внешний HTTP API (`AI_API_URL`), throttle до 3 одновременных запросов |
| База данных | PostgreSQL 16 |
| Frontend | Next.js 14, TypeScript, Tailwind CSS |
| Reverse proxy | nginx 1.27, SSL termination |
| Хранилище файлов | Локально (`./media`) или S3-совместимый бакет |
| Email | Resend (через Anymail) |
| Auth | SimpleJWT — кастомная схема с `sub` = email |

---

## Архитектура проекта

```
LawProject/
├── django_backend/
│   ├── apps/
│   │   ├── users/              # Регистрация, JWT, профиль пользователя
│   │   ├── email_verification/ # OTP-верификация (6 цифр, TTL 15 мин)
│   │   ├── chats/              # Чаты, сообщения, вложения, AI-ответы
│   │   ├── documents/          # Загрузка файлов, OCR через Unstructured API
│   │   ├── projects/           # Проекты — общий контекст документов для чатов
│   │   ├── ai/                 # HTTP-клиент к внешнему AI API
│   │   └── common/             # Миксины (FileSizeDisplayMixin и др.)
│   ├── config/
│   │   ├── settings.py         # Все настройки
│   │   ├── urls.py             # Корневые URL
│   │   ├── routing.py          # WebSocket routing (Channels)
│   │   └── asgi.py             # ASGI-приложение (uvicorn)
│   ├── tests/                  # pytest-тесты по модулям
│   ├── requirements.txt
│   └── manage.py
├── juristfrontend/             # Next.js 14 frontend
├── nginx/default.conf          # Конфигурация reverse proxy
├── media/                      # Загруженные файлы (bind-mount)
└── docker-compose.yml
```

### Поток запроса

```
Client → nginx (SSL) → uvicorn (ASGI) → Django/Channels
                                              ↓
                                  Celery task (Redis broker)
                                              ↓
                                   Unstructured API (OCR)
                                              ↓
                                   WebSocket push → Client
```

---

## Docker-сервисы

| Сервис | Образ | Порты | Назначение |
|---|---|---|---|
| `backend` | локальный build | 8000 (внутренний) | Django ASGI (uvicorn) |
| `frontend` | локальный build | 3000 (внутренний) | Next.js SSR |
| `nginx` | nginx:1.27-alpine | 80, 443 | Reverse proxy, SSL |
| `postgres` | postgres:16-alpine | 5433→5432 | База данных |
| `redis` | redis:7 | 6379 (внутренний) | Celery broker + Channels layer |
| `worker` | = backend | — | Celery worker, очередь `default` |
| `worker_documents` | = backend | — | Celery worker, очередь `documents` |
| `unstructured-api` | downloads.unstructured.io/...​:latest | 8002 (внутренний) | OCR + парсинг документов |
| `adminer` | adminer:4.8.1 | 8080 | Веб-интерфейс к БД |
| `certbot` | certbot/certbot | — | Обновление SSL-сертификатов |

---

## Быстрый старт

```bash
# 1. Клонировать репозиторий
git clone https://github.com/gugkaev/YU-RI.git
cd YU-RI

# 2. Создать файл окружения
cp django_backend/.env.example django_backend/.env
# отредактировать django_backend/.env (см. раздел ниже)

# 3. Собрать и поднять сервисы
docker compose up -d --build backend postgres redis worker worker_documents unstructured-api adminer

# 4. Применить миграции
docker compose exec backend python manage.py migrate

# 5. Создать суперпользователя (для /admin/)
docker compose exec backend python manage.py createsuperuser

# 6. Открыть Swagger
# http://localhost/api/docs/
# http://localhost:8080  — Adminer (БД)
```

> **Примечание**: `unstructured-api` при первом запуске скачивает ~3 ГБ ML-моделей. Сервис будет недоступен 2–5 минут.

---

## Переменные окружения

Файл `django_backend/.env`:

```env
# ── Обязательные ────────────────────────────────────────────────────────────

# Секретный ключ Django (сгенерировать: python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())")
SECRET_KEY=замените_на_случайную_строку

# PostgreSQL (внутри Docker — host=postgres, порт=5432)
DATABASE_URL=postgresql://postgres:password@postgres:5432/lawlegends

# Redis
REDIS_URL=redis://redis:6379/0
CHANNELS_REDIS_URL=redis://redis:6379/1   # канал для Django Channels

# Внешний AI API
AI_API_URL=http://kurbanthedeveloper.ru:3000

# Resend (email-провайдер)
RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxxxxxxxxxxxx
MAIL_FROM=noreply@yu-ri.ru

# ── Опциональные ─────────────────────────────────────────────────────────────

# S3-совместимое хранилище (если не указано — файлы хранятся в ./media)
# AWS_STORAGE_BUCKET_NAME=my-bucket
# AWS_ACCESS_KEY_ID=...
# AWS_SECRET_ACCESS_KEY=...
# AWS_S3_REGION_NAME=us-east-1
# AWS_S3_ENDPOINT_URL=https://s3.example.com    # для MinIO и аналогов
# AWS_S3_USE_SSL=True

# URL Unstructured API (по умолчанию — имя сервиса в Docker Compose)
# UNSTRUCTURED_API_URL=http://unstructured-api:8000
```

---

## Аутентификация

Используется **SimpleJWT** с кастомным `sub` (email пользователя).

Все защищённые эндпоинты требуют заголовка:

```
Authorization: Bearer <access_token>
```

### Регистрация

`POST /api/auth/register/`

```json
// Request
{
  "email": "user@example.com",
  "username": "Иван",
  "password": "securepassword123"
}

// Response 201
{
  "success": true,
  "message": "Код подтверждения отправлен на почту. Пожалуйста, проверьте вашу почту."
}
```

После регистрации на email приходит **6-значный OTP**, действителен 15 минут. Аккаунт не активен до верификации.

### Вход

`POST /api/auth/login/`

```json
// Request
{
  "email": "user@example.com",
  "password": "securepassword123"
}

// Response 200
{
  "access_token": "eyJ...",
  "refresh_token": "eyJ...",
  "token_type": "bearer",
  "user": {
    "id": "uuid",
    "username": "Иван",
    "email": "user@example.com",
    "isEmailVerified": true
  }
}
```

Если email не подтверждён — `401 {"detail": "Email не подтвержден"}`.

### Обновление токена

`POST /api/auth/refresh/`

```json
// Request
{ "refresh": "eyJ..." }

// Response 200
{
  "access_token": "eyJ...",
  "token_type": "bearer"
}
```

### Верификация email

`POST /api/email/verify/`

```json
// Request
{
  "email": "user@example.com",
  "code": "123456"
}

// Response 200
{ "message": "Email успешно подтвержден!" }
```

`POST /api/email/resend/` — повторно отправить OTP:

```json
{ "email": "user@example.com" }
```

---

## API Reference

Все эндпоинты под `/api/`. Интерактивная документация: `/api/docs/` (Swagger UI), `/api/redoc/`.

### Чаты — `/api/chat/`

Все запросы требуют аутентификации. Пользователь видит только свои чаты.

| Метод | URL | Описание |
|---|---|---|
| GET | `/api/chat/` | Список чатов (сортировка: закреплённые → по дате) |
| POST | `/api/chat/` | Создать чат |
| GET | `/api/chat/{id}/` | Чат + последние 50 сообщений |
| PATCH | `/api/chat/{id}/` | Обновить название |
| DELETE | `/api/chat/{id}/` | Удалить чат |
| POST | `/api/chat/{id}/pin/` | Закрепить / открепить |
| GET | `/api/chat/{id}/messages/` | История сообщений |
| POST | `/api/chat/{id}/send_message/` | Отправить сообщение + файлы |
| POST | `/api/chat/{id}/messages/ai-response/` | Запросить AI-ответ |

**Фильтрация и поиск для GET `/api/chat/`:**
- `?search=текст` — поиск по названию чата
- `?ordering=created_at` / `?ordering=-updated_at`
- `?project=<id>` — чаты привязанные к проекту

**Создать чат** `POST /api/chat/`:

```json
// Request (title опционален)
{ "title": "Вопрос по договору" }

// Response 201
{
  "id": 1,
  "title": "Вопрос по договору",
  "owner": 1,
  "owner_name": "Иван",
  "created_at": "2025-05-10T12:00:00Z",
  "updated_at": "2025-05-10T12:00:00Z",
  "last_message_at": null,
  "messages_count": 0,
  "is_pinned": false
}
```

**Отправить сообщение** `POST /api/chat/{id}/send_message/` (multipart/form-data):

```
content=Текст сообщения
files=file1.pdf          ← опционально, можно несколько
files=file2.docx
```

Поддерживаемые форматы вложений: `.pdf`, `.docx`, `.doc`, `.pptx`, `.ppt`, `.xlsx`, `.xls`, `.rtf`, `.odt`, `.jpg`, `.jpeg`, `.png`, `.tiff`, `.bmp`

```json
// Response 200
{
  "id": 42,
  "content": "Текст сообщения",
  "role": "user",
  "sender": 1,
  "sender_name": "Иван",
  "created_at": "2025-05-10T12:01:00Z",
  "attachments": [
    {
      "id": 7,
      "file_name": "contract.pdf",
      "file_url": "/api/media/projects/1/documents/contract.pdf",
      "file_size": 204800,
      "file_size_display": "200.0 KB",
      "mime_type": "application/pdf",
      "uploaded_at": "2025-05-10T12:01:00Z",
      "has_extracted_text": false
    }
  ]
}
```

После сохранения вложение ставится в очередь OCR (`documents`-воркер). Когда парсинг завершится — клиент получит WebSocket-событие `attachment.processed`.

### Документы — `/api/files/`

| Метод | URL | Описание |
|---|---|---|
| GET | `/api/files/` | Список документов пользователя |
| POST | `/api/files/` | Загрузить файл (OCR запускается в фоне) |
| GET | `/api/files/{id}/` | Детали документа |
| DELETE | `/api/files/{id}/` | Удалить |
| GET | `/api/files/{id}/download/` | Скачать исходный файл |
| GET | `/api/files/{id}/result/` | Статус + извлечённый текст |
| POST | `/api/files/{id}/reprocess/` | Перезапустить OCR |
| POST | `/api/files/parse/` | Загрузить и сразу поставить в очередь |
| GET | `/api/files/stats/` | Статистика по документам |

**Статусы документа:**

| Статус | Описание |
|---|---|
| `pending` | Ожидает обработки |
| `processing` | OCR в процессе |
| `completed` | Текст извлечён |
| `failed` | Ошибка парсинга |

**Загрузить файл** `POST /api/files/` (multipart/form-data):

```
file=document.pdf
lang=rus+eng          ← опционально, язык для OCR (default: rus+eng)
```

```json
// Response 201
{
  "id": 15,
  "file_name": "document.pdf",
  "file_size": 1048576,
  "mime_type": "application/pdf",
  "status": "pending",
  "pages_count": 0,
  "uploaded_at": "2025-05-10T12:00:00Z",
  "processed_at": null
}
```

**Результат OCR** `GET /api/files/{id}/result/`:

```json
{
  "id": 15,
  "file_name": "document.pdf",
  "status": "completed",
  "extracted_text": "Договор купли-продажи...",
  "pages_count": 12,
  "processing_time": 4.73,
  "processed_at": "2025-05-10T12:00:15Z"
}
```

**Фильтрация** `GET /api/files/?status=completed`

### Проекты — `/api/projects/`

Проект — контейнер для чатов с общим пулом документов. Все чаты в проекте автоматически имеют доступ к извлечённому тексту всех документов проекта, что обогащает AI-контекст.

| Метод | URL | Описание |
|---|---|---|
| GET | `/api/projects/` | Список проектов |
| POST | `/api/projects/` | Создать проект |
| GET | `/api/projects/{id}/` | Детали проекта |
| PATCH | `/api/projects/{id}/` | Обновить |
| DELETE | `/api/projects/{id}/` | Удалить |
| POST | `/api/projects/{id}/upload_document/` | Загрузить документ в проект |
| GET | `/api/projects/{id}/documents/` | Документы проекта |

**Создать проект** `POST /api/projects/`:

```json
// Request
{
  "name": "Дело №123",
  "description": "Судебный спор по договору аренды"
}

// Response 201
{
  "id": 3,
  "name": "Дело №123",
  "description": "Судебный спор по договору аренды",
  "created_at": "2025-05-10T12:00:00Z",
  "updated_at": "2025-05-10T12:00:00Z"
}
```

Создание чата в проекте — передать `project` при создании чата:

```json
{ "title": "Анализ договора", "project": 3 }
```

---

## WebSocket

Подключение (после получения `access_token`):

```
ws://<host>/ws/notifications/?token=<access_token>
```

Аутентификация через `TokenAuthMiddleware` — токен проверяется при connect. Неаутентифицированные соединения закрываются немедленно.

### События от сервера

**`document.processed`** — файл из `/api/files/` завершил OCR:
```json
{
  "type": "document.processed",
  "document_id": 15,
  "status": "completed",
  "message": "Документ обработан успешно"
}
```

**`attachment.processed`** — вложение в сообщении чата распарсено:
```json
{
  "type": "attachment.processed",
  "attachment_id": 7,
  "message_id": 42,
  "chat_id": 1,
  "file_name": "contract.pdf",
  "chars": 8432,
  "status": "completed"
}
```

**`project_document.processed`** — документ проекта обработан:
```json
{
  "type": "project_document.processed",
  "project_id": 3,
  "document_id": 5,
  "file_name": "contract.pdf",
  "chars": 8432,
  "status": "completed"
}
```

**`chat.message`** — новое сообщение от AI:
```json
{
  "type": "chat.message",
  "message": {
    "id": 43,
    "content": "По существу вашего вопроса...",
    "role": "assistant",
    "created_at": "2025-05-10T12:02:00Z",
    "attachments": []
  }
}
```

**`chat.ai_error`** — ошибка генерации AI-ответа:
```json
{
  "type": "chat.ai_error",
  "chat_id": 1,
  "error": "AI сервис недоступен"
}
```

---

## Документы и OCR

Парсинг документов выполняется через self-hosted **Unstructured API** (контейнер `unstructured-api`). Поддерживаются: PDF, DOCX, DOC, PPTX, XLSX, RTF, ODT, изображения (JPG, PNG, TIFF, BMP).

### Поток обработки

1. Клиент загружает файл через `POST /api/files/`
2. Django сохраняет файл, создаёт запись `UploadedDocument` со статусом `pending`
3. После коммита транзакции — `parse_document_task.apply_async(queue="documents")`
4. Воркер `worker_documents` берёт задачу, меняет статус → `processing`
5. Файл стримится в Unstructured API, извлечённый текст сохраняется в `extracted_text`
6. Статус → `completed` (или `failed` при ошибке)
7. Через Channels отправляется `document.processed` в группу `user_<id>`

### Приоритеты хранения

- Если `AWS_STORAGE_BUCKET_NAME` задан — файлы в S3/MinIO
- Иначе — локально в `./media/documents/YYYY/MM/DD/`

---



## Медиафайлы

Защищённый эндпоинт `GET /api/media/<path>` проверяет JWT перед отдачей файла.

- При **локальном хранилище**: nginx отдаёт через `X-Accel-Redirect` (zero-copy)
- При **S3/MinIO**: Django стримит файл из бакета через boto3

---

## Тесты

```bash
# Внутри контейнера backend
docker compose exec backend bash
cd /app
pytest tests/ -v

# Или локально (нужны DATABASE_URL и настроенное окружение)
cd django_backend
pytest tests/ -v
```

Структура тестов:

```
django_backend/tests/
├── chats/              test_chat_api.py
├── documents/          test_documents_api.py, test_tasks.py
├── email_verification/ test_email_verification_api.py
└── users/              test_auth_api.py
```

Конфигурация: `django_backend/pytest.ini`, фикстуры: `django_backend/conftest.py`.

---
