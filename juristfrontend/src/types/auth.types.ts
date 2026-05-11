// Интерфейс для пользователя (по документации /api/auth/users/me/)
export interface User {
    id: number;
    username: string;
    email: string;
}

// Данные для логина
export interface UserLogin {
    email: string;
    password: string;
}

// Данные для регистрации (отправка на API)
export interface UserRegister {
    username: string;
    email: string;
    password: string;
}

// Данные для регистрации с подтверждением пароля (для формы)
export interface UserRegisterForm extends UserRegister {
    passwordConfirm: string;
}

// Ответ от API после регистрации
export interface RegisterResponse {
    message: string;
}

// Данные для верификации email кодом
export interface EmailVerifyCode {
    email: string;
    code: string;
}

// Ответ от API после верификации email
export interface EmailVerifyResponse {
    message?: string;
    access_token?: string;
    refresh_token?: string;
    token_type?: string;
}

// Ответ от API после успешной авторизации
export interface AuthResponse {
    access_token: string;
    refresh_token: string;
    token_type: string;
}

// Ответ с ошибкой от API
export interface ApiError {
    detail?: string | ValidationError[] | { msg: string };
    status_code?: number;
    // Ошибки полей (например, {email: ["User with this email already exists"]})
    [key: string]: unknown;
}

// Структура ошибки валидации от FastAPI
export interface ValidationError {
    type: string;
    loc: (string | number)[];
    msg: string;
    input?: unknown;
    ctx?: Record<string, unknown>;
    url?: string;
}
