from django.urls import re_path
from django.core.asgi import get_asgi_application
from channels.routing import ProtocolTypeRouter, URLRouter
from channels.auth import AuthMiddlewareStack
from apps.users.token_auth_middleware import TokenAuthMiddleware


from apps.chats.consumers import NotificationsConsumer

django_asgi_app = get_asgi_application()

websocket_urlpatterns = [
    re_path(r"ws/notifications/?$", NotificationsConsumer.as_asgi()),
]


def TokenAuthMiddlewareStack(inner):
    return TokenAuthMiddleware(AuthMiddlewareStack(inner))


application = ProtocolTypeRouter(
    {
        "http": django_asgi_app,
        "websocket": TokenAuthMiddlewareStack(URLRouter(websocket_urlpatterns)),
    }
)
