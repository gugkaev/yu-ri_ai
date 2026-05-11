import apiRequest from "@/lib/api/client";
import { Chat, ChatWithMessages, Message, ParsePdfResponse, PendingFile, SendMessageResponse, InteractType } from "@/types/chat.types";
import { getToken } from "@/utils/token.utils";

const chatService = {
    // Получить список всех чатов
    getChats: async (): Promise<Chat[]> => {
        const response = await apiRequest<Chat[]>('/api/chat/', {
            method: 'GET',
        });
        return response;
    },

    // Создать новый чат
    createChat: async (title: string): Promise<Chat> => {
        const response = await apiRequest<Chat>('/api/chat/', {
            method: 'POST',
            body: JSON.stringify({ title }),
        });
        
        return response;
    },

    // Получить конкретный чат с сообщениями
    getChat: async (chatId: number): Promise<ChatWithMessages> => {
        const response = await apiRequest<ChatWithMessages>(`/api/chat/${chatId}/`, {
            method: 'GET',
        });
        return response;
    },

    // Удалить чат
    deleteChat: async (chatId: number): Promise<void> => {
        await apiRequest<void>(`/api/chat/${chatId}/`, {
            method: 'DELETE',
        });
    },

    // Обновить название чата
    updateChat: async (chatId: number, title: string): Promise<Chat> => {
        const response = await apiRequest<Chat>(`/api/chat/${chatId}/`, {
            method: 'PATCH',
            body: JSON.stringify({ title }),
        });
        return response;
    },

    // Закрепить / открепить чат (toggle)
    pinChat: async (chatId: number): Promise<Chat> => {
        const response = await apiRequest<Chat>(`/api/chat/${chatId}/pin/`, {
            method: 'POST',
        });
        return response;
    },

    // Получить сообщения чата
    getChatMessages: async (chatId: number): Promise<Message[]> => {
        const response = await apiRequest<Message[]>(`/api/chat/${chatId}/messages/`, {
            method: 'GET',
        });
        return response;
    },

    // Отправить сообщение в чат (с возможностью прикрепления файлов)
    sendMessage: async (chatId: number, content: string, files?: File[], preUploadedDocIds?: number[]): Promise<SendMessageResponse> => {
        const token = getToken();
        const hasFiles = files && files.length > 0;
        const hasPreParsed = preUploadedDocIds && preUploadedDocIds.length > 0;
        
        let response: Response;
        
        if (hasFiles) {
            // Есть файл-блобы — используем FormData
            const formData = new FormData();
            formData.append('content', content);
            files.forEach(file => formData.append('files', file));
            preUploadedDocIds?.forEach(id => formData.append('pre_parsed_doc_ids', id.toString()));

            response = await fetch(`/api/chat/${chatId}/send_message/`, {
                method: 'POST',
                headers: { ...(token && { 'Authorization': `Bearer ${token}` }) },
                body: formData,
            });
        } else if (hasPreParsed) {
            // Только pre-parsed ID — используем FormData чтобы backend видел их через getlist()
            const formData = new FormData();
            formData.append('content', content);
            preUploadedDocIds.forEach(id => formData.append('pre_parsed_doc_ids', id.toString()));

            response = await fetch(`/api/chat/${chatId}/send_message/`, {
                method: 'POST',
                headers: { ...(token && { 'Authorization': `Bearer ${token}` }) },
                body: formData,
            });
        } else {
            // Если нет файлов - используем JSON
            response = await fetch(`/api/chat/${chatId}/send_message/`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(token && { 'Authorization': `Bearer ${token}` }),
                },
                body: JSON.stringify({ content }),
            });
        }

        if (!response.ok) {
            const errorText = await response.text();
            let errorData;
            try {
                errorData = JSON.parse(errorText);
            } catch {
                errorData = { detail: errorText || 'Ошибка отправки сообщения' };
            }
            throw {
                status_code: response.status,
                detail: errorData.detail || `Ошибка ${response.status}`,
            };
        }

        return await response.json();
    },

    // Загрузить файл для предварительного парсинга (до отправки сообщения)
    uploadDocument: async (file: File): Promise<{ id: number; status: string; file_name: string }> => {
        const token = getToken();
        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch('/api/files/', {
            method: 'POST',
            headers: { ...(token && { 'Authorization': `Bearer ${token}` }) },
            body: formData,
        });

        if (!response.ok) {
            const err = await response.json().catch(() => ({}));
            throw { status_code: response.status, detail: err.detail || 'Ошибка загрузки файла' };
        }

        return response.json();
    },

    // Генерировать ответ ИИ (теперь асинхронно через Celery, ответ придёт через WS)
    generateAiResponse: async (chatId: number, regenerateMessageId?: number, interactType: InteractType = 'analysis'): Promise<void> => {
        await apiRequest<{task_id: string; status: string}>(`/api/chat/${chatId}/messages/ai-response/`, {
            method: 'POST',
            body: JSON.stringify({ regenerate_message_id: regenerateMessageId ?? null, interact_type: interactType }),
        });
    },

    // Загрузить более старые сообщения (пагинация истории)
    loadMoreMessages: async (chatId: number, beforeId: number): Promise<{messages: Message[]; has_more: boolean}> => {
        return apiRequest<{messages: Message[]; has_more: boolean}>(
            `/api/chat/${chatId}/messages/more/?before_id=${beforeId}`,
            { method: 'GET' }
        );
    },

    // Парсинг PDF файла
    parsePdf: async (file: File, lang?: string): Promise<ParsePdfResponse> => {
        const token = getToken();
        const formData = new FormData();
        formData.append('file', file);
        if (lang) {
            formData.append('lang', lang);
        }

        const response = await fetch('/api/files/parse/', {
            method: 'POST',
            headers: {
                ...(token && { 'Authorization': `Bearer ${token}` }),
            },
            body: formData,
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({
                detail: 'Ошибка парсинга PDF'
            }));
            throw {
                status_code: response.status,
                detail: errorData.detail || `Ошибка ${response.status}`,
            };
        }

        return await response.json();
    },
};

export default chatService;
