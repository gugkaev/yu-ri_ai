class FileSizeDisplayMixin:

    def get_file_size_display(self) -> str:
        size = self.file_size or 0
        for unit in ["Б", "КБ", "МБ", "ГБ"]:
            if size < 1024.0:
                return f"{size:.1f} {unit}"
            size /= 1024.0
        return f"{size:.1f} ТБ"
