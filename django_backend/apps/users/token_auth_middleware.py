from urllib.parse import parse_qs

from channels.db import database_sync_to_async
from channels.middleware import BaseMiddleware
from django.contrib.auth.models import AnonymousUser
from rest_framework_simplejwt.tokens import UntypedToken
from rest_framework_simplejwt.exceptions import TokenError, InvalidToken

from .models import User


def _decode_access_token(token: str) -> dict:

    try:
        validated = UntypedToken(token)
        return validated.payload
    except (TokenError, InvalidToken, Exception):
        return {}


@database_sync_to_async
def _get_user_by_payload(payload: dict):

    if not payload:
        return AnonymousUser()
    user_id = payload.get("user_id") or payload.get("id")
    email = payload.get("email")
    try:
        if user_id:
            return User.objects.get(pk=user_id)
        if email:
            return User.objects.get(email=email)
    except User.DoesNotExist:
        return AnonymousUser()


class TokenAuthMiddleware(BaseMiddleware):
    """ASGI middleware that authenticates via JWT token passed in query string.

    Usage: ws://host/ws/notifications/?token=JWT
    It decodes token using simplejwt (UntypedToken) and
    sets `scope['user']` to the corresponding User or AnonymousUser.
    """

    async def __call__(self, scope, receive, send):

        query_string = scope.get("query_string", b"").decode()
        qs = parse_qs(query_string)
        token = None
        if "token" in qs:
            token = qs.get("token")[0]
        else:

            token = qs.get("access_token", [None])[0]

        user = AnonymousUser()
        if token:
            try:
                payload = _decode_access_token(token)
                user = await _get_user_by_payload(payload)
            except Exception:
                user = AnonymousUser()

        scope["user"] = user
        return await super().__call__(scope, receive, send)
