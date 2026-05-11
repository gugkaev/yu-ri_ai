import pytest
from django.contrib.auth import get_user_model

USERS_URL = "/api/auth/users/"
ME_URL = "/api/auth/users/me/"
CHANGE_PASSWORD_URL = "/api/auth/users/change_password/"


@pytest.fixture
def admin_user(db):
    User = get_user_model()
    return User.objects.create_user(
        email="admin@example.com",
        username="adminuser",
        password="adminpass123",
        is_verified=True,
        is_staff=True,
    )


@pytest.fixture
def admin_client(admin_user):
    from rest_framework.test import APIClient

    client = APIClient()
    client.force_authenticate(user=admin_user)
    return client


@pytest.fixture
def second_user(db):
    User = get_user_model()
    return User.objects.create_user(
        email="second@example.com",
        username="seconduser",
        password="password123",
        is_verified=True,
    )


# ─── /api/auth/users/me/ ─────────────────────────────────────────────────────


@pytest.mark.django_db
def test_me_returns_current_user(auth_client, user):
    response = auth_client.get(ME_URL)

    assert response.status_code == 200
    assert response.data["email"] == user.email
    assert response.data["username"] == user.username


@pytest.mark.django_db
def test_me_unauthenticated_returns_401(api_client):
    assert api_client.get(ME_URL).status_code == 401


@pytest.mark.django_db
def test_me_patch_updates_username(auth_client, user):
    response = auth_client.patch(ME_URL, {"username": "NewName"}, format="json")

    assert response.status_code == 200
    user.refresh_from_db()
    assert user.username == "NewName"


@pytest.mark.django_db
def test_me_patch_username_too_short_returns_400(auth_client):
    response = auth_client.patch(ME_URL, {"username": "x"}, format="json")
    assert response.status_code == 400


# ─── /api/auth/users/change_password/ ────────────────────────────────────────


@pytest.mark.django_db
def test_change_password_success(auth_client, user):
    response = auth_client.post(
        CHANGE_PASSWORD_URL,
        {"old_password": "password123", "new_password": "newsecure456"},
        format="json",
    )

    assert response.status_code == 200
    assert "успешно" in response.data["message"].lower()

    user.refresh_from_db()
    assert user.check_password("newsecure456")


@pytest.mark.django_db
def test_change_password_wrong_old_password_returns_400(auth_client):
    response = auth_client.post(
        CHANGE_PASSWORD_URL,
        {"old_password": "wrongpassword", "new_password": "newsecure456"},
        format="json",
    )

    assert response.status_code == 400
    assert "old_password" in response.data


@pytest.mark.django_db
def test_change_password_too_short_new_password_returns_400(auth_client):
    response = auth_client.post(
        CHANGE_PASSWORD_URL,
        {"old_password": "password123", "new_password": "short"},
        format="json",
    )

    assert response.status_code == 400


@pytest.mark.django_db
def test_change_password_missing_fields_returns_400(auth_client):
    assert auth_client.post(CHANGE_PASSWORD_URL, {}, format="json").status_code == 400
    assert (
        auth_client.post(
            CHANGE_PASSWORD_URL, {"old_password": "password123"}, format="json"
        ).status_code
        == 400
    )


@pytest.mark.django_db
def test_change_password_unauthenticated_returns_401(api_client):
    response = api_client.post(
        CHANGE_PASSWORD_URL,
        {"old_password": "password123", "new_password": "newpass456"},
        format="json",
    )
    assert response.status_code == 401


# ─── /api/auth/users/ — Admin UserViewSet ─────────────────────────────────────


@pytest.mark.django_db
def test_admin_can_list_all_users(admin_client, user, second_user):
    response = admin_client.get(USERS_URL)

    assert response.status_code == 200
    items = response.data if isinstance(response.data, list) else response.data.get("results", [])
    emails = [u["email"] for u in items]
    assert user.email in emails
    assert second_user.email in emails


@pytest.mark.django_db
def test_non_admin_cannot_list_users(auth_client):
    response = auth_client.get(USERS_URL)
    assert response.status_code == 403


@pytest.mark.django_db
def test_unauthenticated_cannot_list_users(api_client):
    assert api_client.get(USERS_URL).status_code == 401


@pytest.mark.django_db
def test_admin_can_retrieve_user(admin_client, user):
    response = admin_client.get(f"{USERS_URL}{user.id}/")
    assert response.status_code == 200
    assert response.data["email"] == user.email


@pytest.mark.django_db
def test_admin_can_delete_user(admin_client, second_user):
    response = admin_client.delete(f"{USERS_URL}{second_user.id}/")

    assert response.status_code == 204
    assert not get_user_model().objects.filter(id=second_user.id).exists()


@pytest.mark.django_db
def test_admin_search_by_email(admin_client, user, second_user):
    response = admin_client.get(f"{USERS_URL}?search={user.email}")

    assert response.status_code == 200
    items = response.data if isinstance(response.data, list) else response.data.get("results", [])
    assert any(u["email"] == user.email for u in items)
