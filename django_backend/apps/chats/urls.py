from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .viewsets import ChatViewSet, MessageViewSet

router = DefaultRouter()
router.register(r"", ChatViewSet, basename="chat")
router.register(r"messages", MessageViewSet, basename="message")

urlpatterns = [
    path("", include(router.urls)),
]
