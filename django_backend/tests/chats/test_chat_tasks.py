import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.chats.models import Chat, Message, MessageAttachment
from apps.chats.tasks import (
    parse_message_attachment_task,
    parse_project_document_attachment_task,
    generate_ai_response_task,
)
from apps.projects.models import Project, ProjectDocument


def _make_attachment(user, media_root, name="file.pdf", content=b"%PDF-1.4 test"):
    chat = Chat.objects.create(owner=user, title="Task chat")
    msg = Message.objects.create(chat=chat, sender=user, content="msg", role="user")
    f = SimpleUploadedFile(name, content, content_type="application/pdf")
    from django.core.files.storage import default_storage

    saved = default_storage.save(f"messages/{msg.id}/{name}", f)
    return MessageAttachment.objects.create(
        message=msg,
        file_name=name,
        file_path=saved,
        file_size=len(content),
        mime_type="application/pdf",
    )


def _patch_ws(monkeypatch):
    sent = {}

    def fake_notify_ws(group_name, event):
        sent["group"] = group_name
        sent["payload"] = event

    monkeypatch.setattr("apps.chats.tasks._notify_ws", fake_notify_ws)
    return sent


# ─── parse_message_attachment_task ───────────────────────────────────────────


@pytest.mark.django_db
def test_parse_message_attachment_task_success(user, media_root, monkeypatch):
    attachment = _make_attachment(user, media_root)
    sent = _patch_ws(monkeypatch)

    monkeypatch.setattr(
        "apps.documents.services.parse_document",
        lambda f, name, lang="rus+eng", **kw: (
            "извлечённый текст",
            {"element_count": 2, "duration_seconds": 0.4},
        ),
    )

    result = parse_message_attachment_task(attachment.id)

    attachment.refresh_from_db()
    assert result["status"] == "completed"
    assert attachment.extracted_text == "извлечённый текст"
    assert sent["payload"]["type"] == "attachment.processed"
    assert sent["payload"]["attachment_id"] == attachment.id
    assert sent["payload"]["chars"] == len("извлечённый текст")


@pytest.mark.django_db
def test_parse_message_attachment_task_already_done(user, media_root, monkeypatch):
    attachment = _make_attachment(user, media_root)
    attachment.extracted_text = "уже есть"
    attachment.save(update_fields=["extracted_text"])

    called = {}
    monkeypatch.setattr(
        "apps.documents.services.parse_document",
        lambda *a, **kw: called.setdefault("called", True),
    )

    result = parse_message_attachment_task(attachment.id)

    assert result["status"] == "already_done"
    assert "called" not in called


@pytest.mark.django_db
def test_parse_message_attachment_task_unsupported_extension(user, media_root, monkeypatch):
    attachment = _make_attachment(user, media_root, name="archive.zip", content=b"PK")
    sent = _patch_ws(monkeypatch)

    result = parse_message_attachment_task(attachment.id)

    assert result["status"] == "unsupported"


@pytest.mark.django_db
def test_parse_message_attachment_task_raises_on_missing(monkeypatch):
    _patch_ws(monkeypatch)
    with pytest.raises(Exception):
        parse_message_attachment_task(999_999_999)


@pytest.mark.django_db
def test_parse_message_attachment_task_raises_on_parse_error(user, media_root, monkeypatch):
    attachment = _make_attachment(user, media_root)
    _patch_ws(monkeypatch)

    monkeypatch.setattr(
        "apps.documents.services.parse_document",
        lambda *a, **kw: (_ for _ in ()).throw(RuntimeError("parser down")),
    )

    with pytest.raises(Exception):
        parse_message_attachment_task(attachment.id)


# ─── parse_project_document_attachment_task ───────────────────────────────────


def _make_project_doc_and_attachment(user, media_root):
    project = Project.objects.create(owner=user, name="Test Project")
    chat = Chat.objects.create(owner=user, title="P Chat", project=project)
    msg = Message.objects.create(chat=chat, sender=user, content="x", role="user")

    from django.core.files.storage import default_storage
    from django.core.files.uploadedfile import SimpleUploadedFile

    content = b"%PDF-1.4"
    f = SimpleUploadedFile("proj.pdf", content, content_type="application/pdf")
    saved = default_storage.save(f"projects/{project.id}/documents/proj.pdf", f)

    proj_doc = ProjectDocument.objects.create(
        project=project,
        file_name="proj.pdf",
        file_path=saved,
        file_size=len(content),
        mime_type="application/pdf",
    )
    attachment = MessageAttachment.objects.create(
        message=msg,
        file_name="proj.pdf",
        file_path=saved,
        file_size=len(content),
        mime_type="application/pdf",
    )
    return proj_doc, attachment


@pytest.mark.django_db
def test_parse_project_document_attachment_task_success(user, media_root, monkeypatch):
    proj_doc, attachment = _make_project_doc_and_attachment(user, media_root)
    sent = _patch_ws(monkeypatch)

    monkeypatch.setattr(
        "apps.documents.services.parse_document",
        lambda f, name, lang="rus+eng", **kw: (
            "текст проекта",
            {"element_count": 5, "duration_seconds": 1.0},
        ),
    )

    result = parse_project_document_attachment_task(proj_doc.id, attachment.id)

    proj_doc.refresh_from_db()
    attachment.refresh_from_db()

    assert result["status"] == "completed"
    assert proj_doc.extracted_text == "текст проекта"
    assert attachment.extracted_text == "текст проекта"
    assert sent["payload"]["type"] == "project_document.processed"
    assert sent["payload"]["document_id"] == proj_doc.id


@pytest.mark.django_db
def test_parse_project_document_attachment_task_copies_existing_text(user, media_root, monkeypatch):
    proj_doc, attachment = _make_project_doc_and_attachment(user, media_root)
    proj_doc.extracted_text = "уже распарсено"
    proj_doc.save(update_fields=["extracted_text"])

    called = {}
    monkeypatch.setattr(
        "apps.documents.services.parse_document",
        lambda *a, **kw: called.setdefault("called", True),
    )

    result = parse_project_document_attachment_task(proj_doc.id, attachment.id)

    attachment.refresh_from_db()
    assert result["status"] == "copied"
    assert attachment.extracted_text == "уже распарсено"
    assert "called" not in called


@pytest.mark.django_db
def test_parse_project_document_attachment_task_raises_on_missing(monkeypatch):
    _patch_ws(monkeypatch)
    with pytest.raises(Exception):
        parse_project_document_attachment_task(999_999_999, 999_999_999)


# ─── generate_ai_response_task ────────────────────────────────────────────────


@pytest.mark.django_db
def test_generate_ai_response_task_returns_error_if_chat_not_found(monkeypatch):
    _patch_ws(monkeypatch)
    result = generate_ai_response_task(999_999_999, 1)
    assert result["status"] == "error"


@pytest.mark.django_db
def test_generate_ai_response_task_returns_error_if_no_user_message(user, monkeypatch):
    chat = Chat.objects.create(owner=user, title="Empty")
    sent = _patch_ws(monkeypatch)

    result = generate_ai_response_task(chat.id, user.id)

    assert result["status"] == "error"
    assert sent["payload"]["type"] == "chat.ai_error"


@pytest.mark.django_db
def test_generate_ai_response_task_creates_ai_message(user, monkeypatch):
    chat = Chat.objects.create(owner=user, title="AI chat")
    Message.objects.create(chat=chat, sender=user, content="Вопрос", role="user")

    _patch_ws(monkeypatch)

    monkeypatch.setattr(
        "apps.ai.services.ai_service.interact",
        lambda **kw: {
            "type": "answer",
            "answer": {"answer": "Ответ AI", "sources": []},
        },
    )

    result = generate_ai_response_task(chat.id, user.id)

    assert result["status"] == "ok"
    assert "message_id" in result
    ai_msg = Message.objects.get(pk=result["message_id"])
    assert ai_msg.role == Message.MessageRole.ASSISTANT
    assert "Ответ AI" in ai_msg.content


@pytest.mark.django_db
def test_generate_ai_response_task_handles_ai_error_response(user, monkeypatch):
    chat = Chat.objects.create(owner=user, title="AI error chat")
    Message.objects.create(chat=chat, sender=user, content="Вопрос", role="user")

    sent = _patch_ws(monkeypatch)

    monkeypatch.setattr(
        "apps.ai.services.ai_service.interact",
        lambda **kw: {"type": "error", "error": "AI внутренняя ошибка"},
    )

    result = generate_ai_response_task(chat.id, user.id)

    assert result["status"] == "error"
    assert sent["payload"]["type"] == "chat.ai_error"
    assert "AI внутренняя ошибка" in sent["payload"]["error"]


@pytest.mark.django_db
def test_generate_ai_response_task_handles_exception(user, monkeypatch):
    chat = Chat.objects.create(owner=user, title="Exception chat")
    Message.objects.create(chat=chat, sender=user, content="Вопрос", role="user")

    sent = _patch_ws(monkeypatch)

    monkeypatch.setattr(
        "apps.ai.services.ai_service.interact",
        lambda **kw: (_ for _ in ()).throw(ConnectionError("connection refused")),
    )

    result = generate_ai_response_task(chat.id, user.id)

    assert result["status"] == "error"
    assert sent["payload"]["type"] == "chat.ai_error"
    assert (
        "соединения" in sent["payload"]["error"].lower()
        or "недоступен" in sent["payload"]["error"].lower()
    )


@pytest.mark.django_db
def test_generate_ai_response_task_replaces_old_ai_message(user, monkeypatch):
    chat = Chat.objects.create(owner=user, title="Regen chat")
    Message.objects.create(chat=chat, sender=user, content="Вопрос", role="user")
    old_ai = Message.objects.create(
        chat=chat, sender=None, content="Старый ответ", role="assistant"
    )

    _patch_ws(monkeypatch)

    monkeypatch.setattr(
        "apps.ai.services.ai_service.interact",
        lambda **kw: {
            "type": "answer",
            "answer": {"answer": "Новый ответ", "sources": []},
        },
    )

    result = generate_ai_response_task(chat.id, user.id, regenerate_ai_message_id=old_ai.id)

    assert result["status"] == "ok"
    assert not Message.objects.filter(pk=old_ai.id).exists()
    new_msg = Message.objects.get(pk=result["message_id"])
    assert "Новый ответ" in new_msg.content
