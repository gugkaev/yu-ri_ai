from django.contrib import admin
from django.urls import path, include
from django.http import JsonResponse
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView, SpectacularRedocView
from apps.documents.viewsets import serve_protected_media

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", lambda r: JsonResponse({"status": "ok"}), name="health"),
    path("api/auth/", include("apps.users.urls")),
    path("api/email/", include("apps.email_verification.urls")),
    path("api/chat/", include("apps.chats.urls")),
    path("api/files/", include("apps.documents.urls")),
    path("api/projects/", include("apps.projects.urls")),
    path("api/media/<path:filepath>", serve_protected_media, name="serve_media"),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc"),
]
