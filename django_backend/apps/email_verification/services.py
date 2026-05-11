from rest_framework.exceptions import ValidationError
from django.utils import timezone
from apps.users.models import User
from apps.email_verification.models import EmailVerificationCode


def resend_verification_code(email: str):

    from django.utils.crypto import get_random_string
    from django.utils import timezone
    from datetime import timedelta
    from apps.email_verification.tasks import send_verification_code_email_task

    try:
        user = User.objects.get(email=email.lower().strip())
    except User.DoesNotExist:
        raise ValidationError({"detail": "Пользователь не найден"})

    if user.is_verified:
        raise ValidationError({"detail": "Email уже подтверждён"})

    EmailVerificationCode.objects.filter(user=user, is_used=False).delete()

    code = get_random_string(6, allowed_chars="0123456789")
    expires = timezone.now() + timedelta(minutes=15)
    EmailVerificationCode.objects.create(user=user, code=code, expires_at=expires)

    try:
        send_verification_code_email_task.delay(email.lower().strip(), code)
    except Exception:
        pass

    return {"message": "Новый код подтверждения отправлен на вашу почту."}


def verify_email_code(email: str, code: str):

    try:
        user = User.objects.get(email=email)
    except User.DoesNotExist:
        raise ValidationError({"detail": "Пользователь не найден"})

    ev = (
        EmailVerificationCode.objects.filter(user=user, code=code, is_used=False)
        .order_by("-created_at")
        .first()
    )
    if not ev:
        raise ValidationError({"detail": "Неверный код подтверждения"})

    if ev.expires_at and ev.expires_at < timezone.now():
        raise ValidationError({"detail": "Код истёк"})

    ev.is_used = True
    ev.save(update_fields=["is_used"])

    user.is_verified = True
    user.save(update_fields=["is_verified"])

    from rest_framework_simplejwt.tokens import RefreshToken

    refresh = RefreshToken.for_user(user)
    refresh["sub"] = user.email
    access = refresh.access_token
    access["sub"] = user.email

    return {
        "message": "Email успешно подтвержден!",
        "access_token": str(access),
        "refresh_token": str(refresh),
        "token_type": "bearer",
        "user": {
            "id": str(user.id),
            "username": user.username,
            "email": user.email,
            "isEmailVerified": True,
        },
    }
