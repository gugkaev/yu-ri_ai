from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import register, login, refresh, verify
from .viewsets import UserViewSet

router = DefaultRouter()
router.register(r"users", UserViewSet, basename="user")

urlpatterns = [
    path("register/", register, name="register"),
    path("login/", login, name="login"),
    path("refresh/", refresh, name="refresh"),
    path("verify/", verify, name="verify"),
    path("", include(router.urls)),
]
