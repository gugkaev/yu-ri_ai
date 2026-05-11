from django.contrib import admin
from .models import UploadedDocument


@admin.register(UploadedDocument)
class UploadedDocumentAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "file_name",
        "user",
        "status",
        "file_size_display",
        "pages_count",
        "uploaded_at",
        "processed_at",
    )
    list_filter = ("status", "mime_type", "uploaded_at")
    search_fields = ("file_name", "user__email", "user__username")
    readonly_fields = ("file_size_display", "uploaded_at", "processed_at", "processing_time")
    date_hierarchy = "uploaded_at"

    fieldsets = (
        (
            "Основная информация",
            {"fields": ("user", "file", "file_name", "file_size_display", "mime_type")},
        ),
        (
            "Статус обработки",
            {"fields": ("status", "pages_count", "processing_time", "uploaded_at", "processed_at")},
        ),
        ("Результат", {"fields": ("extracted_text", "error_message"), "classes": ("collapse",)}),
    )

    def file_size_display(self, obj):
        return obj.get_file_size_display()

    file_size_display.short_description = "Размер"

    actions = ["mark_as_pending", "mark_as_failed"]

    def mark_as_pending(self, request, queryset):
        queryset.update(status=UploadedDocument.Status.PENDING)

    mark_as_pending.short_description = "Отметить как ожидающие"

    def mark_as_failed(self, request, queryset):
        queryset.update(status=UploadedDocument.Status.FAILED)

    mark_as_failed.short_description = "Отметить как ошибка"
