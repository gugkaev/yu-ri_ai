import pytest
from django.utils import timezone
from datetime import timedelta

from apps.email_verification.models import EmailVerificationCode

VERIFY_URL = "/api/email/verify/"


@pytest.fixture
def unverified_user(db):
    from django.contrib.auth import get_user_model

    User = get_user_model()
    return User.objects.create_user(
        email="newbie@example.com",
        username="newbie",
        password="pass1234",
        is_verified=False,
    )


@pytest.fixture
def verification_code(unverified_user):
    return EmailVerificationCode.objects.create(
        user=unverified_user,
        code="123456",
        expires_at=timezone.now() + timedelta(hours=1),
    )


@pytest.mark.django_db
def test_verify_email_success(api_client, unverified_user, verification_code):
    response = api_client.post(
        VERIFY_URL,
        {"email": unverified_user.email, "code": verification_code.code},
        format="json",
    )

    assert response.status_code == 200
    assert "успешно" in response.data["message"].lower()

    unverified_user.refresh_from_db()
    assert unverified_user.is_verified is True

    verification_code.refresh_from_db()
    assert verification_code.is_used is True


@pytest.mark.django_db
def test_verify_email_wrong_code_returns_400(api_client, unverified_user, verification_code):
    response = api_client.post(
        VERIFY_URL,
        {"email": unverified_user.email, "code": "999999"},
        format="json",
    )

    assert response.status_code == 400
    unverified_user.refresh_from_db()
    assert unverified_user.is_verified is False


@pytest.mark.django_db
def test_verify_email_expired_code_returns_400(api_client, unverified_user):
    EmailVerificationCode.objects.create(
        user=unverified_user,
        code="777777",
        expires_at=timezone.now() - timedelta(minutes=1),
    )

    response = api_client.post(
        VERIFY_URL,
        {"email": unverified_user.email, "code": "777777"},
        format="json",
    )

    assert response.status_code == 400
    assert "истёк" in str(response.data).lower() or "истек" in str(response.data).lower()


@pytest.mark.django_db
def test_verify_email_already_used_code_returns_400(api_client, unverified_user):
    EmailVerificationCode.objects.create(
        user=unverified_user,
        code="111111",
        is_used=True,
        expires_at=timezone.now() + timedelta(hours=1),
    )

    response = api_client.post(
        VERIFY_URL,
        {"email": unverified_user.email, "code": "111111"},
        format="json",
    )

    assert response.status_code == 400


@pytest.mark.django_db
def test_verify_email_unknown_email_returns_400(api_client):
    response = api_client.post(
        VERIFY_URL,
        {"email": "ghost@nowhere.com", "code": "123456"},
        format="json",
    )

    assert response.status_code == 400


@pytest.mark.django_db
def test_verify_email_missing_fields_returns_400(api_client):
    assert api_client.post(VERIFY_URL, {}, format="json").status_code == 400
    assert api_client.post(VERIFY_URL, {"email": "a@b.com"}, format="json").status_code == 400
    assert api_client.post(VERIFY_URL, {"code": "123"}, format="json").status_code == 400


# ─── POST /api/email/resend/ ──────────────────────────────────────────────────

RESEND_URL = "/api/email/resend/"


@pytest.mark.django_db
def test_resend_sends_new_code_to_unverified_user(api_client, unverified_user, monkeypatch):
    monkeypatch.setattr(
        "apps.email_verification.tasks.send_verification_code_email_task.delay",
        lambda *a, **kw: None,
    )

    response = api_client.post(RESEND_URL, {"email": unverified_user.email}, format="json")

    assert response.status_code == 200
    assert "почту" in response.data["message"].lower()

    assert EmailVerificationCode.objects.filter(user=unverified_user, is_used=False).exists()


@pytest.mark.django_db
def test_resend_replaces_old_unused_code(
    api_client, unverified_user, verification_code, monkeypatch
):
    monkeypatch.setattr(
        "apps.email_verification.tasks.send_verification_code_email_task.delay",
        lambda *a, **kw: None,
    )

    response = api_client.post(RESEND_URL, {"email": unverified_user.email}, format="json")

    assert response.status_code == 200
    codes = EmailVerificationCode.objects.filter(user=unverified_user, is_used=False)
    assert codes.count() == 1
    assert codes.first().code != verification_code.code


@pytest.mark.django_db
def test_resend_returns_400_for_unknown_email(api_client):
    response = api_client.post(RESEND_URL, {"email": "nobody@example.com"}, format="json")
    assert response.status_code == 400


@pytest.mark.django_db
def test_resend_returns_400_for_already_verified_user(api_client, unverified_user, monkeypatch):
    unverified_user.is_verified = True
    unverified_user.save(update_fields=["is_verified"])

    response = api_client.post(RESEND_URL, {"email": unverified_user.email}, format="json")

    assert response.status_code == 400


@pytest.mark.django_db
def test_resend_returns_400_when_email_missing(api_client):
    response = api_client.post(RESEND_URL, {}, format="json")
    assert response.status_code == 400
