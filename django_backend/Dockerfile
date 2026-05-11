FROM python:3.9-slim
# Устанавливаем curl для healthcheck
RUN apt-get update && apt-get install -y curl && rm -rf /var/lib/apt/lists/*

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

# system deps
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
       build-essential \
       libpq-dev \
       gcc \
       git \
       libjpeg-dev \
       libpng-dev \
       tesseract-ocr \
       poppler-utils \
       libmagic1 \
       libmagic-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install python deps
COPY requirements.txt /app/requirements.txt
RUN pip install --upgrade pip \
    && pip install --no-cache-dir -r /app/requirements.txt

# Copy project
COPY . /app

WORKDIR /app/django_backend

# Ensure entrypoint is executable before switching to non-root user
RUN chmod +x /app/django_backend/entrypoint.sh || true

# Create non-root user
RUN adduser --disabled-password --gecos '' appuser && chown -R appuser /app
USER appuser


# Добавляем tini для сбора зомби-процессов
USER root
RUN apt-get update && apt-get install -y tini && rm -rf /var/lib/apt/lists/*
USER appuser
ENTRYPOINT ["/usr/bin/tini", "--"]
EXPOSE 8000

# Run Gunicorn directly (no entrypoint script)
# Use gunicorn config present in repo: /app/gunicorn.conf.py
CMD ["gunicorn", "-c", "/app/gunicorn.conf.py", "config.wsgi:application"]
