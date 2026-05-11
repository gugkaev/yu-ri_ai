from django.apps import AppConfig


class EmailVerificationConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.email_verification"
    verbose_name = "Верификация Email"
