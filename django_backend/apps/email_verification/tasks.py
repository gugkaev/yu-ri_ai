from celery import shared_task
from django.core.mail import send_mail
from django.conf import settings
import logging

logger = logging.getLogger("apps.email_verification")


@shared_task(name="email_verification.send_verification_code_email")
def send_verification_code_email_task(email: str, code: str):

    message = f"""
    Здравствуйте!

    Ваш код подтверждения для завершения регистрации: {code}

    Код действителен в течение короткого времени. Если вы не регистрировались, проигнорируйте это письмо.
    """

    try:
        send_mail(
            subject="Код подтверждения email",
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[email],
            fail_silently=False,
        )
        logger.info(f"Verification email sent to {email}")
        return True
    except Exception as e:
        logger.exception(f"Failed to send verification email to {email}: {e}")

        raise
