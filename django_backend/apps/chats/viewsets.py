from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from django.shortcuts import get_object_or_404
from django.db.models import Count
from django_filters.rest_framework import DjangoFilterBackend
from django_filters import FilterSet
from rest_framework.filters import OrderingFilter, SearchFilter
from drf_spectacular.utils import extend_schema, extend_schema_view
import os
from pathlib import Path
from django.core.files.storage import default_storage
import logging

logger = logging.getLogger("apps.chats")

from .models import Chat, Message, MessageAttachment
from .serializers import (
    ChatCreateSerializer,
    ChatSerializer,
    ChatWithMessagesSerializer,
    MessageCreateSerializer,
    MessageSerializer,
    MessageAttachmentSerializer,
    SendMessageSerializer,
)
from apps.documents.services import validate_file_mime_type
from .tasks import parse_message_attachment_task, parse_project_document_attachment_task
from .constants import SUPPORTED_EXTENSIONS


class ChatFilter(FilterSet):

    class Meta:
        model = Chat
        fields = ["owner"]


@extend_schema_view(
    list=extend_schema(
        tags=["Chat"],
        summary="Список чатов",
        description="Получение списка всех чатов пользователя с возможностью фильтрации и поиска",
    ),
    create=extend_schema(
        tags=["Chat"],
        summary="Создать чат",
        description="Создание нового чата. Чат автоматически привязывается к текущему пользователю",
    ),
    retrieve=extend_schema(
        tags=["Chat"],
        summary="Получить чат",
        description="Получение чата с полным списком сообщений и их вложений",
    ),
    update=extend_schema(
        tags=["Chat"],
        summary="Обновить чат",
        description="Полное обновление данных чата (например, изменение названия)",
    ),
    partial_update=extend_schema(
        tags=["Chat"],
        summary="Частично обновить чат",
        description="Частичное обновление данных чата (можно обновить только нужные поля)",
    ),
    destroy=extend_schema(
        tags=["Chat"],
        summary="Удалить чат",
        description="Полное удаление чата со всеми сообщениями и вложениями",
    ),
)
class ChatViewSet(viewsets.ModelViewSet):
    serializer_class = ChatSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, OrderingFilter, SearchFilter]
    filterset_class = ChatFilter
    ordering_fields = ["created_at", "updated_at"]
    ordering = ["-updated_at"]
    search_fields = ["title"]

    def get_queryset(self):

        if getattr(self, "swagger_fake_view", False):
            return Chat.objects.none()
        qs = (
            Chat.objects.filter(owner=self.request.user)
            .select_related("owner")
            .annotate(messages_count=Count("messages"))
            .order_by("-is_pinned", "-updated_at")
        )
        if self.action == "retrieve":
            qs = qs.prefetch_related("messages", "messages__attachments")
        return qs

    def get_serializer_class(self):

        if self.action == "create":
            return ChatCreateSerializer
        elif self.action == "retrieve":
            return ChatWithMessagesSerializer
        elif self.action == "send_message":
            return MessageCreateSerializer
        elif self.action == "messages":
            return MessageSerializer
        return ChatSerializer

    def perform_create(self, serializer):

        serializer.save(owner=self.request.user)

    def create(self, request, *args, **kwargs):

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        chat = serializer.instance
        output_serializer = ChatSerializer(chat, context=self.get_serializer_context())
        headers = self.get_success_headers(output_serializer.data)
        return Response(output_serializer.data, status=status.HTTP_201_CREATED, headers=headers)

    def retrieve(self, request, *args, **kwargs):

        instance = self.get_object()
        serializer = self.get_serializer(instance)
        return Response(serializer.data)

    @extend_schema(
        tags=["Chat"],
        summary="Закрепить / открепить чат",
        description="Переключает состояние закрепления чата. Закреплённые чаты отображаются первыми в списке.",
        responses=ChatSerializer,
    )
    @action(detail=True, methods=["post"])
    def pin(self, request, pk=None):

        chat = self.get_object()
        chat.is_pinned = not chat.is_pinned
        chat.save(update_fields=["is_pinned"])
        return Response(ChatSerializer(chat, context=self.get_serializer_context()).data)

    @extend_schema(
        tags=["Chat"],
        summary="Отправить сообщение",
        description="Отправка сообщения в чат с возможностью прикрепления файлов. Поддерживаются: PDF, DOCX, PPTX, XLSX, RTF, ODT, TXT.",
        request=SendMessageSerializer,
        responses=MessageSerializer,
    )
    @action(detail=True, methods=["post"], parser_classes=[MultiPartParser, FormParser, JSONParser])
    def send_message(self, request, pk=None):

        chat = self.get_object()

        data = request.data.copy()
        data.pop("files", None)
        serializer = self.get_serializer(data=data)
        if serializer.is_valid():
            message = serializer.save(chat=chat, sender=request.user, role=Message.MessageRole.USER)

            files = request.FILES.getlist("files", [])
            for file in files:
                is_valid, actual_mime, error_msg = validate_file_mime_type(
                    file, declared_mime=getattr(file, "content_type", None)
                )
                if not is_valid:
                    logger.warning(f"Отклонена загрузка {file.name}: {error_msg}")
                    continue

                file_extension = Path(file.name).suffix.lower()
                should_parse = file_extension in SUPPORTED_EXTENSIONS

                if chat.project:

                    from apps.projects.models import ProjectDocument

                    rel_dir = f"projects/{chat.project.id}/documents"
                    rel_path = os.path.join(rel_dir, file.name)
                    saved_path = default_storage.save(rel_path, file)

                    project_doc, created = ProjectDocument.objects.get_or_create(
                        project=chat.project,
                        file_name=file.name,
                        defaults={
                            "file_path": saved_path,
                            "file_size": file.size,
                            "mime_type": actual_mime,
                        },
                    )

                    attachment = MessageAttachment.objects.create(
                        message=message,
                        file_name=project_doc.file_name,
                        file_path=project_doc.file_path,
                        file_size=project_doc.file_size,
                        mime_type=project_doc.mime_type,
                    )

                    if should_parse:
                        parse_project_document_attachment_task.delay(
                            project_doc.id, attachment.id, lang="rus+eng"
                        )
                        logger.info(f"Отправлен на парсинг: {file.name}")

                else:

                    rel_dir = f"messages/{message.id}"
                    rel_path = os.path.join(rel_dir, file.name)
                    saved_path = default_storage.save(rel_path, file)

                    attachment = MessageAttachment.objects.create(
                        message=message,
                        file_name=file.name,
                        file_path=saved_path,
                        file_size=file.size,
                        mime_type=actual_mime,
                    )

                    if should_parse:
                        parse_message_attachment_task.delay(attachment.id, lang="rus+eng")
                        logger.info(f"Отправлен на парсинг: {file.name}")

            raw = (
                request.data.getlist("pre_parsed_doc_ids", [])
                if hasattr(request.data, "getlist")
                else request.data.get("pre_parsed_doc_ids", [])
            )
            pre_parsed_ids_raw = raw if isinstance(raw, list) else [raw]
            if pre_parsed_ids_raw:
                from apps.documents.models import UploadedDocument as UpDoc
                from asgiref.sync import async_to_sync
                from channels.layers import get_channel_layer

                for raw_id in pre_parsed_ids_raw:
                    try:
                        doc = UpDoc.objects.get(
                            pk=int(raw_id),
                            user=request.user,
                            status=UpDoc.Status.COMPLETED,
                        )
                        att = MessageAttachment.objects.create(
                            message=message,
                            file_name=doc.file_name,
                            file_path=doc.file.name,
                            file_size=doc.file_size,
                            mime_type=doc.mime_type,
                            extracted_text=doc.extracted_text,
                        )
                        logger.info(f"Linked pre-parsed doc {doc.id} → attachment {att.id}")

                        try:
                            channel_layer = get_channel_layer()
                            group_name = f"user_{request.user.id}"
                            async_to_sync(channel_layer.group_send)(
                                group_name,
                                {
                                    "type": "attachment.processed",
                                    "attachment_id": att.id,
                                    "message_id": message.id,
                                    "chat_id": chat.id,
                                    "file_name": att.file_name,
                                    "chars": len(doc.extracted_text or ""),
                                    "status": "completed",
                                },
                            )
                        except Exception as ws_exc:
                            logger.exception(
                                f"WS notify failed for pre-parsed att {att.id}: {ws_exc}"
                            )
                    except (ValueError, TypeError):
                        logger.warning(f"Invalid pre_parsed_doc_id: {raw_id}")
                    except UpDoc.DoesNotExist:
                        logger.warning(
                            f"Pre-parsed doc {raw_id} not found/completed for user {request.user.id}"
                        )

            chat.last_message_at = message.created_at
            chat.save(update_fields=["last_message_at"])

            return Response(MessageSerializer(message).data, status=status.HTTP_201_CREATED)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @extend_schema(
        tags=["Chat"],
        summary="Получить сообщения",
        description="Получение всех сообщений чата в хронологическом порядке с поддержкой пагинации",
    )
    @action(detail=True, methods=["get"])
    def messages(self, request, pk=None):

        chat = self.get_object()
        messages = chat.messages.all().order_by("created_at")

        page = self.paginate_queryset(messages)
        if page is not None:
            serializer = MessageSerializer(page, many=True)
            return self.get_paginated_response(serializer.data)

        serializer = MessageSerializer(messages, many=True)
        return Response(serializer.data)

    @extend_schema(
        tags=["Chat"],
        summary="Загрузить старые сообщения",
        description="Загружает до 50 сообщений до указанного before_id. Используется для ленивой подгрузки истории.",
    )
    @action(detail=True, methods=["get"], url_path="messages/more")
    def load_more_messages(self, request, pk=None):

        chat = self.get_object()
        try:
            before_id = int(request.query_params.get("before_id", 0))
        except (ValueError, TypeError):
            return Response(
                {"detail": "before_id должен быть числом"}, status=status.HTTP_400_BAD_REQUEST
            )

        page_size = 50
        qs = chat.messages.prefetch_related("attachments").order_by("-created_at")
        if before_id:
            qs = qs.filter(id__lt=before_id)
        msgs_plus_one = list(qs[: page_size + 1])
        has_more = len(msgs_plus_one) > page_size
        msgs = list(reversed(msgs_plus_one[:page_size]))

        return Response(
            {
                "messages": MessageSerializer(
                    msgs, many=True, context=self.get_serializer_context()
                ).data,
                "has_more": has_more,
            }
        )

    def get_throttles(self):
        from apps.users.throttling import AiResponseThrottle

        if self.action == "generate_ai_response":
            return [AiResponseThrottle()]
        return super().get_throttles()

    @extend_schema(
        tags=["Chat"],
        summary="Генерировать AI ответ",
        description="Ставит задачу генерации AI-ответа в Celery-очередь. Ответ приходит асинхронно через WebSocket (chat.message). При ошибке — chat.ai_error.",
        responses={
            202: {"description": "Задача поставлена в очередь"},
            400: {"description": "Нет сообщений пользователя"},
            429: {"description": "Слишком много запросов"},
        },
    )
    @action(detail=True, methods=["post"], url_path="messages/ai-response")
    def generate_ai_response(self, request, pk=None):

        chat = self.get_object()

        if not chat.messages.filter(role=Message.MessageRole.USER).exists():
            return Response(
                {"detail": "Нет сообщений пользователя для генерации ответа"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        regenerate_message_id = None
        if request.data:
            try:
                regen_raw = request.data.get("regenerate_message_id")
                if regen_raw is not None:
                    regenerate_message_id = int(regen_raw)
            except (ValueError, TypeError):
                pass

        interact_type = request.data.get("interact_type", "analysis")
        if interact_type not in ("analysis", "generate_doc"):
            interact_type = "analysis"
        from .tasks import generate_ai_response_task

        task = generate_ai_response_task.delay(
            chat.id, request.user.id, regenerate_message_id, interact_type
        )
        logger.info(
            f"AI задача поставлена: chat={chat.id}, task={task.id}, regen={regenerate_message_id}, type={interact_type}"
        )
        return Response({"task_id": task.id, "status": "queued"}, status=status.HTTP_202_ACCEPTED)


@extend_schema_view(
    list=extend_schema(
        tags=["Messages"],
        summary="Список сообщений",
        description="Получение списка всех сообщений с возможностью фильтрации по чату и типу отправителя",
    ),
    create=extend_schema(
        tags=["Messages"],
        summary="Создать сообщение",
        description="Создание нового сообщения в чате с возможностью прикрепления файлов",
    ),
    retrieve=extend_schema(
        tags=["Messages"],
        summary="Получить сообщение",
        description="Получение детальной информации о сообщении включая все вложения",
    ),
    update=extend_schema(
        tags=["Messages"],
        summary="Обновить сообщение",
        description="Полное обновление содержимого сообщения (доступно только автору)",
    ),
    partial_update=extend_schema(
        tags=["Messages"],
        summary="Частично обновить сообщение",
        description="Частичное обновление сообщения (например, только текст или статус)",
    ),
    destroy=extend_schema(
        tags=["Messages"],
        summary="Удалить сообщение",
        description="Удаление сообщения (доступно только автору или владельцу чата)",
    ),
)
class MessageViewSet(viewsets.ModelViewSet):
    """
    ViewSet для управления сообщениями

    list: GET /api/messages/ - список сообщений пользователя
    create: POST /api/messages/ - создать сообщение
    retrieve: GET /api/messages/{id}/ - получить сообщение
    update: PUT /api/messages/{id}/ - обновить сообщение
    partial_update: PATCH /api/messages/{id}/ - частично обновить сообщение
    destroy: DELETE /api/messages/{id}/ - удалить сообщение
    """

    serializer_class = MessageSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, OrderingFilter, SearchFilter]
    ordering_fields = ["created_at"]
    ordering = ["-created_at"]
    search_fields = ["content"]

    def get_queryset(self):

        if getattr(self, "swagger_fake_view", False):
            return Message.objects.none()
        return (
            Message.objects.filter(chat__owner=self.request.user)
            .select_related("chat", "sender")
            .prefetch_related("attachments")
        )

    def perform_create(self, serializer):

        serializer.save(sender=self.request.user)
