from django.db import models
from django.conf import settings
from apps.common.mixins import FileSizeDisplayMixin


class Chat(models.Model):

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="chats", db_index=True
    )
    project = models.ForeignKey(
        "projects.Project",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="chats",
        db_index=True,
        verbose_name="Проект",
        help_text="Опциональная принадлежность к проекту. Если указано, чат имеет доступ ко всем документам проекта.",
    )
    title = models.CharField(max_length=255, null=True, blank=True)
    is_pinned = models.BooleanField(default=False, db_index=True, verbose_name="Закреплён")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)
    last_message_at = models.DateTimeField(null=True, blank=True, db_index=True)

    class Meta:
        db_table = "chats"
        verbose_name = "Чат"
        verbose_name_plural = "Чаты"
        ordering = ["-is_pinned", "-created_at"]

    def __str__(self):
        return self.title or f"Чат #{self.id}"


class Message(models.Model):

    class MessageRole(models.TextChoices):
        USER = "user", "Пользователь"
        ASSISTANT = "assistant", "Ассистент"
        SYSTEM = "system", "Система"

    chat = models.ForeignKey(
        Chat, on_delete=models.CASCADE, related_name="messages", db_index=True, verbose_name="Чат"
    )
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        db_index=True,
        verbose_name="Отправитель",
        help_text="Пользователь-отправитель (NULL для AI-ассистента)",
    )
    role = models.CharField(
        "Роль сообщения", max_length=20, choices=MessageRole.choices, default=MessageRole.USER
    )
    content = models.TextField("Содержимое")
    created_at = models.DateTimeField("Создано", auto_now_add=True, db_index=True)

    class Meta:
        db_table = "messages"
        verbose_name = "Сообщение"
        verbose_name_plural = "Сообщения"
        ordering = ["created_at"]
        indexes = [
            models.Index(fields=["chat", "created_at"]),
            models.Index(fields=["sender"]),
        ]

    def __str__(self):
        return f"{self.get_role_display()}: {self.content[:50]}"


class MessageAttachment(FileSizeDisplayMixin, models.Model):

    message = models.ForeignKey(
        Message, on_delete=models.CASCADE, related_name="attachments", verbose_name="Сообщение"
    )
    file_name = models.CharField("Имя файла", max_length=255)
    file_path = models.CharField("Путь к файлу", max_length=500)
    file_size = models.IntegerField("Размер (байты)")
    mime_type = models.CharField("Тип файла", max_length=100)
    uploaded_at = models.DateTimeField("Загружен", auto_now_add=True)

    extracted_text = models.TextField(
        "Извлеченный текст",
        blank=True,
        null=True,
        help_text="Текст извлеченный из документа через парсер",
    )

    class Meta:
        verbose_name = "Вложение сообщения"
        verbose_name_plural = "Вложения сообщений"
        ordering = ["uploaded_at"]
        indexes = [
            models.Index(fields=["message"]),
        ]

    def __str__(self):
        return self.file_name
