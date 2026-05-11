import pytest
from django.contrib.auth import get_user_model

REGISTER_URL = "/api/auth/register/"
LOGIN_URL = "/api/auth/login/"
REFRESH_URL = "/api/auth/refresh/"
VERIFY_URL = "/api/auth/verify/"


@pytest.fixture
def unverified_user(db):
    User = get_user_model()
    return User.objects.create_user(
        email="pending@example.com",
        username="pending",
        password="password123",
        is_verified=False,
    )


@pytest.fixture
def second_user(db):
    User = get_user_model()
    return User.objects.create_user(
        email="second@example.com",
        username="seconduser",
        password="password123",
        is_verified=True,
    )


@pytest.mark.django_db
def test_register_creates_user_and_returns_message(api_client, monkeypatch):
    monkeypatch.setattr(
        "apps.users.services.send_verification_code_email_task.delay",
        lambda *a, **kw: None,
    )
    payload = {
        "email": "newuser@example.com",
        "username": "newbie",
        "password": "securepass123",
    }

    response = api_client.post(REGISTER_URL, payload, format="json")

    assert response.status_code == 201
    assert response.data["success"] is True
    assert "Код подтверждения" in response.data["message"]
    assert get_user_model().objects.filter(email=payload["email"]).exists()


@pytest.mark.django_db
def test_register_duplicate_email_returns_400(api_client, user, monkeypatch):
    monkeypatch.setattr(
        "apps.users.services.send_verification_code_email_task.delay",
        lambda *a, **kw: None,
    )
    payload = {
        "email": user.email,
        "username": "other",
        "password": "securepass123",
    }

    response = api_client.post(REGISTER_URL, payload, format="json")

    assert response.status_code == 400


@pytest.mark.django_db
def test_register_invalid_email_returns_400(api_client):
    response = api_client.post(
        REGISTER_URL,
        {"email": "not-an-email", "username": "u", "password": "pass123"},
        format="json",
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_register_missing_fields_returns_400(api_client):
    assert api_client.post(REGISTER_URL, {}, format="json").status_code == 400
    assert api_client.post(REGISTER_URL, {"email": "a@b.com"}, format="json").status_code == 400


@pytest.mark.django_db
def test_login_returns_tokens_and_user_payload(api_client, user):
    payload = {"email": user.email, "password": "password123"}

    response = api_client.post(LOGIN_URL, payload, format="json")

    assert response.status_code == 200
    assert response.data["token_type"] == "bearer"
    assert "access_token" in response.data
    assert "refresh_token" in response.data
    assert response.data["user"]["email"] == user.email


@pytest.mark.django_db
def test_login_rejects_unverified_user(api_client, unverified_user):
    payload = {"email": unverified_user.email, "password": "password123"}

    response = api_client.post(LOGIN_URL, payload, format="json")

    assert response.status_code == 401
    assert "Email не подтвержден" in response.data["detail"]


@pytest.mark.django_db
def test_login_wrong_password_returns_401(api_client, user):
    response = api_client.post(
        LOGIN_URL, {"email": user.email, "password": "wrongpassword"}, format="json"
    )

    assert response.status_code == 401


@pytest.mark.django_db
def test_login_nonexistent_user_returns_401(api_client):
    response = api_client.post(
        LOGIN_URL, {"email": "nobody@example.com", "password": "password123"}, format="json"
    )

    assert response.status_code == 401


@pytest.mark.django_db
def test_refresh_issues_new_access_token(api_client, user):
    login_response = api_client.post(
        LOGIN_URL, {"email": user.email, "password": "password123"}, format="json"
    )
    refresh_token = login_response.data["refresh_token"]

    response = api_client.post(REFRESH_URL, {"token": refresh_token}, format="json")

    assert response.status_code == 200
    assert "access_token" in response.data
    assert response.data["token_type"] == "bearer"
    assert response.data["access_token"] != login_response.data["access_token"]


@pytest.mark.django_db
def test_refresh_with_invalid_token_returns_401(api_client):
    response = api_client.post(REFRESH_URL, {"token": "invalid"}, format="json")

    assert response.status_code == 401
    assert response.data["detail"] == "Invalid refresh token"


@pytest.mark.django_db
def test_verify_accepts_valid_access_token(api_client, user):

    from rest_framework_simplejwt.tokens import AccessToken

    token = str(AccessToken.for_user(user))

    response = api_client.post(VERIFY_URL, {"token": token}, format="json")

    assert response.status_code == 200
    assert response.data["detail"] == "Token is valid"


@pytest.mark.django_db
def test_verify_rejects_invalid_token(api_client):
    response = api_client.post(VERIFY_URL, {"token": "invalid"}, format="json")

    assert response.status_code == 401
    assert response.data["detail"] == "Token is invalid"


@pytest.mark.django_db
def test_protected_endpoints_require_auth(api_client):
    protected = [
        "/api/chat/",
        "/api/files/",
        "/api/projects/",
    ]
    for url in protected:
        response = api_client.get(url)
        assert response.status_code == 401, f"{url} должен требовать авторизацию"
