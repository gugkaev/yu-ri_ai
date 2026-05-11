from rest_framework import viewsets, status, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from django.contrib.auth import get_user_model
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import OrderingFilter, SearchFilter
from drf_spectacular.utils import extend_schema, extend_schema_view

from .models import User
from .serializers import (
    UserCreateSerializer,
    LoginSerializer,
    TokenPairSerializer,
    ChangePasswordSerializer,
    UserListSerializer,
)
from .services import register_user, login_user, refresh_access_token

User = get_user_model()


class IsAdminUser(permissions.BasePermission):

    def has_permission(self, request, view):
        return request.user and request.user.is_authenticated and request.user.is_staff


@extend_schema_view(
    list=extend_schema(
        tags=["Users"],
        summary="Список пользователей",
        description="Получить список всех пользователей (только для администраторов)",
    ),
    create=extend_schema(
        tags=["Users"],
        summary="Создать пользователя",
        description="Создать нового пользователя (только для администраторов)",
    ),
    retrieve=extend_schema(
        tags=["Users"],
        summary="Получить пользователя",
        description="Получить информацию о конкретном пользователе",
    ),
    update=extend_schema(
        tags=["Users"],
        summary="Обновить пользователя",
        description="Полное обновление данных пользователя",
    ),
    partial_update=extend_schema(
        tags=["Users"],
        summary="Частично обновить пользователя",
        description="Частичное обновление данных пользователя",
    ),
    destroy=extend_schema(
        tags=["Users"],
        summary="Удалить пользователя",
        description="Удалить пользователя из системы",
    ),
)
class UserViewSet(viewsets.ModelViewSet):
    """
    ViewSet для управления пользователями

    Доступно только администраторам

    Endpoints:
    - GET /api/users/ - список всех пользователей
    - POST /api/users/ - создание нового пользователя (админом)
    - GET /api/users/{id}/ - детали пользователя
    - PUT /api/users/{id}/ - обновление пользователя
    - PATCH /api/users/{id}/ - частичное обновление пользователя
    - DELETE /api/users/{id}/ - удаление пользователя
    """

    queryset = User.objects.all().order_by("-last_login")
    serializer_class = UserCreateSerializer
    permission_classes = [IsAuthenticated, IsAdminUser]
    filter_backends = [DjangoFilterBackend, OrderingFilter, SearchFilter]
    ordering_fields = ["last_login", "username", "email"]
    ordering = ["-last_login"]
    search_fields = ["username", "email"]

    def get_serializer_class(self):

        if self.action == "list":
            return UserListSerializer
        return UserCreateSerializer

    def get_permissions(self):

        if self.action in ["list", "create"]:

            permission_classes = [IsAuthenticated, IsAdminUser]
        else:

            permission_classes = [IsAuthenticated]
        return [permission() for permission in permission_classes]

    def get_queryset(self):

        if getattr(self, "swagger_fake_view", False):
            return User.objects.none()

        queryset = super().get_queryset()

        is_active = self.request.query_params.get("is_active")
        if is_active is not None:
            queryset = queryset.filter(is_active=is_active.lower() == "true")

        return queryset

    @extend_schema(
        tags=["Users"],
        summary="Профиль текущего пользователя",
        description="Получение и обновление данных авторизованного пользователя. Поддерживает GET, PUT и PATCH методы.",
    )
    @action(detail=False, methods=["get", "put", "patch"], permission_classes=[IsAuthenticated])
    def me(self, request):

        if request.method == "GET":
            serializer = self.get_serializer(request.user)
            return Response(serializer.data)

        elif request.method in ["PUT", "PATCH"]:
            partial = request.method == "PATCH"
            serializer = self.get_serializer(request.user, data=request.data, partial=partial)
            if serializer.is_valid():
                serializer.save()
                return Response(serializer.data)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        else:
            return Response(status=status.HTTP_405_METHOD_NOT_ALLOWED)

    @extend_schema(
        tags=["Users"],
        summary="Смена пароля",
        description="Изменение пароля для авторизованного пользователя. Требует старый пароль для подтверждения.",
        request=ChangePasswordSerializer,
    )
    @action(detail=False, methods=["post", "put"], permission_classes=[IsAuthenticated])
    def change_password(self, request):

        serializer = ChangePasswordSerializer(data=request.data)
        if serializer.is_valid():
            old_password = serializer.validated_data["old_password"]
            new_password = serializer.validated_data["new_password"]

            if not request.user.check_password(old_password):
                return Response(
                    {"old_password": ["Неверный пароль"]}, status=status.HTTP_400_BAD_REQUEST
                )

            request.user.set_password(new_password)
            request.user.save()

            return Response({"message": "Пароль успешно изменен"})

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
