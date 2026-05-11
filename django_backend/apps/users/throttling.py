from rest_framework.throttling import AnonRateThrottle


class AuthRateThrottle(AnonRateThrottle):
    """
    Строгое ограничение для критичных auth эндпоинтов (login, register)
    Защита от брутфорса паролей и массовой регистрации ботов
    """

    scope = "auth"

    def allow_request(self, request, view):
        if request.method != "POST":
            return True
        return super().allow_request(request, view)


from rest_framework.throttling import UserRateThrottle


class AiResponseThrottle(UserRateThrottle):
    """
    Ограничение числа AI-запросов для авторизованных пользователей.
    Защищает от злоупотребления AI-сервиса.
    """

    scope = "ai_response"
