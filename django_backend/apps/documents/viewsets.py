import posixpath
from rest_framework import viewsets, status
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from django.http import Http404, FileResponse, HttpResponse
from django.shortcuts import get_object_or_404
from django_filters.rest_framework import DjangoFilterBackend


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def serve_protected_media(request, filepath):
    """
    Проверяет JWT и отдаёт медиафайл.
    - При S3/MinIO: стримит файл через Django (избегает CORS при прямом редиректе).
    - При локальном хранилище: отдаёт через nginx X-Accel-Redirect.
    """
    import os
    import mimetypes

    clean_path = posixpath.normpath(filepath)
    if clean_path.startswith("..") or clean_path.startswith("/"):
        return HttpResponse(status=400)

    if os.getenv("AWS_STORAGE_BUCKET_NAME"):
        import boto3
        from botocore.client import Config
        from botocore.exceptions import ClientError
        import io

        s3_client = boto3.client(
            "s3",
            endpoint_url=os.getenv("AWS_S3_ENDPOINT_URL") or os.getenv("AWS_S3_ENDPOINT"),
            aws_access_key_id=os.getenv("AWS_ACCESS_KEY_ID"),
            aws_secret_access_key=os.getenv("AWS_SECRET_ACCESS_KEY"),
            region_name=os.getenv("AWS_S3_REGION_NAME", "us-east-1"),
            config=Config(signature_version="s3v4"),
        )
        try:
            s3_response = s3_client.get_object(
                Bucket=os.getenv("AWS_STORAGE_BUCKET_NAME"),
                Key=clean_path,
            )
        except ClientError as e:
            if e.response["Error"]["Code"] in ("NoSuchKey", "404"):
                return HttpResponse(status=404)
            raise

        content_type = (
            s3_response.get("ContentType")
            or mimetypes.guess_type(clean_path)[0]
            or "application/octet-stream"
        )
        filename = posixpath.basename(clean_path)

        response = HttpResponse(s3_response["Body"].read(), content_type=content_type)
        response["Content-Disposition"] = f'inline; filename="{filename}"'
        response["Cache-Control"] = "private, no-store"
        return response

    response = HttpResponse()
    response["X-Accel-Redirect"] = f"/protected_media/{clean_path}"
    response["Content-Type"] = ""
    return response


from django_filters import FilterSet
from rest_framework.filters import OrderingFilter, SearchFilter
from drf_spectacular.utils import extend_schema, extend_schema_view, OpenApiTypes, OpenApiExample
import os

from .models import UploadedDocument
from django.db import transaction
from .serializers import (
    UploadedDocumentSerializer,
    DocumentUploadSerializer,
    DocumentParseResponseSerializer,
    DocumentEnqueueResponseSerializer,
)
from .services import parse_document, process_document


class DocumentFilter(FilterSet):

    class Meta:
        model = UploadedDocument
        fields = ["status"]


@extend_schema_view(
    list=extend_schema(
        tags=["Files"],
        summary="Список файлов",
        description="Получение списка всех загруженных файлов пользователя с информацией о статусе обработки",
    ),
    create=extend_schema(
        tags=["Files"],
        summary="Загрузить файл",
        description="Загрузка нового файла (PDF, DOC, DOCX) с автоматическим извлечением текста и сохранением метаданных",
    ),
    retrieve=extend_schema(
        tags=["Files"],
        summary="Информация о файле",
        description="Получение детальной информации о файле включая извлеченный текст и метаданные",
    ),
    update=extend_schema(
        tags=["Files"],
        summary="Обновить файл",
        description="Полное обновление информации о файле (название, описание, статус)",
    ),
    partial_update=extend_schema(
        tags=["Files"],
        summary="Частично обновить файл",
        description="Частичное обновление метаданных файла",
    ),
    destroy=extend_schema(
        tags=["Files"],
        summary="Удалить файл",
        description="Удаление файла и всех связанных данных (файл, текст, метаданные)",
    ),
)
class UploadedDocumentViewSet(viewsets.ModelViewSet):
    """
    ViewSet для управления файлами

    list: GET /api/files/ - список файлов пользователя
    create: POST /api/files/ - загрузить новый файл
    retrieve: GET /api/files/{id}/ - информация о файле
    update: PUT /api/files/{id}/ - обновить информацию о файле
    partial_update: PATCH /api/files/{id}/ - частично обновить файл
    destroy: DELETE /api/files/{id}/ - удалить файл
    download: GET /api/files/{id}/download/ - скачать файл
    parse: POST /api/files/parse/ - быстрый парсинг PDF
    reprocess: POST /api/files/{id}/reprocess/ - переобработать файл
    stats: GET /api/files/stats/ - статистика файлов
    """

    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    filter_backends = [DjangoFilterBackend, OrderingFilter, SearchFilter]
    filterset_class = DocumentFilter
    ordering_fields = ["uploaded_at", "processed_at", "file_size"]
    ordering = ["-uploaded_at"]
    search_fields = ["file_name"]

    def get_queryset(self):

        if getattr(self, "swagger_fake_view", False):
            return UploadedDocument.objects.none()
        return UploadedDocument.objects.filter(user=self.request.user)

    def get_serializer_class(self):

        if self.action == "create":
            return DocumentUploadSerializer
        elif self.action == "parse":
            return DocumentUploadSerializer
        return UploadedDocumentSerializer

    def perform_create(self, serializer):

        file = serializer.validated_data["file"]
        lang = serializer.validated_data.get("lang", "rus+eng")

        document = UploadedDocument.objects.create(
            user=self.request.user,
            file=file,
            file_name=file.name,
            file_size=file.size,
            mime_type=getattr(file, "content_type", "application/pdf"),
        )

        try:
            from .tasks import parse_document_task

            with transaction.atomic():
                document.status = UploadedDocument.Status.PENDING
                document.save(update_fields=["status"])
                transaction.on_commit(
                    lambda: parse_document_task.apply_async((document.id, lang), queue="documents")
                )
        except Exception as exc:

            document.status = UploadedDocument.Status.FAILED
            document.error_message = f"Failed to enqueue parse task: {str(exc)}"
            document.save(update_fields=["status", "error_message"])
        return document

    def create(self, request, *args, **kwargs):

        serializer = self.get_serializer(data=request.data)
        if serializer.is_valid():
            document = self.perform_create(serializer)
            return Response(
                UploadedDocumentSerializer(document).data, status=status.HTTP_201_CREATED
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @extend_schema(
        tags=["Files"],
        summary="Скачать файл",
        description="Скачивание оригинального файла с корректным MIME-типом и именем файла",
    )
    @action(detail=True, methods=["get"])
    def download(self, request, pk=None):

        document = self.get_object()

        if not document.file:
            raise Http404("Файл не найден")

        try:
            document.file.open("rb")
            mime_type = document.mime_type or "application/octet-stream"
            response = FileResponse(document.file, content_type=mime_type)
            response["Content-Disposition"] = f'attachment; filename="{document.file_name}"'
            return response

        except Exception as e:
            return Response(
                {"detail": f"Ошибка при скачивании файла: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @extend_schema(
        tags=["Files"],
        summary="Парсинг документов",
        description=(
            "Универсальное извлечение текста из документов без сохранения.\n\n"
            "**Поддерживаемые форматы:**\n"
            "- PDF (с автоматическим OCR для сканов)\n"
            "- DOCX, PPTX, XLSX (Microsoft Office)\n"
            "- HTML, XML, RTF\n"
            "- Images (JPG, PNG, TIFF, BMP) с OCR\n"
            "- Email (EML, MSG)\n\n"
            "**Стратегия обработки:**\n"
            "1. Быстрое извлечение текста (1-2 сек)\n"
            "2. Если текста мало - автоматический OCR (10-20 сек)\n"
            "3. Комбинация скорости и качества"
        ),
        responses={
            202: DocumentEnqueueResponseSerializer,
            400: OpenApiTypes.OBJECT,
            500: OpenApiTypes.OBJECT,
        },
    )
    @action(detail=False, methods=["post"], parser_classes=[MultiPartParser, FormParser])
    def parse(self, request):
        """
        POST /api/files/parse/ - универсальный парсинг документов без сохранения

        Использует unstructured для парсинга всех типов документов:
        - Автоматическое определение формата
        - Умная стратегия: быстрое извлечение или OCR
        - Поддержка PDF, DOCX, PPTX, XLSX, Images, HTML, RTF, Email
        """

        serializer = self.get_serializer(data=request.data)

        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        try:
            document = self.perform_create(serializer)
            data = {
                "id": document.id,
                "file_name": document.file_name,
                "status": document.status,
                "message": "Файл поставлен в очередь на парсинг",
                "detail_url": f"/api/files/{document.id}/",
            }

            headers = {"Location": data["detail_url"]}
            return Response(data, status=status.HTTP_202_ACCEPTED, headers=headers)

        except Exception as e:
            return Response(
                {"detail": f"Ошибка при постановке файла в очередь: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @extend_schema(
        tags=["Files"],
        summary="Переобработать файл",
        description="Повторное извлечение текста из файла с возможностью изменения языка OCR",
    )
    @action(detail=True, methods=["post"])
    def reprocess(self, request, pk=None):

        document = self.get_object()
        lang = request.data.get("lang", "rus+eng")

        try:
            from .tasks import parse_document_task

            parse_document_task.delay(document.id, lang)
            return Response(
                {"message": "Файл поставлен в очередь на переобработку"},
                status=status.HTTP_200_OK,
            )
        except Exception:

            success = process_document(document, lang)
            if success:
                return Response({"message": "Файл обработан"}, status=status.HTTP_200_OK)
            return Response(
                {"detail": "Ошибка при переобработке файла"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @extend_schema(
        tags=["Files"],
        summary="Статистика файлов",
        description="Получение статистики загруженных файлов пользователя: количество, размер, статусы обработки",
    )
    @action(detail=False, methods=["get"])
    def stats(self, request):

        from django.db.models import Sum, Count

        queryset = self.get_queryset()
        agg = queryset.aggregate(
            total_files=Count("id"),
            total_size=Sum("file_size"),
        )
        by_status = dict(
            queryset.values("status").annotate(count=Count("id")).values_list("status", "count")
        )
        return Response(
            {
                "total_files": agg["total_files"] or 0,
                "total_size": agg["total_size"] or 0,
                "by_status": by_status,
            },
            status=status.HTTP_200_OK,
        )

    @extend_schema(
        tags=["Files"],
        summary="Результат обработки файла",
        description="Получить статус обработки и (если готово) извлечённый текст для документа",
        responses={200: UploadedDocumentSerializer},
        examples=[
            OpenApiExample(
                "Пример успешного ответа",
                value={
                    "id": 1,
                    "status": "completed",
                    "extracted_text": "Текст документа...",
                    "error_message": "",
                    "processed_at": "2025-11-26T16:00:00Z",
                },
                response_only=True,
            )
        ],
    )
    @action(detail=True, methods=["get"])
    def result(self, request, pk=None):

        document = self.get_object()
        data = {
            "id": document.id,
            "status": document.status,
            "extracted_text": document.extracted_text,
            "error_message": document.error_message,
            "processed_at": document.processed_at,
        }
        return Response(data, status=status.HTTP_200_OK)
