from rest_framework import serializers


class VerifyEmailSerializer(serializers.Serializer):
    """
    Сериализатор для валидации кода подтверждения email
    Используется в POST /email/verify/ с полями email и code
    """

    email = serializers.EmailField(required=True, help_text="Email пользователя")
    code = serializers.CharField(
        required=True, min_length=4, max_length=10, help_text="Код подтверждения из письма"
    )

    def validate_code(self, value):
        if not value or not value.strip():
            raise serializers.ValidationError("Код не может быть пустым")
        return value.strip()


class VerifyEmailResponseSerializer(serializers.Serializer):

    message = serializers.CharField(help_text="Сообщение об успешной верификации")
