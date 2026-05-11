from channels.generic.websocket import AsyncJsonWebsocketConsumer
import logging

logger = logging.getLogger("apps.chats.consumers")


class NotificationsConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        user = self.scope.get("user")
        logger.debug("WS connect attempt, scope user=%r", user)
        if not user or not user.is_authenticated:
            logger.debug("WS connection rejected: anonymous user")
            await self.close()
            return
        self.group_name = f"user_{user.id}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()
        logger.info("WS connected for user=%s group=%s", getattr(user, "id", None), self.group_name)

    async def disconnect(self, close_code):
        group_name = getattr(self, "group_name", None)
        if group_name:
            try:
                await self.channel_layer.group_discard(group_name, self.channel_name)
            except Exception:
                logger.exception("Error during group_discard")

    async def document_processed(self, event):

        logger.debug("Sending document.processed event to websocket: %s", event)
        await self.send_json(
            {
                "type": "document.processed",
                "document_id": event.get("document_id"),
                "status": event.get("status"),
                "message": event.get("message", ""),
            }
        )

    async def chat_message(self, event):

        logger.debug("Sending chat.message event to websocket: %s", event)
        await self.send_json(
            {
                "type": "chat.message",
                "message": event.get("message", {}),
            }
        )

    async def attachment_processed(self, event):

        logger.debug("Sending attachment.processed event to websocket: %s", event)
        await self.send_json(
            {
                "type": "attachment.processed",
                "attachment_id": event.get("attachment_id"),
                "message_id": event.get("message_id"),
                "chat_id": event.get("chat_id"),
                "file_name": event.get("file_name", ""),
                "chars": event.get("chars", 0),
                "status": event.get("status", ""),
            }
        )

    async def project_document_processed(self, event):

        logger.debug("Sending project_document.processed event to websocket: %s", event)
        await self.send_json(
            {
                "type": "project_document.processed",
                "project_id": event.get("project_id"),
                "document_id": event.get("document_id"),
                "file_name": event.get("file_name", ""),
                "chars": event.get("chars", 0),
                "status": event.get("status", ""),
            }
        )

    async def chat_ai_error(self, event):

        logger.debug("Sending chat.ai_error event to websocket: %s", event)
        await self.send_json(
            {
                "type": "chat.ai_error",
                "chat_id": event.get("chat_id"),
                "error": event.get("error", "AI сервис недоступен"),
            }
        )
