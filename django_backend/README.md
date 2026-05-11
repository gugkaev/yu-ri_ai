# LawLegends Backend

Django REST API для юридического AI-ассистента с поддержкой чатов, проектов и парсинга документов.

## Технологии

- **Django 4.2** - основной фреймворк
- **Django REST Framework** - REST API
- **Django Channels** - WebSocket для real-time уведомлений
- **Celery** - асинхронная обработка документов
- **PostgreSQL** - основная база данных
- **Redis** - брокер сообщений и кэш
- **boto3** - интеграция с S3-совместимым хранилищем

## Структура приложений

### `apps/users`
Управление пользователями и аутентификация:
- Регистрация с email-верификацией (6-значный OTP)
- JWT-аутентификация (access/refresh токены)
- Rate limiting (10 запросов/час для auth endpoints)
- Профиль пользователя

### `apps/chats`
Чаты и сообщения с AI-ассистентом:
- CRUD операций для чатов
- Отправка сообщений с вложениями
- Генерация ответов через внешний AI API
- WebSocket уведомления о новых сообщениях
- Асинхронный парсинг прикрепленных документов

### `apps/projects`
Проектное хранилище документов:
- Создание проектов для группировки документов
- Загрузка файлов с автоматическим извлечением текста
- Привязка чатов к проектам
- Общий доступ к документам внутри проекта

### `apps/documents`
Обработка и парсинг документов:
- Валидация файлов по magic bytes (python-magic)
- Поддержка форматов: PDF, DOCX, PPTX, XLSX, RTF, ODT, изображения
- Извлечение текста через Unstructured API
- Автоматический OCR для сканов
- Хранение в S3-совместимом облаке или локально

### `apps/email_verification`
Email-верификация при регистрации:
- Генерация 6-значных OTP кодов (cryptographically secure)
- Отправка через Celery tasks
- Время жизни кода: 10 минут

### `apps/ai`
Интеграция с внешним AI API:
- Генерация ответов с контекстом из документов
- Семафор для ограничения параллельных запросов (3 одновременно)
- Промпты с системными инструкциями для юридической специфики
- Retry логика и обработка ошибок

## API Endpoints

**Authentication:**
- `POST /api/auth/register/` - регистрация
- `POST /api/auth/login/` - вход
- `POST /api/auth/refresh/` - обновление access токена
- `POST /api/auth/verify/` - верификация email

**Chats:**
- `GET /api/chat/` - список чатов
- `POST /api/chat/` - создать чат
- `GET /api/chat/{id}/` - информация о чате
- `POST /api/chat/{id}/send_message/` - отправить сообщение
- `POST /api/chat/{id}/generate_ai_response/` - запросить AI ответ

**Projects:**
- `GET /api/projects/` - список проектов
- `POST /api/projects/` - создать проект
- `POST /api/projects/{id}/upload/` - загрузить документ
- `GET /api/projects/{id}/documents/` - список документов проекта

**WebSocket:**
- `ws://host/ws/notifications/?token={access_token}` - real-time уведомления

## Настройка и запуск

### Переменные окружения
Скопируйте `.env.example` в `.env` и настройте:
```env
DATABASE_URL=postgresql://user:password@host:port/dbname
CELERY_BROKER_URL=redis://redis:6379/0
AI_API_URL=http://ai-service:3000
AWS_STORAGE_BUCKET_NAME=your-bucket  # опционально для S3
```

### Локальный запуск
```bash
# Установка зависимостей
pip install -r requirements.txt

# Миграции
python manage.py migrate

# Создание суперпользователя
python manage.py createsuperuser

# Запуск сервера
python manage.py runserver
```

### Docker
```bash
docker compose up -d backend postgres redis
```

### Celery Workers
Для обработки документов требуются воркеры:
```bash
# Default worker (email, notifications)
celery -A celery_app worker -Q celery --loglevel=info

# Documents worker (parsing)
celery -A celery_app worker -Q documents --loglevel=info
```

## Архитектурные особенности

**Асинхронная обработка документов:**
- Загрузка файла → HTTP 201 Created
- Парсинг в фоне через Celery
- WebSocket уведомление о завершении
- Frontend ждет события `attachment.processed` перед генерацией AI ответа

**Безопасность:**
- MIME валидация по magic bytes (предотвращает загрузку вредоносных файлов)
- Rate limiting на критичных эндпоинтах
- Криптографически стойкие OTP коды
- JWT токены с ротацией

**Real-time обновления:**
- Django Channels + Redis для WebSocket
- Отдельные группы для каждого пользователя (`user_{id}`)
- События: `chat.message`, `attachment.processed`

**Хранение файлов:**
- Локально: `./media/` (по умолчанию)
- S3-совместимое облако: через `django-storages` + `boto3`
- Поддержка Timeweb Cloud Storage, MinIO, AWS S3

## API Документация

Swagger UI доступен по адресу:
- Development: http://localhost:8000/api/docs/
- Production: https://your-domain.com/api/docs/

## Тестирование

```bash
# Все тесты
pytest

# Конкретное приложение
pytest apps/chats/tests/

# С покрытием
pytest --cov=apps --cov-report=html
```

## Мониторинг

**Логи приложений:**
```bash
docker logs lawlegends-backend
docker logs celery-worker
docker logs celery-worker-documents
```

**Celery Flower (опционально):**
```bash
celery -A celery_app flower
# http://localhost:5555
```

## Производительность

**Настройки Celery:**
- Ограничение памяти для Unstructured: `UNSTRUCTURED_PARALLEL_NUM_WORKERS=1`
- Таймауты: 600s для парсинга документов
- Prefetch multiplier: 1 (во избежание зависших задач)

**Nginx:**
- Увеличенные таймауты для AI запросов: 300s
- Proxy buffering отключен для streaming

## Требования

- Python 3.11+
- PostgreSQL 14+
- Redis 7+
- 2GB RAM минимум (4GB рекомендуется для Unstructured API)

## Лицензия

Проект разработан для курсовой работы.
