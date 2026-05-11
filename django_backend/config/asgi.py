"""ASGI entrypoint.

We use Channels' ProtocolTypeRouter configured in `config.routing`.
"""

import os

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

from django.core.asgi import get_asgi_application


django_asgi_app = get_asgi_application()

try:

    from .routing import application
except Exception:

    application = django_asgi_app
