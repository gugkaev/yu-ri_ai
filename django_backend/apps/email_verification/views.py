from rest_framework.decorators import api_view, permission_classes, authentication_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status
from drf_spectacular.utils import extend_schema, OpenApiParameter, OpenApiExample
from drf_spectacular.types import OpenApiTypes
from .services import verify_email_code, resend_verification_code
from .serializers import VerifyEmailSerializer
from rest_framework.decorators import api_view, permission_classes, authentication_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status


@extend_schema(
    tags=["Email Verification"],
    summary="Верификация email",
    description="Подтверждает email пользователя используя код из письма. После успешной верификации пользователь может войти в систему.",
    request=VerifyEmailSerializer,
    responses={200: VerifyEmailSerializer, 400: {"description": "Ошибка верификации"}},
)
@extend_schema(
    tags=["Email Verification"],
    summary="Повторная отправка кода верификации",
    description="Отправляет новый код подтверждения на email для неверифицированного пользователя.",
    request={
        "application/json": {
            "type": "object",
            "properties": {"email": {"type": "string"}},
            "required": ["email"],
        }
    },
    responses={200: {"description": "Код отправлен"}, 400: {"description": "Ошибка"}},
)
@api_view(["POST"])
@permission_classes([AllowAny])
@authentication_classes([])
def resend_email(request):

    email = request.data.get("email", "").strip()
    if not email:
        return Response({"detail": "Поле email обязательно"}, status=status.HTTP_400_BAD_REQUEST)
    try:
        result = resend_verification_code(email)
        return Response(result, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)


@api_view(["POST"])
@permission_classes([AllowAny])
@authentication_classes([])
def verify_email(request):

    serializer = VerifyEmailSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    email = serializer.validated_data["email"]
    code = serializer.validated_data["code"]

    try:
        result = verify_email_code(email, code)
        return Response(result, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)
