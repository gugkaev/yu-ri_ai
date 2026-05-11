from django.contrib import admin
from .models import Project, ProjectDocument


class ProjectDocumentInline(admin.TabularInline):

    model = ProjectDocument
    extra = 0
    fields = ("file_name", "file_size", "mime_type", "uploaded_at", "pages_count")
    readonly_fields = ("file_name", "file_size", "mime_type", "uploaded_at", "pages_count")


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "owner", "documents_count", "chats_count", "created_at")
    list_filter = ("created_at",)
    search_fields = ("name", "owner__username", "owner__email")
    readonly_fields = ("created_at", "updated_at")
    inlines = [ProjectDocumentInline]

    def documents_count(self, obj):
        return obj.documents.count()

    documents_count.short_description = "Документов"

    def chats_count(self, obj):
        return obj.chats.count()

    chats_count.short_description = "Чатов"


@admin.register(ProjectDocument)
class ProjectDocumentAdmin(admin.ModelAdmin):
    list_display = ("id", "file_name", "project", "file_size", "has_text", "uploaded_at")
    list_filter = ("mime_type", "uploaded_at")
    search_fields = ("file_name", "project__name")
    readonly_fields = ("uploaded_at", "file_size", "pages_count", "processing_time")

    def has_text(self, obj):
        return bool(obj.extracted_text)

    has_text.boolean = True
    has_text.short_description = "Текст извлечен"
