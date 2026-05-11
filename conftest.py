import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.projects.models import Project
from apps.chats.models import Chat


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user(db):
    User = get_user_model()
    return User.objects.create_user(
        email="user@example.com",
        username="testuser",
        password="password123",
        is_verified=True,
    )


@pytest.fixture
def auth_client(user):
    client = APIClient()
    client.force_authenticate(user=user)
    return client


@pytest.fixture
def media_root(tmp_path, settings):
    settings.MEDIA_ROOT = tmp_path
    return tmp_path


@pytest.fixture
def sample_pdf():
    def _make(name="document.pdf", content=b"%PDF-1.4 test document"):
        return SimpleUploadedFile(name, content, content_type="application/pdf")

    return _make


@pytest.fixture
def project(user):
    return Project.objects.create(owner=user, name="Test Project")


@pytest.fixture
def chat(user):
    return Chat.objects.create(owner=user, title="Test Chat")
