// В режиме разработки используем локальный прокси, в продакшене - прямой URL или прокси
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "";

export const LOGIN_URL = `${API_BASE_URL}/api/auth/login/`;
export const REGISTER_URL = `${API_BASE_URL}/api/auth/register/`;
export const REFRESH_TOKEN_URL = `${API_BASE_URL}/api/auth/refresh/`;
export const EMAIL_VERIFY_URL = `${API_BASE_URL}/api/email/verify/`;

// Chat endpoints
export const CHAT_BASE_URL = `${API_BASE_URL}/api/chat`;
export const GET_CHATS_URL = `${CHAT_BASE_URL}/`;
export const CREATE_CHAT_URL = `${CHAT_BASE_URL}/`;
export const GET_CHAT_URL = (chatId: number) => `${CHAT_BASE_URL}/${chatId}/`;
export const DELETE_CHAT_URL = (chatId: number) => `${CHAT_BASE_URL}/${chatId}/`;
export const GET_CHAT_MESSAGES_URL = (chatId: number) => `${CHAT_BASE_URL}/${chatId}/messages/`;
export const SEND_MESSAGE_URL = (chatId: number) => `${CHAT_BASE_URL}/${chatId}/send_message/`;
export const GENERATE_AI_RESPONSE_URL = (chatId: number) => `${CHAT_BASE_URL}/${chatId}/messages/ai-response/`;

// Parse endpoints
export const PARSE_PDF_URL = `${API_BASE_URL}/api/parse/pdf/`;