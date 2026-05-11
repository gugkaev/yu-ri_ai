import { API_BASE_URL } from "./endpoints";
import { getToken, saveToken, removeToken, getRefreshToken } from "@/utils/token.utils";

// --- Refresh lock + queue ---------------------------------------------------
// Гарантирует, что при одновременных 401 рефреш выполняется ровно один раз,
// а все остальные запросы ждут его завершения в очереди.

interface QueueItem {
    resolve: (token: string) => void;
    reject: (error: unknown) => void;
}

let isRefreshing = false;
let failedQueue: QueueItem[] = [];

function processQueue(error: unknown, token: string | null = null): void {
    failedQueue.forEach(({ resolve, reject }) => {
        if (error) {
            reject(error);
        } else {
            resolve(token!);
        }
    });
    failedQueue = [];
}

// ---------------------------------------------------------------------------

function redirectToLogin(): void {
    if (typeof window !== 'undefined') {
        window.location.href = '/login';
    }
}

async function refreshAccessToken(): Promise<string> {
    const refreshToken = getRefreshToken();

    if (!refreshToken) {
        removeToken();
        redirectToLogin();
        throw { status_code: 401, detail: 'Сессия истекла. Пожалуйста, войдите снова.' };
    }

    const response = await fetch(`${API_BASE_URL}/api/auth/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: refreshToken }),
    });

    if (!response.ok) {
        removeToken();
        redirectToLogin();
        throw { status_code: response.status, detail: 'Сессия истекла. Пожалуйста, войдите снова.' };
    }

    const data = await response.json();

    if (!data.access_token) {
        removeToken();
        redirectToLogin();
        throw { status_code: 500, detail: 'Ошибка обновления сессии. Пожалуйста, войдите снова.' };
    }

    saveToken(data.access_token);
    return data.access_token;
}

async function executeRequest<T>(endpoint: string, config: RequestInit): Promise<T> {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, config);

    if (!response.ok) {
        const responseText = await response.text();
        let errorData: unknown;
        try {
            errorData = JSON.parse(responseText);
        } catch {
            errorData = { detail: responseText || 'Произошла ошибка при выполнении запроса' };
        }

        if (
            errorData &&
            typeof errorData === 'object' &&
            !('detail' in errorData) &&
            !('message' in errorData)
        ) {
            throw { status_code: response.status, detail: errorData };
        }

        const err = errorData as Record<string, unknown>;
        throw {
            status_code: response.status,
            detail: err.detail || err.message || err || `Ошибка ${response.status}`,
        };
    }

    return response.json();
}

async function apiRequest<T>(
    endpoint: string,
    options: RequestInit = {}
): Promise<T> {
    const token = getToken();

    const config: RequestInit = {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(token && { 'Authorization': `Bearer ${token}` }),
            ...options.headers,
        },
    };

    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, config);

        if (
            response.status === 401 &&
            !endpoint.includes('/auth/login') &&
            !endpoint.includes('/auth/refresh')
        ) {
            // Рефреш уже идёт — встаём в очередь и ждём нового токена
            if (isRefreshing) {
                return new Promise<T>((resolve, reject) => {
                    failedQueue.push({
                        resolve: (newToken: string) => {
                            const retryConfig: RequestInit = {
                                ...config,
                                headers: {
                                    ...config.headers,
                                    'Authorization': `Bearer ${newToken}`,
                                },
                            };
                            executeRequest<T>(endpoint, retryConfig).then(resolve).catch(reject);
                        },
                        reject,
                    });
                });
            }

            // Первый получивший 401 — инициирует рефреш
            isRefreshing = true;
            try {
                const newToken = await refreshAccessToken();
                // Выпускаем все ожидающие запросы с новым токеном
                processQueue(null, newToken);

                const retryConfig: RequestInit = {
                    ...config,
                    headers: {
                        ...config.headers,
                        'Authorization': `Bearer ${newToken}`,
                    },
                };
                return await executeRequest<T>(endpoint, retryConfig);
            } catch (refreshError) {
                processQueue(refreshError, null);
                throw refreshError;
            } finally {
                isRefreshing = false;
            }
        }

        if (!response.ok) {
            const responseText = await response.text();
            let errorData: unknown;
            try {
                errorData = JSON.parse(responseText);
            } catch {
                errorData = { detail: responseText || 'Произошла ошибка при выполнении запроса' };
            }

            if (
                errorData &&
                typeof errorData === 'object' &&
                !('detail' in errorData) &&
                !('message' in errorData)
            ) {
                throw { status_code: response.status, detail: errorData };
            }

            const err = errorData as Record<string, unknown>;
            throw {
                status_code: response.status,
                detail: err.detail || err.message || err || `Ошибка ${response.status}`,
            };
        }

        if (response.status === 204 || response.headers.get('content-length') === '0') {
            return undefined as T;
        }
        const text = await response.text();
        if (!text) return undefined as T;
        return JSON.parse(text) as T;
    } catch (error) {
        if (error instanceof TypeError) {
            throw {
                status_code: 0,
                detail: 'Ошибка подключения к серверу. Проверьте интернет-соединение.',
            };
        }
        throw error;
    }
}

export default apiRequest;