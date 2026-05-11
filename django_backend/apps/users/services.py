import logging
from rest_framework.exceptions import ValidationError
from django.conf import settings
from django.utils import timezone
from django.utils.crypto import get_random_string
from datetime import timedelta
from rest_framework_simplejwt.tokens import RefreshToken, TokenError
from .models import User
from apps.email_verification.models import EmailVerificationCode
from apps.email_verification.tasks import send_verification_code_email_task

logger = logging.getLogger("apps.users")


def register_user(data: dict):

    normalized_email = data["email"].lower().strip()

    existing_user = User.objects.filter(email=normalized_email).first()

    if existing_user and existing_user.is_verified:
        raise ValidationError({"detail": "Пользователь с таким email уже существует"})

    code = get_random_string(6, allowed_chars="0123456789")
    expires = timezone.now() + timedelta(minutes=15)

    if existing_user and not existing_user.is_verified:
        existing_user.username = data["username"].strip()
        existing_user.set_password(data["password"])
        existing_user.save()
        user = existing_user
    else:
        user = User.objects.create(
            email=normalized_email,
            username=data["username"].strip(),
            is_verified=False,
        )
        user.set_password(data["password"])
        user.save()

    EmailVerificationCode.objects.filter(user=user, is_used=False).delete()

    EmailVerificationCode.objects.create(user=user, code=code, expires_at=expires)

    try:
        send_verification_code_email_task.delay(normalized_email, code)
    except Exception:
        logger.error(
            "Failed to enqueue email verification for %s — Celery might be down",
            normalized_email,
            exc_info=True,
        )
        raise ValidationError({"detail": "Не удалось отправить письмо с кодом. Попробуйте позже."})

    return {
        "success": True,
        "message": "Код подтверждения отправлен на почту. Пожалуйста, проверьте вашу почту.",
    }


def login_user(data: dict):

    normalized_email = data["email"].lower().strip()

    try:
        user = User.objects.get(email=normalized_email)
    except User.DoesNotExist:
        raise ValidationError({"detail": "Неверные учетные данные"})

    if not user.check_password(data["password"]):
        raise ValidationError({"detail": "Неверные учетные данные"})

    if not user.is_verified:
        raise ValidationError({"detail": "Email не подтвержден"})

    refresh = RefreshToken.for_user(user)
    refresh["sub"] = user.email
    access = refresh.access_token
    access["sub"] = user.email

    user_payload = {
        "id": str(user.id),
        "username": user.username,
        "email": user.email,
        "isEmailVerified": user.is_verified,
    }

    return {
        "access_token": str(access),
        "refresh_token": str(refresh),
        "token_type": "bearer",
        "user": user_payload,
    }


def refresh_access_token(refresh_token: str):

    try:
        refresh = RefreshToken(refresh_token)
    except TokenError:
        raise ValidationError({"detail": "Invalid refresh token"})

    access = refresh.access_token
    if "sub" in refresh:
        access["sub"] = refresh["sub"]

    return {"access_token": str(access), "token_type": "bearer"}
