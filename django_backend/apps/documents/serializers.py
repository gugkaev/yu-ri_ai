from rest_framework import serializers
from .models import UploadedDocument

SUPPORTED_UPLOAD_EXTENSIONS = (
    ".pdf",
    ".docx",
    ".doc",
    ".pptx",
    ".xlsx",
    ".xls",
    ".ppt",
    ".rtf",
    ".odt",
    ".txt",
)


class DocumentUploadSerializer(serializers.Serializer):

    file = serializers.FileField(
        help_text="Документ для обработки (PDF, DOCX, PPTX, XLSX, RTF, ODT, TXT)"
    )
    lang = serializers.CharField(
        default="rus+eng", required=False, help_text="Языки для OCR (например: 'rus+eng')"
    )

    def validate_file(self, value):

        if not value.name.lower().endswith(SUPPORTED_UPLOAD_EXTENSIONS):
            raise serializers.ValidationError(
                f"Неподдерживаемый формат файла. Разрешены: {', '.join(SUPPORTED_UPLOAD_EXTENSIONS)}"
            )

        if value.size > 50 * 1024 * 1024:
            raise serializers.ValidationError("Файл слишком большой (максимум 50MB)")

        return value


class UploadedDocumentSerializer(serializers.ModelSerializer):

    file_size_display = serializers.CharField(source="get_file_size_display", read_only=True)
    file_type = serializers.CharField(source="get_file_type", read_only=True)

    class Meta:
        model = UploadedDocument
        fields = [
            "id",
            "file_name",
            "file_size",
            "file_size_display",
            "file_type",
            "status",
            "pages_count",
            "processing_time",
            "uploaded_at",
            "processed_at",
            "extracted_text",
            "error_message",
        ]
        read_only_fields = [
            "file_size",
            "status",
            "pages_count",
            "processing_time",
            "uploaded_at",
            "processed_at",
            "extracted_text",
            "error_message",
        ]


class DocumentParseResponseSerializer(serializers.Serializer):

    text = serializers.CharField(help_text="Извлеченный текст")
    meta = serializers.DictField(
        help_text="Метаданные: file_name, pages, duration_ms, lang, ocr_pages"
    )


class DocumentEnqueueResponseSerializer(serializers.Serializer):

    id = serializers.IntegerField(help_text="ID загруженного документа")
    file_name = serializers.CharField(help_text="Имя файла")
    status = serializers.CharField(help_text="Текущий статус документа")
    message = serializers.CharField(help_text="Короткое сообщение о результате операции")
    detail_url = serializers.CharField(
        help_text="URL для получения детальной информации о документе"
    )
