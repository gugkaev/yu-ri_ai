import pytest

from apps.documents.models import UploadedDocument
from apps.documents.tasks import parse_document_task


def _make_doc(user, sample_pdf, name="task.pdf", status=UploadedDocument.Status.PENDING):
    return UploadedDocument.objects.create(
        user=user,
        file=sample_pdf(name),
        file_name=name,
        file_size=100,
        mime_type="application/pdf",
        status=status,
    )


def _patch_task(monkeypatch, fake_parse, sent_messages):

    class DummyLayer:
        def group_send(self, group_name, payload):
            sent_messages["group"] = group_name
            sent_messages["payload"] = payload

    def fake_async(func):
        def _wrapper(*args, **kwargs):
            return func(*args, **kwargs)

        return _wrapper

    monkeypatch.setattr("apps.documents.services.parse_document", fake_parse)
    monkeypatch.setattr("apps.documents.tasks.get_channel_layer", lambda: DummyLayer())
    monkeypatch.setattr("apps.documents.tasks.async_to_sync", fake_async)


@pytest.mark.django_db
def test_parse_document_task_marks_document_completed(user, sample_pdf, media_root, monkeypatch):
    document = _make_doc(user, sample_pdf)

    def fake_parse(file_obj, filename, lang="rus+eng"):
        return ("parsed text", {"element_count": 3, "duration_seconds": 0.5})

    sent_messages = {}
    _patch_task(monkeypatch, fake_parse, sent_messages)

    result = parse_document_task(document.id)
    document.refresh_from_db()

    assert result["status"] == "ok"
    assert document.status == UploadedDocument.Status.COMPLETED
    assert document.extracted_text == "parsed text"
    assert sent_messages["group"] == f"user_{document.user_id}"
    assert sent_messages["payload"]["document_id"] == document.id


@pytest.mark.django_db
def test_parse_document_task_marks_failed_on_parse_error(user, sample_pdf, media_root, monkeypatch):
    document = _make_doc(user, sample_pdf, name="fail.pdf")

    def exploding_parse(file_obj, filename, lang="rus+eng"):
        raise RuntimeError("Unstructured API unavailable")

    sent_messages = {}
    _patch_task(monkeypatch, exploding_parse, sent_messages)

    import pytest as _pytest

    with _pytest.raises(Exception):
        parse_document_task(document.id)

    document.refresh_from_db()
    assert document.status == UploadedDocument.Status.FAILED


@pytest.mark.django_db
def test_parse_document_task_handles_missing_document(monkeypatch):
    import pytest as _pytest

    with _pytest.raises(Exception):
        parse_document_task(999_999_999)


@pytest.mark.django_db
def test_parse_document_task_transitions_through_processing(
    user, sample_pdf, media_root, monkeypatch
):
    document = _make_doc(user, sample_pdf, name="progress.pdf")

    states = []

    def recording_parse(file_obj, filename, lang="rus+eng"):
        document.refresh_from_db()
        states.append(document.status)
        return ("text", {"element_count": 1, "duration_seconds": 0.1})

    sent_messages = {}
    _patch_task(monkeypatch, recording_parse, sent_messages)

    parse_document_task(document.id)

    assert UploadedDocument.Status.PROCESSING in states


@pytest.mark.django_db
def test_parse_document_task_ws_payload_contains_required_fields(
    user, sample_pdf, media_root, monkeypatch
):
    document = _make_doc(user, sample_pdf, name="ws_check.pdf")

    def fake_parse(file_obj, filename, lang="rus+eng"):
        return ("content", {"element_count": 2, "duration_seconds": 0.3})

    sent_messages = {}
    _patch_task(monkeypatch, fake_parse, sent_messages)

    parse_document_task(document.id)

    payload = sent_messages["payload"]
    assert "document_id" in payload
    assert "status" in payload
    assert payload["document_id"] == document.id
