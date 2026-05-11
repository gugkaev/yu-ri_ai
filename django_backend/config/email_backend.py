"""SMTP backend принудительно использующий IPv4."""

import socket
from django.core.mail.backends.smtp import EmailBackend


class IPv4SMTPEmailBackend(EmailBackend):
    """
    Стандартный Django SMTP backend с принудительным использованием IPv4.
    Нужен на VPS где Docker-сеть направляет DNS-резолюцию через IPv6,
    но провайдер блокирует исходящий IPv6-трафик на SMTP-порты.
    """

    def open(self):

        if not self.host:
            return False
        try:

            infos = socket.getaddrinfo(
                self.host,
                self.port,
                socket.AF_INET,
                socket.SOCK_STREAM,
            )
            if infos:

                self.host = infos[0][4][0]
        except socket.gaierror:
            pass
        return super().open()
