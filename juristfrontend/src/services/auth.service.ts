import apiRequest from "@/lib/api/client";
import { AuthResponse, UserLogin, UserRegister, RegisterResponse, EmailVerifyResponse, User } from "@/types/auth.types";
import { saveToken, saveRefreshToken, removeToken, getRefreshToken } from "@/utils/token.utils";
import { API_BASE_URL } from "@/lib/api/endpoints";

// Сервис для работы с авторизацией
const authService = {
    login: async (credentials: UserLogin): Promise<AuthResponse> => {
        const response = await apiRequest<AuthResponse>('/api/auth/login/', {
            method: 'POST',
            body: JSON.stringify(credentials),
        });
        
        if (response.access_token) {
            saveToken(response.access_token);
        }
        
        if (response.refresh_token) {
            saveRefreshToken(response.refresh_token);
        }
        
        return response;
    },

    // Регистрация нового пользователя (теперь только отправляет код на почту)
    register: async (userData: UserRegister): Promise<RegisterResponse> => {
        const response = await apiRequest<RegisterResponse>('/api/auth/register/', {
            method: 'POST',
            body: JSON.stringify(userData),
        });
        
        return response;
    },

    resendVerificationCode: async (email: string): Promise<{ message: string }> => {
        const response = await apiRequest<{ message: string }>('/api/email/resend/', {
            method: 'POST',
            body: JSON.stringify({ email }),
        });
        return response;
    },

    // Верификация email через код
    verifyEmailCode: async (email: string, code: string): Promise<EmailVerifyResponse> => {
        const response = await apiRequest<EmailVerifyResponse>('/api/email/verify/', {
            method: 'POST',
            body: JSON.stringify({ email, code }),
        });
        
        // Если API вернул токены - сохраняем их
        if (response.access_token) {
            saveToken(response.access_token);
        }
        
        if (response.refresh_token) {
            saveRefreshToken(response.refresh_token);
        }
        
        return response;
    },

    // Обновить access токен используя refresh токен
    refreshToken: async (): Promise<string> => {
        const refreshToken = getRefreshToken();
        
        if (!refreshToken) {
            removeToken();
            throw {
                status_code: 401,
                detail: 'Сессия истекла. Пожалуйста, войдите снова.',
            };
        }

        const response = await fetch(`${API_BASE_URL}/api/auth/refresh/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ token: refreshToken }),
        });

        if (!response.ok) {
            removeToken();
            const errorData = await response.json().catch(() => ({
                detail: 'Не удалось обновить сессию'
            }));
            throw {
                status_code: response.status,
                detail: errorData.detail || 'Сессия истекла. Пожалуйста, войдите снова.',
            };
        }

        const data = await response.json();
        
        // Сохраняем новый access токен
        if (data.access_token) {
            saveToken(data.access_token);
            return data.access_token;
        }

        removeToken();
        throw {
            status_code: 500,
            detail: 'Ошибка обновления сессии. Пожалуйста, войдите снова.',
        };
    },

    // Получить данные текущего пользователя
    getCurrentUser: async (): Promise<User> => {
        const response = await apiRequest<User>('/api/auth/users/me/', {
            method: 'GET',
        });
        
        return response;
    },

    // Выход из системы
    logout: (): void => {
        removeToken();
    },
};

export default authService;

