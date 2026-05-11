from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .viewsets import UploadedDocumentViewSet

router = DefaultRouter()
router.register(r"", UploadedDocumentViewSet, basename="uploadeddocument")

urlpatterns = [
    path("", include(router.urls)),
]
