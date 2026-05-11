from django.db import models
from django.contrib.auth import get_user_model
from django.utils import timezone
import os
from apps.common.mixins import FileSizeDisplayMixin

User = get_user_model()


class UploadedDocument(FileSizeDisplayMixin, models.Model):

    class Status(models.TextChoices):
        PENDING = "pending", "Ожидает"
        PROCESSING = "processing", "Обрабатывается"
        COMPLETED = "completed", "Завершено"
        FAILED = "failed", "Ошибка"

    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="uploaded_documents",
        verbose_name="Пользователь",
    )
    file = models.FileField("Файл", upload_to="documents/%Y/%m/%d/")
    file_name = models.CharField("Имя файла", max_length=255)
    file_size = models.BigIntegerField("Размер (байты)")
    mime_type = models.CharField("Тип файла", max_length=100)
    status = models.CharField(
        "Статус", max_length=20, choices=Status.choices, default=Status.PENDING
    )
    extracted_text = models.TextField("Извлеченный текст", blank=True)
    error_message = models.TextField("Сообщение об ошибке", blank=True)
    pages_count = models.IntegerField("Количество страниц", default=0)
    processing_time = models.FloatField("Время обработки (сек)", default=0.0)
    uploaded_at = models.DateTimeField("Загружен", auto_now_add=True)
    processed_at = models.DateTimeField("Обработан", null=True, blank=True)

    class Meta:
        verbose_name = "Документ"
        verbose_name_plural = "Документы"
        ordering = ["-uploaded_at"]
        indexes = [
            models.Index(fields=["user", "status"]),
            models.Index(fields=["uploaded_at"]),
            models.Index(fields=["status"]),
        ]

    def __str__(self):
        return self.file_name

    def save(self, *args, **kwargs):

        if self.file:
            if not self.file_name:
                self.file_name = os.path.basename(self.file.name)
            if not self.file_size:
                self.file_size = self.file.size
            if not self.mime_type and hasattr(self.file, "content_type"):
                self.mime_type = self.file.content_type
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):

        if self.file:
            self.file.delete(save=False)
        super().delete(*args, **kwargs)

    def get_file_type(self):

        if not self.file_name:
            return "unknown"

        extension = os.path.splitext(self.file_name.lower())[1]

        if extension == ".pdf":
            return "pdf"
        elif extension in [".docx", ".doc"]:
            return "word"
        elif extension in [".txt"]:
            return "text"
        else:
            return "unknown"

    def mark_processing(self):

        self.status = self.Status.PROCESSING
        self.save()

    def mark_completed(
        self, extracted_text: str, pages_count: int = 0, processing_time: float = 0.0
    ):

        self.status = self.Status.COMPLETED
        self.extracted_text = extracted_text
        self.pages_count = pages_count
        self.processing_time = processing_time
        self.processed_at = timezone.now()
        self.save()

    def mark_failed(self, error_message: str):

        self.status = self.Status.FAILED
        self.error_message = error_message
        self.processed_at = timezone.now()
        self.save()
