/**
 * WebSocket сервис для получения уведомлений в реальном времени
 */

import { getToken, getRefreshToken, saveToken, removeToken } from '@/utils/token.utils';

type WebSocketMessageHandler = (data: any) => void;
type WebSocketEventType = 'chat.message' | 'chat.ai_error' | 'attachment.processed' | 'project_document.processed' | 'document.processed';

// Обновляет access-токен через refresh и возвращает новый токен.
// Если refresh невозможен — возвращает null.
async function refreshToken(): Promise<string | null> {
    const refreshToken = getRefreshToken();
    if (!refreshToken) return null;

    try {
        const apiBase = process.env.NEXT_PUBLIC_API_URL || '';
        const response = await fetch(`${apiBase}/api/auth/refresh/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: refreshToken }),
        });
        if (!response.ok) {
            removeToken();
            return null;
        }
        const data = await response.json();
        if (data.access_token) {
            saveToken(data.access_token);
            return data.access_token;
        }
        removeToken();
        return null;
    } catch {
        return null;
    }
}

class WebSocketService {
    private ws: WebSocket | null = null;
    private handlers: Map<WebSocketEventType, Set<WebSocketMessageHandler>> = new Map();
    private reconnectAttempts = 0;
    private maxReconnectAttempts = 5;
    private reconnectDelay = 3000;
    private isConnecting = false;
    private shouldReconnect = true;

    /**
     * Подключение к WebSocket серверу
     */
    connect(): Promise<void> {
        return new Promise((resolve, reject) => {
            if (this.ws?.readyState === WebSocket.OPEN) {
                resolve();
                return;
            }

            if (this.isConnecting) {
                resolve();
                return;
            }

            const token = getToken();
            if (!token) {
                reject(new Error('No auth token available'));
                return;
            }

            this.isConnecting = true;
            this.shouldReconnect = true;

            // Определяем WebSocket URL
            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            const host = process.env.NEXT_PUBLIC_WS_URL || window.location.host;
            const wsUrl = `${protocol}//${host}/ws/notifications/?token=${token}`;

            try {
                this.ws = new WebSocket(wsUrl);

                this.ws.onopen = () => {
                    this.isConnecting = false;
                    this.reconnectAttempts = 0;
                    resolve();
                };

                this.ws.onmessage = (event) => {
                    try {
                        const data = JSON.parse(event.data);
                        this.handleMessage(data);
                    } catch (error) {
                        console.error('Ошибка парсинга сообщения:', error);
                    }
                };

                this.ws.onerror = (error) => {
                    console.error('WebSocket error:', error);
                    this.isConnecting = false;
                };

                this.ws.onclose = (event) => {
                    this.isConnecting = false;
                    this.ws = null;

                    if (!this.shouldReconnect || this.reconnectAttempts >= this.maxReconnectAttempts) {
                        return;
                    }

                    this.reconnectAttempts++;

                    // Код 4001 / 4003 или HTTP 403 при апгрейде означает отказ из-за токена.
                    // Перед реконнектом обновляем токен.
                    const needsRefresh = event.code === 4001 || event.code === 4003 || event.code === 1006;
                    const delay = this.reconnectDelay * this.reconnectAttempts;

                    setTimeout(async () => {
                        if (needsRefresh) {
                            const newToken = await refreshToken();
                            if (!newToken) {
                                // Токен не удалось обновить — останавливаем реконнект
                                this.reconnectAttempts = this.maxReconnectAttempts;
                                return;
                            }
                        }
                        this.connect().catch(err => console.error('WebSocket reconnection error:', err));
                    }, delay);
                };
            } catch (error) {
                this.isConnecting = false;
                reject(error);
            }
        });
    }

    /**
     * Отключение от WebSocket сервера
     */
    disconnect(): void {
        this.shouldReconnect = false;
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        this.handlers.clear();
    }

    /**
     * Подписка на события
     */
    on(eventType: WebSocketEventType, handler: WebSocketMessageHandler): () => void {
        if (!this.handlers.has(eventType)) {
            this.handlers.set(eventType, new Set());
        }
        this.handlers.get(eventType)!.add(handler);

        // Возвращаем функцию для отписки
        return () => {
            const handlers = this.handlers.get(eventType);
            if (handlers) {
                handlers.delete(handler);
            }
        };
    }

    /**
     * Отписка от события
     */
    off(eventType: WebSocketEventType, handler: WebSocketMessageHandler): void {
        const handlers = this.handlers.get(eventType);
        if (handlers) {
            handlers.delete(handler);
        }
    }

    /**
     * Обработка входящего сообщения
     */
    private handleMessage(data: any): void {
        const eventType = data.type as WebSocketEventType;
        const handlers = this.handlers.get(eventType);

        if (handlers && handlers.size > 0) {
            handlers.forEach(handler => {
                try {
                    handler(data);
                } catch (error) {
                    console.error(`Handler error for ${eventType}:`, error);
                }
            });
        }
    }

    /**
     * Проверка состояния подключения
     */
    isConnected(): boolean {
        return this.ws?.readyState === WebSocket.OPEN;
    }
}

// Экспортируем singleton
const websocketService = new WebSocketService();
export default websocketService;
