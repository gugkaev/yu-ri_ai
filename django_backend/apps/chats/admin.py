from django.contrib import admin
from .models import Chat, Message, MessageAttachment


@admin.register(Chat)
class ChatAdmin(admin.ModelAdmin):
    list_display = ("id", "title", "owner", "created_at", "last_message_at")
    list_filter = ("created_at",)
    search_fields = ("title", "owner__email")
    date_hierarchy = "created_at"


class MessageAttachmentInline(admin.TabularInline):

    model = MessageAttachment
    extra = 0
    readonly_fields = ("file_size_display", "uploaded_at")

    def file_size_display(self, obj):
        return obj.get_file_size_display()

    file_size_display.short_description = "Размер"


@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = ("id", "chat", "role", "content_preview", "attachments_count", "created_at")
    list_filter = ("role", "created_at")
    search_fields = ("content",)
    date_hierarchy = "created_at"
    inlines = [MessageAttachmentInline]

    def content_preview(self, obj):
        return obj.content[:50] + "..." if len(obj.content) > 50 else obj.content

    content_preview.short_description = "Содержание"

    def attachments_count(self, obj):
        return obj.attachments.count()

    attachments_count.short_description = "Файлов"


@admin.register(MessageAttachment)
class MessageAttachmentAdmin(admin.ModelAdmin):
    list_display = ("id", "file_name", "message", "file_size_display", "mime_type", "uploaded_at")
    list_filter = ("mime_type", "uploaded_at")
    search_fields = ("file_name", "message__content")
    readonly_fields = ("file_size_display",)

    def file_size_display(self, obj):
        return obj.get_file_size_display()

    file_size_display.short_description = "Размер"
