import { ApiError } from "@/types/auth.types";

// Преобразование ошибок API в понятные сообщения
export const handleApiError = (error: unknown): string => {
    
    // Если это объект с ошибками
    if (error && typeof error === 'object') {
        const errorObj = error as Record<string, unknown>;
        
        // Проверяем, есть ли detail
        if ('detail' in errorObj) {
            const detail = errorObj.detail;
            
            // Если detail - это объект с ошибками полей (например, {email: ["error"]})
            if (detail && typeof detail === 'object' && !Array.isArray(detail) && !('msg' in detail)) {
                const fieldErrors = detail as Record<string, unknown>;
                
                // Ищем первую ошибку поля
                for (const [, value] of Object.entries(fieldErrors)) {
                    if (Array.isArray(value) && value.length > 0) {
                        const errorMessage = String(value[0]);
                        
                        // Переводим типичные сообщения об ошибках
                        const messageTranslations: Record<string, string> = {
                            'user with this email already exists': 'Этот email уже зарегистрирован. Попробуйте войти или используйте другой email.',
                            'user with this email address already exists': 'Этот email уже зарегистрирован. Попробуйте войти или используйте другой email.',
                            'this field may not be blank': 'Это поле не может быть пустым',
                            'enter a valid email address': 'Введите корректный email адрес',
                            'this password is too short': 'Пароль слишком короткий',
                            'this password is too common': 'Пароль слишком простой',
                            'invalid credentials': 'Неверный email или пароль',
                            'no active account found with the given credentials': 'Неверный email или пароль',
                            'email is not verified': 'Email не подтвержден. Проверьте почту и введите код.',
                        };
                        
                        // Пытаемся найти перевод (игнорируя регистр)
                        const lowerErrorMessage = errorMessage.toLowerCase();
                        const translatedMessage = Object.entries(messageTranslations).find(
                            ([key]) => lowerErrorMessage.includes(key)
                        )?.[1] || errorMessage;
                        
                        return translatedMessage;
                    }
                }
            }
            
            const apiError = errorObj as ApiError;
            
            // Если detail это массив (FastAPI validation errors)
            if (Array.isArray(apiError.detail)) {
                const firstError = apiError.detail[0];
                if (firstError && typeof firstError === 'object' && 'msg' in firstError) {
                    const field = firstError.loc && firstError.loc.length > 1 
                        ? firstError.loc[firstError.loc.length - 1] 
                        : 'неизвестное поле';
                    return `${String(firstError.msg)} (${field})`;
                }
                return 'Ошибка валидации данных.';
            }
            
            // Если detail это объект (FastAPI validation error)
            if (typeof apiError.detail === 'object' && apiError.detail !== null && 'msg' in apiError.detail) {
                return String((apiError.detail).msg);
            }
            
            // Если detail это объект с ErrorDetail (Django REST Framework)
            if (typeof apiError.detail === 'object' && apiError.detail !== null && 'string' in apiError.detail) {
                const errorDetail = apiError.detail as { string: string; code?: string };
                return errorDetail.string;
            }
            
            // Если detail это строка
            let detailStr = typeof apiError.detail === 'string' ? apiError.detail : '';
            
            // Если это строка с Python-представлением ErrorDetail
            if (detailStr.includes('ErrorDetail(string=')) {
                const match = detailStr.match(/string='([^']+)'/);
                if (match && match[1]) {
                    detailStr = match[1];
                }
            }
            
            // Переводим типичные сообщения об ошибках
            const messageTranslations: Record<string, string> = {
                'неверные учетные данные': 'Неверный email или пароль',
                'invalid credentials': 'Неверный email или пароль',
                'no active account found with the given credentials': 'Неверный email или пароль',
                'email is not verified': 'Email не подтвержден. Проверьте почту и введите код.',
                'пользователь с таким email уже зарегистрирован': 'Этот email уже зарегистрирован. Попробуйте войти или используйте другой email.',
            };
            
            // Пытаемся найти перевод (игнорируя регистр)
            const lowerDetailStr = detailStr.toLowerCase();
            const translatedDetail = Object.entries(messageTranslations).find(
                ([key]) => lowerDetailStr.includes(key)
            )?.[1] || detailStr;
            
            // Обрабатываем разные статус-коды
            switch (apiError.status_code) {
                case 400:
                    return translatedDetail || 'Неверные данные. Проверьте введенную информацию.';
                case 401:
                    return translatedDetail || 'Неверный email или пароль.';
                case 403:
                    return translatedDetail || 'Доступ запрещен.';
                case 404:
                    return translatedDetail || 'Запрашиваемый ресурс не найден.';
                case 409:
                    return translatedDetail || 'Пользователь с таким email уже существует.';
                case 422:
                    return translatedDetail || 'Ошибка валидации данных.';
                case 500:
                    return translatedDetail || 'Ошибка сервера. Попробуйте позже.';
                default:
                    return translatedDetail || 'Произошла ошибка. Попробуйте позже.';
            }
        }
    }
    
    // Если это обычный Error объект
    if (error instanceof Error) {
        return error.message || 'Произошла ошибка. Попробуйте позже.';
    }
    
    // Ошибки сети
    if (error instanceof TypeError && error.message === 'Failed to fetch') {
        return 'Ошибка подключения к серверу. Проверьте интернет-соединение.';
    }
    
    // Общая ошибка
    return 'Произошла неизвестная ошибка. Попробуйте позже.';
};

