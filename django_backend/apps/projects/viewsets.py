from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.parsers import MultiPartParser, FormParser
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema, extend_schema_view
import os
from pathlib import Path
from django.core.files.storage import default_storage
import logging

from .models import Project, ProjectDocument
from .serializers import (
    ProjectSerializer,
    ProjectCreateSerializer,
    ProjectDocumentSerializer,
    ProjectDocumentUploadSerializer,
)

logger = logging.getLogger("apps.projects")


@extend_schema_view(
    list=extend_schema(tags=["Projects"], summary="Список проектов"),
    create=extend_schema(tags=["Projects"], summary="Создать проект"),
    retrieve=extend_schema(tags=["Projects"], summary="Получить проект"),
    update=extend_schema(tags=["Projects"], summary="Обновить проект"),
    partial_update=extend_schema(tags=["Projects"], summary="Частично обновить проект"),
    destroy=extend_schema(tags=["Projects"], summary="Удалить проект"),
)
class ProjectViewSet(viewsets.ModelViewSet):

    permission_classes = [IsAuthenticated]
    serializer_class = ProjectSerializer

    def get_queryset(self):

        return Project.objects.filter(owner=self.request.user).prefetch_related(
            "documents", "chats"
        )

    def get_serializer_class(self):
        if self.action == "create":
            return ProjectCreateSerializer
        return ProjectSerializer

    def perform_create(self, serializer):

        serializer.save(owner=self.request.user)

    def create(self, request, *args, **kwargs):

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        project = serializer.instance
        output_serializer = ProjectSerializer(project, context=self.get_serializer_context())
        headers = self.get_success_headers(output_serializer.data)
        return Response(output_serializer.data, status=status.HTTP_201_CREATED, headers=headers)

    @extend_schema(
        tags=["Projects"],
        summary="Загрузить документ в проект",
        request=ProjectDocumentUploadSerializer,
        responses={201: ProjectDocumentSerializer},
    )
    @action(detail=True, methods=["post"], parser_classes=[MultiPartParser, FormParser])
    def upload_document(self, request, pk=None):
        """
        POST /api/projects/{id}/upload_document/ - загрузка документа в проект

        Документ будет доступен всем чатам проекта
        """
        project = self.get_object()

        serializer = ProjectDocumentUploadSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        file = serializer.validated_data["file"]

        rel_dir = f"projects/{project.id}/documents"
        rel_path = os.path.join(rel_dir, file.name)
        saved_path = default_storage.save(rel_path, file)

        file_extension = Path(file.name).suffix.lower()
        supported_extensions = [
            ".pdf",
            ".docx",
            ".pptx",
            ".xlsx",
            ".doc",
            ".ppt",
            ".xls",
            ".rtf",
            ".odt",
            ".jpg",
            ".jpeg",
            ".png",
            ".tiff",
            ".bmp",
        ]

        extracted_text = None
        pages_count = None
        processing_time = None

        if file_extension in supported_extensions:
            try:
                from apps.documents.services import parse_document

                with default_storage.open(saved_path, "rb") as stored_file:
                    logger.info(f"Парсинг документа {file.name}")
                    text, metadata = parse_document(stored_file, file.name, lang="rus+eng")

                if text and text.strip():
                    extracted_text = text
                    pages_count = metadata.get("element_count")
                    processing_time = metadata.get("duration_seconds")
                    logger.info(f"Документ распарсен: {len(text)} символов")

            except Exception as e:
                logger.error(f"Ошибка парсинга {file.name}: {e}")

        document = ProjectDocument.objects.create(
            project=project,
            file_name=file.name,
            file_path=saved_path,
            file_size=file.size,
            mime_type=file.content_type,
            extracted_text=extracted_text,
            pages_count=pages_count,
            processing_time=processing_time,
        )

        return Response(ProjectDocumentSerializer(document).data, status=status.HTTP_201_CREATED)

    @extend_schema(
        tags=["Projects"],
        summary="Список документов проекта",
        responses={200: ProjectDocumentSerializer(many=True)},
    )
    @action(detail=True, methods=["get"])
    def documents(self, request, pk=None):

        project = self.get_object()
        documents = project.documents.all()
        serializer = ProjectDocumentSerializer(documents, many=True)
        return Response(serializer.data)

    @extend_schema(tags=["Projects"], summary="Удалить документ из проекта")
    @action(detail=True, methods=["delete"], url_path="documents/(?P<document_id>[^/.]+)")
    def delete_document(self, request, pk=None, document_id=None):

        project = self.get_object()
        document = get_object_or_404(ProjectDocument, pk=document_id, project=project)

        if document.file_path:
            try:
                default_storage.delete(document.file_path)
            except Exception as e:
                logger.error(f"Ошибка удаления файла {document.file_path}: {e}")

        document.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
