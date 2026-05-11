// Статус обработки файла
export type FileStatus = 'pending' | 'processing' | 'completed' | 'failed';

// Информация о загруженном файле
export interface UploadedFile {
    id: number;
    file_name: string;
    file_size: number;
    file_size_display: string;
    file_type: string;
    status: FileStatus;
    pages_count: number;
    processing_time: number;
    uploaded_at: string;
    processed_at: string | null;
    extracted_text: string | null;
    error_message: string | null;
}

// Запрос на загрузку файла
export interface UploadFileRequest {
    file: File;
    lang?: string;
}

// Ответ после загрузки файла
export interface UploadFileResponse {
    id: number;
    file_name: string;
    status: string;
    message: string;
    detail_url: string;
}

// Результат парсинга файла
export interface ParseFileResult {
    id: number;
    status: FileStatus;
    extracted_text: string | null;
    error_message: string | null;
    processed_at: string | null;
}

