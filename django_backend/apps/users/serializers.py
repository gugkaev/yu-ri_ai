from rest_framework import serializers
from .models import User


class UserCreateSerializer(serializers.ModelSerializer):

    password = serializers.CharField(min_length=8, write_only=True)

    class Meta:
        model = User
        fields = ("id", "username", "email", "password")
        extra_kwargs = {"password": {"write_only": True}, "email": {"required": True}}

    def validate_username(self, value):
        if len(value) < 2:
            raise serializers.ValidationError("Имя пользователя должно быть не менее 2 символов")
        if len(value) > 50:
            raise serializers.ValidationError("Имя пользователя должно быть не более 50 символов")
        return value.strip()

    def validate_password(self, value):
        if len(value) < 8:
            raise serializers.ValidationError("Пароль должен быть не менее 8 символов")
        return value

    def create(self, validated_data):
        password = validated_data.pop("password")
        user = User.objects.create_user(**validated_data)
        user.set_password(password)
        user.save()
        return user


class UserListSerializer(serializers.ModelSerializer):

    class Meta:
        model = User
        fields = ["id", "username", "email", "is_active", "last_login"]


class UserSerializer(serializers.ModelSerializer):

    class Meta:
        model = User
        fields = ["id", "email", "username", "is_active", "last_login"]


class LoginSerializer(serializers.Serializer):

    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)


class TokenSerializer(serializers.Serializer):

    access_token = serializers.CharField()
    token_type = serializers.CharField(default="bearer")


class TokenPairSerializer(serializers.Serializer):

    access_token = serializers.CharField()
    refresh_token = serializers.CharField()
    token_type = serializers.CharField(default="bearer")


class ChangePasswordSerializer(serializers.Serializer):

    old_password = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True, min_length=8)

    def validate_new_password(self, value):

        if len(value) < 8:
            raise serializers.ValidationError("Пароль должен содержать минимум 8 символов")
        return value
