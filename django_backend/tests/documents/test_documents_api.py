import pytest
from django.contrib.auth import get_user_model

from apps.documents.models import UploadedDocument

FILES_URL = "/api/files/"


def make_doc(user, sample_pdf, *, name="doc.pdf", status=UploadedDocument.Status.PENDING):
    return UploadedDocument.objects.create(
        user=user,
        file=sample_pdf(name),
        file_name=name,
        file_size=10,
        mime_type="application/pdf",
        status=status,
    )


@pytest.fixture
def other_user(db):
    User = get_user_model()
    return User.objects.create_user(
        email="docother@example.com",
        username="docotheruser",
        password="password123",
        is_verified=True,
    )


@pytest.mark.django_db
def test_list_documents_returns_only_own(auth_client, user, other_user, sample_pdf, media_root):
    own_doc = make_doc(user, sample_pdf, name="mine.pdf")
    other_doc = make_doc(other_user, sample_pdf, name="theirs.pdf")

    response = auth_client.get(FILES_URL)

    assert response.status_code == 200

    items = response.data if isinstance(response.data, list) else response.data.get("results", [])
    ids = [d["id"] for d in items]
    assert own_doc.id in ids
    assert other_doc.id not in ids


@pytest.mark.django_db
def test_list_documents_unauthenticated_returns_401(api_client):
    assert api_client.get(FILES_URL).status_code == 401


@pytest.mark.django_db
def test_upload_document_enqueues_parse_task(auth_client, sample_pdf, media_root, monkeypatch):
    captured = {}

    def immediate_on_commit(func, using=None):
        func()

    def fake_apply_async(args=(), kwargs=None, queue=None):
        captured["args"] = args
        captured["queue"] = queue

    monkeypatch.setattr("apps.documents.viewsets.transaction.on_commit", immediate_on_commit)
    monkeypatch.setattr(
        "apps.documents.tasks.parse_document_task.apply_async",
        fake_apply_async,
    )

    response = auth_client.post(FILES_URL, {"file": sample_pdf()}, format="multipart")

    assert response.status_code == 201
    assert captured["queue"] == "documents"
    assert captured["args"][0] == response.data["id"]


@pytest.mark.django_db
def test_retrieve_own_document(auth_client, user, sample_pdf, media_root):
    doc = make_doc(user, sample_pdf, name="view.pdf")

    response = auth_client.get(f"{FILES_URL}{doc.id}/")

    assert response.status_code == 200
    assert response.data["id"] == doc.id
    assert response.data["file_name"] == "view.pdf"


@pytest.mark.django_db
def test_retrieve_other_user_document_returns_404(auth_client, other_user, sample_pdf, media_root):
    doc = make_doc(other_user, sample_pdf, name="secret.pdf")
    response = auth_client.get(f"{FILES_URL}{doc.id}/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_delete_own_document(auth_client, user, sample_pdf, media_root):
    doc = make_doc(user, sample_pdf, name="del.pdf")

    response = auth_client.delete(f"{FILES_URL}{doc.id}/")

    assert response.status_code == 204
    assert not UploadedDocument.objects.filter(id=doc.id).exists()


@pytest.mark.django_db
def test_delete_other_user_document_returns_404(auth_client, other_user, sample_pdf, media_root):
    doc = make_doc(other_user, sample_pdf, name="nodelete.pdf")

    response = auth_client.delete(f"{FILES_URL}{doc.id}/")

    assert response.status_code == 404
    assert UploadedDocument.objects.filter(id=doc.id).exists()


@pytest.mark.django_db
def test_download_document_returns_file(auth_client, user, sample_pdf, media_root):
    doc = make_doc(user, sample_pdf, name="download.pdf", status=UploadedDocument.Status.COMPLETED)

    response = auth_client.get(f"{FILES_URL}{doc.id}/download/")

    assert response.status_code == 200


@pytest.mark.django_db
def test_download_other_user_document_returns_404(auth_client, other_user, sample_pdf, media_root):
    doc = make_doc(other_user, sample_pdf, name="foreign.pdf")
    response = auth_client.get(f"{FILES_URL}{doc.id}/download/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_stats_endpoint_reports_counts(auth_client, user, sample_pdf, media_root):
    make_doc(user, sample_pdf, name="one.pdf", status=UploadedDocument.Status.COMPLETED)
    make_doc(user, sample_pdf, name="two.pdf", status=UploadedDocument.Status.PENDING)

    response = auth_client.get(f"{FILES_URL}stats/")

    assert response.status_code == 200
    assert response.data["total_files"] == 2
    assert response.data["by_status"][UploadedDocument.Status.COMPLETED] == 1
    assert response.data["by_status"][UploadedDocument.Status.PENDING] == 1


@pytest.mark.django_db
def test_stats_doesnt_count_other_user_docs(auth_client, user, other_user, sample_pdf, media_root):
    make_doc(user, sample_pdf, name="my.pdf")
    make_doc(other_user, sample_pdf, name="not_mine.pdf")

    response = auth_client.get(f"{FILES_URL}stats/")

    assert response.status_code == 200
    assert response.data["total_files"] == 1


@pytest.mark.django_db
def test_reprocess_falls_back_to_sync_processing(
    auth_client, user, sample_pdf, media_root, monkeypatch
):
    document = make_doc(
        user, sample_pdf, name="retry.pdf", status=UploadedDocument.Status.COMPLETED
    )

    def boom(*args, **kwargs):
        raise RuntimeError("celery down")

    fallback_called = {}

    def fake_process(doc, lang):
        fallback_called["doc_id"] = doc.id
        fallback_called["lang"] = lang
        return True

    monkeypatch.setattr("apps.documents.tasks.parse_document_task.delay", boom)
    monkeypatch.setattr("apps.documents.viewsets.process_document", fake_process)

    response = auth_client.post(f"{FILES_URL}{document.id}/reprocess/", {"lang": "rus"})

    assert response.status_code == 200
    assert fallback_called["doc_id"] == document.id
    assert fallback_called["lang"] == "rus"


@pytest.mark.django_db
def test_reprocess_other_user_document_returns_404(auth_client, other_user, sample_pdf, media_root):
    doc = make_doc(other_user, sample_pdf, name="reprocess_other.pdf")
    response = auth_client.post(f"{FILES_URL}{doc.id}/reprocess/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_parse_endpoint_enqueues_task(auth_client, sample_pdf, media_root, monkeypatch):
    captured = {}

    def immediate_on_commit(func, using=None):
        func()

    def fake_apply_async(args=(), kwargs=None, queue=None):
        captured["queue"] = queue

    monkeypatch.setattr("apps.documents.viewsets.transaction.on_commit", immediate_on_commit)
    monkeypatch.setattr(
        "apps.documents.tasks.parse_document_task.apply_async",
        fake_apply_async,
    )

    response = auth_client.post(
        f"{FILES_URL}parse/", {"file": sample_pdf("parse_me.pdf")}, format="multipart"
    )

    assert response.status_code == 202
    assert "id" in response.data
    assert captured.get("queue") == "documents"


@pytest.mark.django_db
def test_result_endpoint_returns_status_and_text(auth_client, user, sample_pdf, media_root):
    doc = make_doc(user, sample_pdf, name="result.pdf", status=UploadedDocument.Status.COMPLETED)
    doc.extracted_text = "Extracted example text"
    doc.save(update_fields=["extracted_text"])

    response = auth_client.get(f"{FILES_URL}{doc.id}/result/")

    assert response.status_code == 200
    assert response.data["status"] == UploadedDocument.Status.COMPLETED
    assert response.data["extracted_text"] == "Extracted example text"


@pytest.mark.django_db
def test_result_endpoint_other_user_returns_404(auth_client, other_user, sample_pdf, media_root):
    doc = make_doc(other_user, sample_pdf, name="other_result.pdf")
    response = auth_client.get(f"{FILES_URL}{doc.id}/result/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_filter_by_status_completed(auth_client, user, sample_pdf, media_root):
    make_doc(user, sample_pdf, name="done.pdf", status=UploadedDocument.Status.COMPLETED)
    make_doc(user, sample_pdf, name="pend.pdf", status=UploadedDocument.Status.PENDING)

    response = auth_client.get(f"{FILES_URL}?status={UploadedDocument.Status.COMPLETED}")

    assert response.status_code == 200
    items = response.data if isinstance(response.data, list) else response.data.get("results", [])
    assert all(d["status"] == UploadedDocument.Status.COMPLETED for d in items)
    assert len(items) == 1


@pytest.mark.django_db
def test_search_by_filename(auth_client, user, sample_pdf, media_root):
    make_doc(user, sample_pdf, name="contract_2024.pdf")
    make_doc(user, sample_pdf, name="invoice_march.pdf")

    response = auth_client.get(f"{FILES_URL}?search=contract")

    assert response.status_code == 200
    items = response.data if isinstance(response.data, list) else response.data.get("results", [])
    assert len(items) == 1
    assert "contract" in items[0]["file_name"]
