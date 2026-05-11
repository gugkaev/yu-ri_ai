from django.urls import path
from . import views

urlpatterns = [
    path("verify/", views.verify_email, name="verify_email"),
    path("resend/", views.resend_email, name="resend_email"),
]
