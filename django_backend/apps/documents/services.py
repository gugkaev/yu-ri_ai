"""
Сервисы для обработки документов

Использует Unstructured API через Docker для универсального парсинга всех форматов:
- PDF, DOCX, PPTX, XLSX, HTML, RTF, Images, и другие
- Автоматический выбор стратегии на основе типа файла
- Запускается в отдельном контейнере, не нагружает основное приложение
"""

import logging
import time
import os
from pathlib import Path
from typing import IO, Tuple, Dict
import mimetypes

import requests

try:
    import magic

    MAGIC_AVAILABLE = True
except ImportError:
    MAGIC_AVAILABLE = False
    logging.warning("python-magic not installed, MIME validation disabled")

from .models import UploadedDocument

logger = logging.getLogger("apps.documents")

ALLOWED_MIME_TYPES = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/vnd.ms-powerpoint",
    "application/rtf",
    "application/vnd.oasis.opendocument.text",
    "text/plain",
    "text/html",
    "text/csv",
    "image/jpeg",
    "image/png",
    "image/tiff",
    "image/bmp",
}

COMPLEX_TYPES = {
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
}

OCR_TYPES = {
    "image/jpeg",
    "image/png",
    "image/tiff",
    "image/bmp",
}


def _detect_strategy(filename: str, mime_type: str = None, force_strategy: str = None) -> str:

    if force_strategy and force_strategy != "auto":
        return force_strategy

    if not mime_type:
        mime_type, _ = mimetypes.guess_type(filename)

    if mime_type in OCR_TYPES:
        return "ocr_only"

    if mime_type in COMPLEX_TYPES:
        return "hi_res"

    return "fast"


def validate_file_mime_type(
    file_obj: IO[bytes], declared_mime: str = None
) -> Tuple[bool, str, str]:

    if not MAGIC_AVAILABLE:
        logger.warning("MIME validation skipped: python-magic not available")
        return (True, declared_mime or "application/octet-stream", "")

    try:

        _rewind_stream(file_obj)
        header = file_obj.read(8192)
        _rewind_stream(file_obj)

        mime = magic.Magic(mime=True)
        actual_mime = mime.from_buffer(header)

        if actual_mime not in ALLOWED_MIME_TYPES:
            return (False, actual_mime, f"Тип файла {actual_mime} не разрешен для загрузки")

        if declared_mime and declared_mime != actual_mime:
            logger.warning(
                f"MIME mismatch: declared={declared_mime}, actual={actual_mime}. "
                "Possible file extension spoofing attempt."
            )

        return (True, actual_mime, "")

    except Exception as e:
        logger.error(f"Failed to validate MIME type: {e}")

        return (False, "application/octet-stream", "Не удалось проверить тип файла")


def _rewind_stream(stream: IO[bytes]):
    try:
        stream.seek(0)
    except (AttributeError, OSError):
        pass


def _lang_to_api_format(lang: str) -> str:

    return lang.replace("+", ",") if lang else "rus,eng"


def parse_document(
    file_obj: IO[bytes], filename: str, lang: str = "rus+eng", http_timeout: int = 480
) -> Tuple[str, Dict]:

    start_time = time.time()
    api_url = os.getenv("UNSTRUCTURED_API_URL", "http://unstructured-api:8000").rstrip("/")

    _rewind_stream(file_obj)

    force_strategy = os.getenv("DOCUMENT_PARSE_STRATEGY", "auto")
    strategy = _detect_strategy(filename, force_strategy=force_strategy)

    safe_name = Path(filename).name if filename else "document.bin"
    detected_mime, _ = mimetypes.guess_type(safe_name)
    file_mime = detected_mime or "application/octet-stream"
    files = {"files": (safe_name, file_obj, file_mime)}
    files_to_skip = [] if strategy == "hi_res" else ["pdf", "jpg", "png"]
    data = [
        ("strategy", strategy),
        ("languages", _lang_to_api_format(lang)),
        ("coordinates", "false"),
        ("include_page_breaks", "false"),
        ("encoding", "utf-8"),
        *[("skip_infer_table_types", t) for t in files_to_skip],
    ]

    try:
        with requests.Session() as session:
            logger.info("Отправка '%s' (strategy=%s)", filename, strategy)
            response = session.post(
                f"{api_url}/general/v0/general", files=files, data=data, timeout=(10, http_timeout)
            )
            logger.info("Ответ: %s", response.status_code)
            response.raise_for_status()

            elements = response.json()
            text = "\n\n".join(elem.get("text", "") for elem in elements if elem.get("text"))

            is_pdf = filename.lower().endswith(".pdf")
            min_chars_threshold = int(os.getenv("DOCUMENT_MIN_CHARS_THRESHOLD", "100"))

            if strategy == "fast" and is_pdf and len(text) < min_chars_threshold:
                logger.warning(
                    "PDF '%s' содержит только %d символов, повторяю с hi_res", filename, len(text)
                )

                _rewind_stream(file_obj)

                data = [
                    ("strategy", "hi_res"),
                    ("languages", _lang_to_api_format(lang)),
                    ("coordinates", "false"),
                    ("include_page_breaks", "false"),
                    ("encoding", "utf-8"),
                ]
                response = session.post(
                    f"{api_url}/general/v0/general",
                    files={"files": (safe_name, file_obj, "application/octet-stream")},
                    data=data,
                    timeout=(10, http_timeout),
                )
                response.raise_for_status()
                elements = response.json()
                text = "\n\n".join(elem.get("text", "") for elem in elements if elem.get("text"))
                strategy = "hi_res"
                logger.info("После hi_res: %d символов", len(text))

            duration = time.time() - start_time
            metadata = {
                "strategy": strategy,
                "element_count": len(elements),
                "text_length": len(text),
                "duration_seconds": round(duration, 2),
                "lang": lang,
                "api_url": api_url,
            }

            logger.info("Успешно: %d символов за %.2fs", len(text), duration)
            return text, metadata

    except requests.Timeout as exc:
        logger.error("Таймаут запроса: %s", exc)
        raise Exception("Таймаут обработки документа") from exc
    except requests.RequestException as exc:
        logger.error("HTTP ошибка: %s", exc)
        raise Exception(f"Ошибка подключения к Unstructured API: {exc}") from exc
    except ValueError as exc:
        logger.error("Ошибка парсинга JSON ответа: %s", exc)
        raise Exception("Некорректный ответ от Unstructured API") from exc
    except Exception as exc:
        logger.error("Сбой обработки '%s': %s", filename, exc)
        raise Exception(f"Ошибка парсинга документа: {exc}") from exc


def process_document(document: UploadedDocument, lang: str = "rus+eng") -> bool:

    try:
        document.mark_processing()

        if not document.file:
            raise ValueError("Файл недоступен")

        document.file.open("rb")
        try:
            text, metadata = parse_document(document.file, document.file.name, lang)
        finally:
            document.file.close()

        document.mark_completed(
            extracted_text=text,
            pages_count=metadata.get("element_count", 0),
            processing_time=metadata.get("duration_seconds", 0.0),
        )
        logger.info(
            "Документ %s успешно обработан (%d символов)",
            document.id,
            metadata.get("text_length", 0),
        )
        return True

    except Exception as exc:
        error_msg = f"Ошибка обработки: {exc}"
        document.mark_failed(error_msg)
        logger.error("Ошибка обработки документа %s: %s", document.id, exc)
        return False
