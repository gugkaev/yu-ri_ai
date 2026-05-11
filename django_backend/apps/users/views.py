from rest_framework.decorators import (
    api_view,
    permission_classes,
    authentication_classes,
    throttle_classes,
)
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status
from rest_framework.exceptions import ValidationError
from drf_spectacular.utils import extend_schema, OpenApiParameter, OpenApiExample
from drf_spectacular.types import OpenApiTypes
from rest_framework_simplejwt.tokens import AccessToken, TokenError
from .serializers import UserCreateSerializer, LoginSerializer, TokenPairSerializer, TokenSerializer
from .services import register_user, login_user, refresh_access_token
from .throttling import AuthRateThrottle


@extend_schema(
    tags=["Authentication"],
    summary="Регистрация нового пользователя",
    description="Создает нового пользователя и отправляет email с токеном верификации",
    request=UserCreateSerializer,
    responses={
        201: {
            "description": "Пользователь успешно зарегистрирован",
            "type": "object",
            "properties": {
                "message": {
                    "type": "string",
                    "example": "User registered successfully. Please check your email to verify your account.",
                }
            },
        },
        400: {"description": "Ошибка валидации или пользователь уже существует"},
    },
    examples=[
        OpenApiExample(
            "Registration Example",
            value={
                "email": "user@example.com",
                "username": "testuser",
                "password": "securepassword123",
            },
            request_only=True,
        )
    ],
)
@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def register(request):

    serializer = UserCreateSerializer(data=request.data)
    if serializer.is_valid():
        try:
            result = register_user(serializer.validated_data)
            return Response(result, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@extend_schema(
    tags=["Authentication"],
    summary="Вход в систему",
    description="Аутентификация пользователя и получение JWT токенов (access + refresh)",
    request=LoginSerializer,
    responses={
        200: TokenPairSerializer,
        401: {"description": "Неверные учетные данные"},
        400: {"description": "Email не подтвержден"},
    },
    examples=[
        OpenApiExample(
            "Login Example",
            value={"email": "user@example.com", "password": "securepassword123"},
            request_only=True,
        )
    ],
)
@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def login(request):

    serializer = LoginSerializer(data=request.data)
    if serializer.is_valid():
        try:
            result = login_user(serializer.validated_data)
            return Response(result, status=status.HTTP_200_OK)
        except Exception as e:
            return Response({"detail": str(e)}, status=status.HTTP_401_UNAUTHORIZED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@extend_schema(
    tags=["Authentication"],
    summary="Обновление access токена",
    description="Получение нового access токена используя refresh токен",
    request={
        "application/json": {
            "type": "object",
            "properties": {"token": {"type": "string", "description": "Refresh token"}},
            "required": ["token"],
        }
    },
    responses={200: TokenSerializer, 401: {"description": "Недействительный refresh токен"}},
    examples=[
        OpenApiExample(
            "Refresh Token Example",
            value={"token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."},
            request_only=True,
        )
    ],
)
@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def refresh(request):

    token = request.data.get("token")
    if not token:
        return Response({"detail": "Token is required"}, status=status.HTTP_400_BAD_REQUEST)

    try:
        result = refresh_access_token(token)
        return Response(result, status=status.HTTP_200_OK)
    except ValidationError as exc:
        return Response(exc.detail, status=status.HTTP_401_UNAUTHORIZED)
    except Exception as e:
        return Response({"detail": str(e)}, status=status.HTTP_401_UNAUTHORIZED)


@extend_schema(
    tags=["Authentication"],
    summary="Проверка JWT токена",
    description="Принимает access или refresh токен и отвечает, действителен ли он",
    request={
        "application/json": {
            "type": "object",
            "properties": {"token": {"type": "string", "description": "JWT токен"}},
            "required": ["token"],
        }
    },
    responses={
        200: {
            "type": "object",
            "properties": {"detail": {"type": "string", "example": "Token is valid"}},
        },
        401: {"description": "Недействительный или просроченный токен"},
    },
)
@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def verify(request):

    token = request.data.get("token")
    if not token:
        return Response({"detail": "Token is required"}, status=status.HTTP_400_BAD_REQUEST)

    try:
        AccessToken(token)
    except TokenError:
        return Response({"detail": "Token is invalid"}, status=status.HTTP_401_UNAUTHORIZED)

    return Response({"detail": "Token is valid"}, status=status.HTTP_200_OK)
