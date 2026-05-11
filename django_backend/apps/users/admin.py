from django.contrib import admin
from .models import User


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ("email", "username", "is_verified", "is_active", "is_staff")
    list_filter = ("is_verified", "is_active", "is_staff")
    search_fields = ("email", "username")
    readonly_fields = ("password",)
