from django.db import models
from django.conf import settings
from apps.common.mixins import FileSizeDisplayMixin


class Project(models.Model):
    """
    Проект/Папка - контейнер для чатов и документов
    Позволяет группировать связанные чаты и делиться документами между ними
    """

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="projects",
        db_index=True,
        verbose_name="Владелец",
    )
    name = models.CharField("Название проекта", max_length=255)
    description = models.TextField("Описание", blank=True, null=True)
    created_at = models.DateTimeField("Создан", auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField("Обновлен", auto_now=True)

    class Meta:
        db_table = "projects"
        verbose_name = "Проект"
        verbose_name_plural = "Проекты"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["owner", "-created_at"]),
        ]

    def __str__(self):
        return f"{self.name} (#{self.id})"


class ProjectDocument(FileSizeDisplayMixin, models.Model):
    """
    Документ на уровне проекта
    Доступен всем чатам внутри проекта
    """

    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name="documents",
        db_index=True,
        verbose_name="Проект",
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
        help_text="Текст извлеченный из документа через парсер (Unstructured API)",
    )

    pages_count = models.IntegerField("Количество страниц/элементов", null=True, blank=True)
    processing_time = models.FloatField("Время обработки (сек)", null=True, blank=True)

    class Meta:
        db_table = "project_documents"
        verbose_name = "Документ проекта"
        verbose_name_plural = "Документы проектов"
        ordering = ["uploaded_at"]
        indexes = [
            models.Index(fields=["project", "uploaded_at"]),
        ]

    def __str__(self):
        return f"{self.file_name} (проект: {self.project.name})"

    def get_file_size_display(self):

        size = self.file_size
        for unit in ["Б", "КБ", "МБ", "ГБ"]:
            if size < 1024.0:
                return f"{size:.1f} {unit}"
            size /= 1024.0
        return f"{size:.1f} ТБ"
