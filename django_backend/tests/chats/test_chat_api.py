import pytest
from django.contrib.auth import get_user_model

from apps.chats.models import Chat, Message, MessageAttachment
from apps.projects.models import Project, ProjectDocument

CHAT_URL = "/api/chat/"


@pytest.fixture
def other_user(db):
    User = get_user_model()
    return User.objects.create_user(
        email="other@example.com",
        username="otheruser",
        password="password123",
        is_verified=True,
    )


@pytest.fixture
def other_chat(other_user):
    return Chat.objects.create(owner=other_user, title="Other Chat")


@pytest.mark.django_db
def test_list_chats_returns_only_own(auth_client, chat, other_chat):
    response = auth_client.get(CHAT_URL)

    assert response.status_code == 200
    ids = [c["id"] for c in response.data]
    assert chat.id in ids
    assert other_chat.id not in ids


@pytest.mark.django_db
def test_list_chats_unauthenticated_returns_401(api_client):
    assert api_client.get(CHAT_URL).status_code == 401


@pytest.mark.django_db
def test_create_chat_returns_owner(auth_client, user):
    payload = {"title": "My first chat"}

    response = auth_client.post(CHAT_URL, payload, format="json")

    assert response.status_code == 201
    assert response.data["title"] == payload["title"]
    assert response.data["owner"] == user.id


@pytest.mark.django_db
def test_create_chat_without_title(auth_client):
    # title — null/blank в модели, ChatCreateSerializer не требует его
    response = auth_client.post(CHAT_URL, {}, format="json")
    assert response.status_code == 201


@pytest.mark.django_db
def test_retrieve_chat_includes_messages(auth_client, user, chat):
    Message.objects.create(chat=chat, sender=user, content="Hello", role="user")

    response = auth_client.get(f"{CHAT_URL}{chat.id}/")

    assert response.status_code == 200
    assert response.data["id"] == chat.id
    assert len(response.data["messages"]) == 1
    assert response.data["messages"][0]["content"] == "Hello"


@pytest.mark.django_db
def test_retrieve_other_user_chat_returns_404(auth_client, other_chat):
    response = auth_client.get(f"{CHAT_URL}{other_chat.id}/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_update_chat_title(auth_client, chat):
    response = auth_client.patch(f"{CHAT_URL}{chat.id}/", {"title": "Renamed"}, format="json")
    assert response.status_code == 200
    chat.refresh_from_db()
    assert chat.title == "Renamed"


@pytest.mark.django_db
def test_delete_chat(auth_client, chat):
    response = auth_client.delete(f"{CHAT_URL}{chat.id}/")
    assert response.status_code == 204
    assert not Chat.objects.filter(id=chat.id).exists()


@pytest.mark.django_db
def test_delete_other_user_chat_returns_404(auth_client, other_chat):
    response = auth_client.delete(f"{CHAT_URL}{other_chat.id}/")
    assert response.status_code == 404
    assert Chat.objects.filter(id=other_chat.id).exists()


@pytest.mark.django_db
def test_send_text_message(auth_client, chat):
    response = auth_client.post(
        f"{CHAT_URL}{chat.id}/send_message/",
        {"content": "Hello world"},
        format="json",
    )

    assert response.status_code == 201
    assert response.data["content"] == "Hello world"
    assert Message.objects.filter(chat=chat, content="Hello world").exists()


@pytest.mark.django_db
def test_send_message_creates_user_role(auth_client, user, chat):
    auth_client.post(
        f"{CHAT_URL}{chat.id}/send_message/",
        {"content": "Check role"},
        format="json",
    )

    msg = Message.objects.get(chat=chat)
    assert msg.role == Message.MessageRole.USER
    assert msg.sender == user


@pytest.mark.django_db
def test_send_message_to_other_chat_returns_404(auth_client, other_chat):
    response = auth_client.post(
        f"{CHAT_URL}{other_chat.id}/send_message/",
        {"content": "Hack"},
        format="json",
    )
    assert response.status_code == 404


@pytest.mark.django_db
def test_send_message_with_project_attachment_creates_documents(
    auth_client,
    user,
    project,
    sample_pdf,
    media_root,
    monkeypatch,
):
    chat = Chat.objects.create(owner=user, project=project, title="Case chat")

    monkeypatch.setattr(
        "apps.chats.viewsets.parse_project_document_attachment_task.delay",
        lambda *a, **kw: None,
    )

    response = auth_client.post(
        f"{CHAT_URL}{chat.id}/send_message/",
        {"content": "see attachment", "files": [sample_pdf("memo.pdf")]},
        format="multipart",
    )

    assert response.status_code == 201
    assert response.data["content"] == "see attachment"

    assert MessageAttachment.objects.filter(message__chat=chat).exists()
    assert ProjectDocument.objects.filter(project=project, file_name="memo.pdf").exists()


@pytest.mark.django_db
def test_send_message_without_project_creates_attachment(
    auth_client, chat, sample_pdf, media_root, monkeypatch
):
    monkeypatch.setattr(
        "apps.chats.viewsets.parse_message_attachment_task.delay",
        lambda *a, **kw: None,
    )

    response = auth_client.post(
        f"{CHAT_URL}{chat.id}/send_message/",
        {"content": "regular file", "files": [sample_pdf("report.pdf")]},
        format="multipart",
    )

    assert response.status_code == 201
    attachment = MessageAttachment.objects.filter(message__chat=chat).first()
    assert attachment is not None
    assert attachment.file_name == "report.pdf"


@pytest.mark.django_db
def test_messages_endpoint_returns_paginated_history(auth_client, user, chat):
    Message.objects.create(chat=chat, sender=user, content="first", role="user")
    Message.objects.create(chat=chat, sender=user, content="second", role="user")

    response = auth_client.get(f"{CHAT_URL}{chat.id}/messages/")

    assert response.status_code == 200

    items = response.data if isinstance(response.data, list) else response.data.get("results", [])
    assert len(items) == 2
    assert items[0]["content"] == "first"


@pytest.mark.django_db
def test_send_message_without_content_returns_400(auth_client, chat):
    response = auth_client.post(
        f"{CHAT_URL}{chat.id}/send_message/",
        {},
        format="json",
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_pin_chat_toggles_is_pinned(auth_client, chat):
    assert chat.is_pinned is False

    response = auth_client.post(f"{CHAT_URL}{chat.id}/pin/")

    assert response.status_code == 200
    assert response.data["is_pinned"] is True

    response = auth_client.post(f"{CHAT_URL}{chat.id}/pin/")
    assert response.status_code == 200
    assert response.data["is_pinned"] is False


@pytest.mark.django_db
def test_pin_other_user_chat_returns_404(auth_client, other_chat):
    response = auth_client.post(f"{CHAT_URL}{other_chat.id}/pin/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_load_more_messages_returns_paginated_history(auth_client, user, chat):
    messages = [
        Message.objects.create(chat=chat, sender=user, content=f"msg {i}", role="user")
        for i in range(5)
    ]

    response = auth_client.get(f"{CHAT_URL}{chat.id}/messages/more/")

    assert response.status_code == 200
    assert "messages" in response.data
    assert "has_more" in response.data
    assert response.data["has_more"] is False
    assert len(response.data["messages"]) == 5


@pytest.mark.django_db
def test_load_more_messages_before_id(auth_client, user, chat):
    msgs = [
        Message.objects.create(chat=chat, sender=user, content=f"msg {i}", role="user")
        for i in range(5)
    ]
    pivot_id = msgs[3].id

    response = auth_client.get(f"{CHAT_URL}{chat.id}/messages/more/?before_id={pivot_id}")

    assert response.status_code == 200
    returned_ids = [m["id"] for m in response.data["messages"]]
    assert all(mid < pivot_id for mid in returned_ids)


@pytest.mark.django_db
def test_load_more_messages_invalid_before_id_returns_400(auth_client, chat):
    response = auth_client.get(f"{CHAT_URL}{chat.id}/messages/more/?before_id=abc")
    assert response.status_code == 400


@pytest.mark.django_db
def test_generate_ai_response_no_user_messages_returns_400(auth_client, chat):
    response = auth_client.post(f"{CHAT_URL}{chat.id}/messages/ai-response/", {}, format="json")
    assert response.status_code == 400
    assert "detail" in response.data


@pytest.mark.django_db
def test_generate_ai_response_queues_task(auth_client, user, chat, monkeypatch):
    Message.objects.create(chat=chat, sender=user, content="Вопрос", role="user")

    queued = {}

    def fake_delay(chat_id, user_id, regen_id, interact_type):
        queued["chat_id"] = chat_id
        queued["user_id"] = user_id
        queued["interact_type"] = interact_type

        class FakeTask:
            id = "fake-task-id"

        return FakeTask()

    monkeypatch.setattr(
        "apps.chats.tasks.generate_ai_response_task.delay",
        fake_delay,
    )

    response = auth_client.post(f"{CHAT_URL}{chat.id}/messages/ai-response/", {}, format="json")

    assert response.status_code == 202
    assert response.data["status"] == "queued"
    assert "task_id" in response.data
    assert queued["chat_id"] == chat.id
    assert queued["user_id"] == user.id


@pytest.mark.django_db
def test_generate_ai_response_passes_interact_type(auth_client, user, chat, monkeypatch):
    Message.objects.create(chat=chat, sender=user, content="Составь договор", role="user")

    queued = {}

    def fake_delay(chat_id, user_id, regen_id, interact_type):
        queued["interact_type"] = interact_type

        class FakeTask:
            id = "t"

        return FakeTask()

    monkeypatch.setattr("apps.chats.tasks.generate_ai_response_task.delay", fake_delay)

    auth_client.post(
        f"{CHAT_URL}{chat.id}/messages/ai-response/",
        {"interact_type": "generate_doc"},
        format="json",
    )

    assert queued["interact_type"] == "generate_doc"


@pytest.mark.django_db
def test_generate_ai_response_unknown_interact_type_defaults_to_analysis(
    auth_client, user, chat, monkeypatch
):
    Message.objects.create(chat=chat, sender=user, content="Вопрос", role="user")

    queued = {}

    def fake_delay(chat_id, user_id, regen_id, interact_type):
        queued["interact_type"] = interact_type

        class FakeTask:
            id = "t"

        return FakeTask()

    monkeypatch.setattr("apps.chats.tasks.generate_ai_response_task.delay", fake_delay)

    auth_client.post(
        f"{CHAT_URL}{chat.id}/messages/ai-response/",
        {"interact_type": "unknown_type"},
        format="json",
    )

    assert queued["interact_type"] == "analysis"


@pytest.mark.django_db
def test_send_message_with_pre_parsed_doc_creates_attachment(
    auth_client, user, chat, sample_pdf, media_root, monkeypatch
):
    from apps.documents.models import UploadedDocument

    doc = UploadedDocument.objects.create(
        user=user,
        file=sample_pdf("parsed.pdf"),
        file_name="parsed.pdf",
        file_size=100,
        mime_type="application/pdf",
        status=UploadedDocument.Status.COMPLETED,
        extracted_text="Текст из документа",
    )

    monkeypatch.setattr(
        "channels.layers.get_channel_layer",
        lambda: type("L", (), {"group_send": lambda self, g, p: None})(),
    )
    monkeypatch.setattr(
        "asgiref.sync.async_to_sync",
        lambda f: f,
    )

    response = auth_client.post(
        f"{CHAT_URL}{chat.id}/send_message/",
        {"content": "Вот документ", "pre_parsed_doc_ids": [str(doc.id)]},
        format="json",
    )

    assert response.status_code == 201
    assert MessageAttachment.objects.filter(
        message__chat=chat, extracted_text="Текст из документа"
    ).exists()
