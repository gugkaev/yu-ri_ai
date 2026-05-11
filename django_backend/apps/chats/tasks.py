import logging
from celery import shared_task
from django.core.files.storage import default_storage
from pathlib import Path

logger = logging.getLogger("apps.chats.tasks")


def _notify_ws(group_name, event):
    from asgiref.sync import async_to_sync
    from channels.layers import get_channel_layer

    try:
        async_to_sync(get_channel_layer().group_send)(group_name, event)
    except Exception as e:
        logger.exception(f"WS notify failed: {e}")


@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=True,
    max_retries=2,
    time_limit=300,
    soft_time_limit=280,
)
def parse_message_attachment_task(self, attachment_id: int, lang: str = "rus+eng") -> dict:
    from .models import MessageAttachment
    from apps.documents.services import parse_document
    from .constants import SUPPORTED_EXTENSIONS

    try:
        attachment = (
            MessageAttachment.objects.select_for_update()
            .select_related("message__chat__owner")
            .get(pk=attachment_id)
        )

        if attachment.extracted_text:
            return {"status": "already_done", "attachment_id": attachment_id}

        if Path(attachment.file_name).suffix.lower() not in SUPPORTED_EXTENSIONS:
            return {"status": "unsupported", "attachment_id": attachment_id}

        logger.info(f"Parsing attachment {attachment_id}: {attachment.file_name}")

        with default_storage.open(attachment.file_path, "rb") as f:
            text, metadata = parse_document(f, attachment.file_name, lang=lang, http_timeout=240)

        status = "completed" if text and text.strip() else "empty"
        chars = len(text) if text else 0

        if status == "completed":
            attachment.extracted_text = text
            attachment.save(update_fields=["extracted_text"])
            logger.info(f"Attachment {attachment_id}: {chars} chars")

        _notify_ws(
            f"user_{attachment.message.chat.owner_id}",
            {
                "type": "attachment.processed",
                "attachment_id": attachment.id,
                "message_id": attachment.message_id,
                "chat_id": attachment.message.chat_id,
                "file_name": attachment.file_name,
                "chars": chars,
                "status": status,
            },
        )
        return {"status": status, "attachment_id": attachment_id, "chars": chars}

    except MessageAttachment.DoesNotExist:
        logger.error(f"Attachment {attachment_id} not found")
        raise
    except Exception as exc:
        logger.exception(f"Attachment {attachment_id} parse failed: {exc}")
        raise


@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=True,
    max_retries=2,
    time_limit=300,
    soft_time_limit=280,
)
def parse_project_document_attachment_task(
    self,
    project_doc_id: int,
    attachment_id: int,
    lang: str = "rus+eng",
) -> dict:
    from .models import MessageAttachment
    from apps.projects.models import ProjectDocument
    from apps.documents.services import parse_document

    try:
        project_doc = (
            ProjectDocument.objects.select_for_update()
            .select_related("project__owner")
            .get(pk=project_doc_id)
        )
        attachment = (
            MessageAttachment.objects.select_for_update()
            .select_related("message__chat__owner")
            .get(pk=attachment_id)
        )

        if project_doc.extracted_text:
            attachment.extracted_text = project_doc.extracted_text
            attachment.save(update_fields=["extracted_text"])
            return {"status": "copied", "attachment_id": attachment_id}

        logger.info(f"Parsing project doc {project_doc_id}")

        with default_storage.open(project_doc.file_path, "rb") as f:
            text, metadata = parse_document(f, project_doc.file_name, lang=lang, http_timeout=240)

        status = "completed" if text and text.strip() else "empty"
        chars = len(text) if text else 0

        if status == "completed":
            project_doc.extracted_text = text
            project_doc.pages_count = metadata.get("element_count")
            project_doc.processing_time = metadata.get("duration_seconds")
            project_doc.save(update_fields=["extracted_text", "pages_count", "processing_time"])

            attachment.extracted_text = text
            attachment.save(update_fields=["extracted_text"])
            logger.info(f"Project doc {project_doc_id}: {chars} chars")

        _notify_ws(
            f"user_{project_doc.project.owner_id}",
            {
                "type": "project_document.processed",
                "project_id": project_doc.project_id,
                "document_id": project_doc.id,
                "file_name": project_doc.file_name,
                "chars": chars,
                "status": status,
            },
        )
        return {
            "status": status,
            "project_doc_id": project_doc_id,
            "attachment_id": attachment_id,
            "chars": chars,
        }

    except (ProjectDocument.DoesNotExist, MessageAttachment.DoesNotExist) as e:
        logger.error(f"Object not found: {e}")
        raise
    except Exception as exc:
        logger.exception(f"Project doc {project_doc_id} parse failed: {exc}")
        raise


@shared_task(
    bind=True,
    autoretry_for=(),
    max_retries=0,
    time_limit=130,
    soft_time_limit=110,
)
def generate_ai_response_task(
    self,
    chat_id: int,
    user_id: int,
    regenerate_ai_message_id: int = None,
    interact_type: str = "analysis",
) -> dict:
    import json as _json
    import uuid
    from .models import Chat, Message
    from apps.ai.services import ai_service

    def _ws(event):
        _notify_ws(f"user_{user_id}", event)

    def _content_for_history(content: str) -> str:
        try:
            data = _json.loads(content)
            if isinstance(data, dict):
                t = data.get("__type")
                if t == "clarification":
                    return " ".join(data.get("questions", []))
                if t == "answer":
                    return data.get("text", content)
                if t == "document_generated":
                    title = data.get("document_title", "Документ")
                    return (
                        f'[Сгенерированный документ: {title}]\n\n{data.get("markdown_content", "")}'
                    )
        except (ValueError, AttributeError):
            pass
        return content

    def _parse_variables(text: str) -> dict:
        result = {}
        for line in text.split("\n"):
            if ":" in line:
                key, _, val = line.partition(":")
                key, val = key.strip(), val.strip()
                if key and val:
                    result[key] = val
        return result or {"answer": text}

    try:
        chat = Chat.objects.prefetch_related("messages__attachments", "project__documents").get(
            pk=chat_id
        )
    except Chat.DoesNotExist:
        logger.error(f"Chat {chat_id} not found")
        return {"status": "error", "error": "Chat not found"}

    all_messages = list(chat.messages.prefetch_related("attachments").order_by("created_at"))

    last_user_msg = None
    old_ai_msg_id = None

    if regenerate_ai_message_id:
        try:
            old_ai_msg = Message.objects.get(
                pk=regenerate_ai_message_id, chat=chat, role=Message.MessageRole.ASSISTANT
            )
            old_ai_msg_id = old_ai_msg.id
            for i, m in enumerate(all_messages):
                if m.id == old_ai_msg.id:
                    for j in range(i - 1, -1, -1):
                        if all_messages[j].role == Message.MessageRole.USER:
                            last_user_msg = all_messages[j]
                            break
                    break
        except Message.DoesNotExist:
            logger.warning(f"Regen message {regenerate_ai_message_id} not found")

    if not last_user_msg:
        for m in reversed(all_messages):
            if m.role == Message.MessageRole.USER:
                last_user_msg = m
                break

    if not last_user_msg:
        _ws({"type": "chat.ai_error", "chat_id": chat_id, "error": "Нет сообщений пользователя"})
        return {"status": "error", "error": "No user message"}

    chat_history = []
    prev_was_clarification = False
    accumulated_vars: dict = {}

    for m in all_messages:
        if m.id == last_user_msg.id:
            break
        if old_ai_msg_id and m.id == old_ai_msg_id:
            continue

        is_clarification = False
        is_clar_answer = False
        variables = {}

        if m.role == Message.MessageRole.ASSISTANT:
            try:
                data = _json.loads(m.content)
                if isinstance(data, dict) and data.get("__type") == "clarification":
                    is_clarification = True
            except (ValueError, AttributeError):
                pass
        elif m.role == Message.MessageRole.USER and prev_was_clarification:
            is_clar_answer = True
            accumulated_vars.update(_parse_variables(_content_for_history(m.content)))
            variables = dict(accumulated_vars)

        prev_was_clarification = is_clarification
        chat_history.append(
            {
                "role": m.role,
                "content": _content_for_history(m.content),
                "is_clarification": is_clarification,
                "is_clarification_answer": is_clar_answer,
                "variables": variables,
            }
        )

    current_msg_text = _content_for_history(last_user_msg.content)
    if prev_was_clarification:
        accumulated_vars.update(_parse_variables(current_msg_text))
        chat_history.append(
            {
                "role": last_user_msg.role,
                "content": current_msg_text,
                "is_clarification": False,
                "is_clarification_answer": True,
                "variables": dict(accumulated_vars),
            }
        )

    doc_texts = []
    if chat.project:
        for doc in chat.project.documents.all():
            if doc.extracted_text:
                doc_texts.append(f"📄 {doc.file_name}:\n{doc.extracted_text}")
    for att in last_user_msg.attachments.all():
        if att.extracted_text:
            doc_texts.append(f"📎 {att.file_name}:\n{att.extracted_text}")

    session_id = f"req_{uuid.uuid4().hex}"
    logger.info(
        f"AI task: chat={chat_id} type={interact_type} history={len(chat_history)} session={session_id[:12]}"
    )

    try:
        result = ai_service.interact(
            session_id=session_id,
            message=last_user_msg.content,
            chat_history=chat_history,
            attached_documents=doc_texts,
            interact_type=interact_type,
            max_tokens=8000,
        )
    except Exception as e:
        logger.error(f"AI /interact failed for chat {chat_id}: {e}", exc_info=True)
        error_msg = "AI сервис временно недоступен."
        if "timeout" in str(e).lower():
            error_msg = "Превышено время ожидания AI."
        elif "connection" in str(e).lower():
            error_msg = "Нет соединения с AI сервисом."
        _ws({"type": "chat.ai_error", "chat_id": chat_id, "error": error_msg})
        return {"status": "error", "error": str(e)}

    response_type = result.get("type")
    if response_type == "error":
        error_message = result.get("error", "Ошибка AI")
        logger.error(f"AI error: {error_message}")
        _ws({"type": "chat.ai_error", "chat_id": chat_id, "error": error_message})
        return {"status": "error", "error": error_message}

    if response_type == "clarification":
        questions = result.get("clarification", {}).get("questions", [])
        content = _json.dumps(
            {"__type": "clarification", "questions": questions}, ensure_ascii=False
        )
    elif response_type == "answer":
        answer_data = result.get("answer", {})
        content = _json.dumps(
            {
                "__type": "answer",
                "text": answer_data.get("answer", ""),
                "sources": answer_data.get("sources", []),
            },
            ensure_ascii=False,
        )
    elif response_type == "document_generated":
        doc_data = result.get("document", {})
        content = _json.dumps(
            {
                "__type": "document_generated",
                "markdown_content": doc_data.get("markdown_content", ""),
                "document_title": doc_data.get("document_title", "Документ"),
                "suggested_filename": doc_data.get("suggested_filename", "document"),
                "warnings": doc_data.get("warnings", []),
            },
            ensure_ascii=False,
        )
    else:
        content = _json.dumps(result, ensure_ascii=False)

    if old_ai_msg_id:
        Message.objects.filter(pk=old_ai_msg_id, chat=chat).delete()

    ai_message = Message.objects.create(
        chat=chat, sender=None, content=content, role=Message.MessageRole.ASSISTANT
    )
    chat.last_message_at = ai_message.created_at
    chat.save(update_fields=["last_message_at"])

    logger.info(f"AI message {ai_message.id}: type={response_type}")

    _ws(
        {
            "type": "chat.message",
            "message": {
                "id": ai_message.id,
                "chat_id": chat.id,
                "content": ai_message.content,
                "role": ai_message.role,
                "created_at": ai_message.created_at.isoformat(),
                "sender": None,
                "attachments": [],
                "old_message_id": old_ai_msg_id,
            },
        }
    )
    return {"status": "ok", "message_id": ai_message.id}
