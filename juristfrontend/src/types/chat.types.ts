// Типы для чата

// Вложение к сообщению
export interface Attachment {
    id: number;
    file_name: string;
    file_path: string;
    file_url: string;
    file_size: number;
    file_size_display: string;
    mime_type: string;
    uploaded_at: string;
    has_extracted_text: boolean;
}

// Сообщение в чате
export interface Message {
    id: number;
    content: string;
    role: 'user' | 'assistant';
    sender: number;
    sender_name: string;
    created_at: string;
    attachments: Attachment[];
    is_clarification?: boolean;
    is_clarification_answer?: boolean;
    variables?: Record<string, any>;
}

// Чат (список)
export interface Chat {
    id: number;
    title: string;
    owner: number;
    owner_name: string;
    created_at: string;
    updated_at: string;
    last_message_at: string | null;
    messages_count: number;
    is_pinned: boolean;
}

// Чат с сообщениями (детальный)
export interface ChatWithMessages extends Chat {
    messages: Message[];
    has_more_messages?: boolean;
}

// Запрос на создание чата
export interface CreateChatRequest {
    title: string;
}

// Запрос на отправку сообщения
export interface SendMessageRequest {
    content: string;
    files?: File[];
}

// Ответ после отправки сообщения (теперь возвращает полный объект сообщения)
export type SendMessageResponse = Message;

// Запрос на создание сообщения через /messages/
export interface CreateMessageRequest {
    content: string;
    role: 'user' | 'assistant';
}

/**
 * Прикреплённый файл с трекингом состояния парсинга
 * uploading — загружается на сервер
 * parsing   — Celery-таск в очереди
 * ready     — текст извлечён, можно отправлять сообщение
 * error     — ошибка загрузки/парсинга
 */
export interface PendingFile {
    file: File;
    status: 'uploading' | 'parsing' | 'ready' | 'error';
    documentId?: number;
    errorMsg?: string;
}

export interface ParsePdfResponse {
    text?: string;
    metadata?: {
        pages?: number;
        size?: number;
        parse_duration?: number;
    };
}

// Структура контента AI-сообщения типа "clarification"
export interface ClarificationContent {
    __type: 'clarification';
    questions: string[];
}

// Источник (норма закона) в ответе AI
export interface AiSource {
    atom_id: string;
    act_name: string;
    article: string;
    clause_text: string;
    article_full_text: string;
    relevance_score: number;
}

// Структура контента AI-сообщения типа "answer"
export interface AnswerContent {
    __type: 'answer';
    text: string;
    sources: AiSource[];
}

// Тип режима взаимодействия с AI
export type InteractType = 'analysis' | 'generate_doc';

// Структура контента AI-сообщения типа "document_generated"
export interface DocumentGeneratedContent {
    __type: 'document_generated';
    markdown_content: string;
    document_title: string;
    suggested_filename: string;
    warnings: string[];
}

/** Парсит content сообщения. Возвращает ClarificationContent, AnswerContent, DocumentGeneratedContent или null если это plain text */
export function parseMessageContent(content: string): ClarificationContent | AnswerContent | DocumentGeneratedContent | null;
export function parseMessageContent(message: Message): ClarificationContent | AnswerContent | DocumentGeneratedContent | null;
export function parseMessageContent(input: string | Message): ClarificationContent | AnswerContent | DocumentGeneratedContent | null {
    // Если передан полный объект Message, проверяем флаги
    if (typeof input === 'object' && 'content' in input) {
        const message = input as Message;
        
        // Если установлен флаг is_clarification, парсим как уточняющий вопрос
        if (message.is_clarification) {
            try {
                const data = JSON.parse(message.content);
                if (data && data.__type === 'clarification') {
                    return data as ClarificationContent;
                }
                // Если content не JSON, но флаг установлен - создаем объект
                if (typeof data === 'object' && data.questions) {
                    return { __type: 'clarification', questions: data.questions } as ClarificationContent;
                }
            } catch {
                // Если парсинг не удался, возможно это старый формат
            }
        }
        
        // Парсим content как обычно
        input = message.content;
    }
    
    // Парсинг обычного контента (строка или fallback)
    const content = input as string;
    try {
        const data = JSON.parse(content);
        if (data && (data.__type === 'clarification' || data.__type === 'answer' || data.__type === 'document_generated')) {
            return data as ClarificationContent | AnswerContent | DocumentGeneratedContent;
        }
    } catch {
        // not JSON
    }
    return null;
}

