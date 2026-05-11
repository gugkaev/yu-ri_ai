"""Runtime security & token settings loaded from environment.

Fallbackи оставлены для dev, но в продакшене переменные ОБЯЗАТЕЛЬНЫ.
Переменные:
	SECRET_KEY  - длинная случайная hex/ base64 строка
	ALGORITHM   - алгоритм подписи JWT (HS256)
	ACCESS_TOKEN_EXPIRE_MINUTES
	REFRESH_TOKEN_EXPIRE_DAYS
"""
import os

SECRET_KEY = os.getenv("SECRET_KEY", "dev_insecure_change_me")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30"))
REFRESH_TOKEN_EXPIRE_DAYS = int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", "14"))