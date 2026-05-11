from django.db import models


class EmailVerificationCode(models.Model):
    """Код подтверждения email (OTP), хранится отдельно в приложении email_verification."""

    user = models.ForeignKey(
        "users.User", on_delete=models.CASCADE, related_name="email_verification_codes"
    )
    code = models.CharField("Код подтверждения", max_length=10, db_index=True)
    created_at = models.DateTimeField("Создан", auto_now_add=True)
    expires_at = models.DateTimeField("Истекает", null=True, blank=True)
    attempts = models.IntegerField("Попытки", default=0)
    is_used = models.BooleanField("Использован", default=False)

    class Meta:
        db_table = "email_verification_codes"
        verbose_name = "Код подтверждения email"
        verbose_name_plural = "Коды подтверждения email"

    def __str__(self):
        return f"{self.user.email} - {self.code}"
