"""Background Celery task that streams files directly from storage to Unstructured API."""

import logging

from celery import shared_task
from django.db import transaction
from django.utils import timezone
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer

logger = logging.getLogger("apps.documents.tasks")


@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=True,
    max_retries=3,
    time_limit=600,
    soft_time_limit=560,
)
def parse_document_task(self, document_id: int, lang: str = "rus+eng") -> dict:

    from .models import UploadedDocument
    from .services import parse_document

    with transaction.atomic():
        doc = UploadedDocument.objects.select_for_update().get(pk=document_id)
        if doc.status == UploadedDocument.Status.COMPLETED:
            logger.info("Document %s already completed", document_id)
            return {"status": "already_done"}
        doc.mark_processing()

    try:
        if not doc.file:
            raise ValueError("Файл отсутствует")

        doc.file.open("rb")
        try:
            text, metadata = parse_document(doc.file, doc.file.name, lang)
        finally:
            doc.file.close()

        with transaction.atomic():
            doc = UploadedDocument.objects.select_for_update().get(pk=document_id)
            doc.mark_completed(
                extracted_text=text,
                pages_count=metadata.get("element_count", 0),
                processing_time=metadata.get("duration_seconds", 0.0),
            )

            try:
                channel_layer = get_channel_layer()
                group_name = f"user_{doc.user_id}"
                async_to_sync(channel_layer.group_send)(
                    group_name,
                    {
                        "type": "document.processed",
                        "document_id": doc.id,
                        "status": doc.status,
                        "message": "Document processing finished",
                    },
                )
            except Exception:
                logger.exception(
                    "Failed to send websocket notification for document %s", document_id
                )

        logger.info("Doc %s parsed: %d chars", document_id, len(text) if text else 0)
        return {"status": "ok", "chars": len(text) if text else 0}

    except Exception as exc:
        logger.exception("Unhandled exception while processing document %s: %s", document_id, exc)
        try:
            UploadedDocument.objects.filter(pk=document_id).update(
                status=UploadedDocument.Status.FAILED,
                error_message=str(exc),
                processed_at=timezone.now(),
            )
        except Exception:
            logger.exception("Failed to mark document %s as failed", document_id)
        raise
