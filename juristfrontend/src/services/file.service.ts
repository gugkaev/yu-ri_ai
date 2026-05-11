import { getToken } from "@/utils/token.utils";
import { UploadFileResponse, ParseFileResult } from "@/types/file.types";
import { API_BASE_URL } from "@/lib/api/endpoints";

const fileService = {
    // Парсинг файла без сохранения (POST /api/files/parse/)
    parseFile: async (file: File, lang: string = 'rus+eng'): Promise<UploadFileResponse> => {
        const token = getToken();
        const formData = new FormData();
        formData.append('file', file);
        formData.append('lang', lang);

        const response = await fetch(`${API_BASE_URL}/api/files/parse/`, {
            method: 'POST',
            headers: {
                ...(token && { 'Authorization': `Bearer ${token}` }),
            },
            body: formData,
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({
                detail: 'Ошибка парсинга файла'
            }));
            throw {
                status_code: response.status,
                detail: errorData.detail || errorData || `Ошибка ${response.status}`,
            };
        }

        return await response.json();
    },

    // Получить результат обработки файла (GET /api/files/{id}/result/)
    getParseResult: async (fileId: number): Promise<ParseFileResult> => {
        const token = getToken();

        const response = await fetch(`${API_BASE_URL}/api/files/${fileId}/result/`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                ...(token && { 'Authorization': `Bearer ${token}` }),
            },
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({
                detail: 'Ошибка получения результата'
            }));
            throw {
                status_code: response.status,
                detail: errorData.detail || `Ошибка ${response.status}`,
            };
        }

        return await response.json();
    },

    // Загрузить файл с сохранением (POST /api/files/)
    uploadFile: async (file: File, lang: string = 'rus+eng'): Promise<UploadFileResponse> => {
        const token = getToken();
        const formData = new FormData();
        formData.append('file', file);
        formData.append('lang', lang);

        const response = await fetch(`${API_BASE_URL}/api/files/`, {
            method: 'POST',
            headers: {
                ...(token && { 'Authorization': `Bearer ${token}` }),
            },
            body: formData,
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({
                detail: 'Ошибка загрузки файла'
            }));
            throw {
                status_code: response.status,
                detail: errorData.detail || `Ошибка ${response.status}`,
            };
        }

        return await response.json();
    },
};

export default fileService;

