import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';

/**
 * Конвертирует markdown-текст в DOCX File-объект (для открытия в DocumentEditor или скачивания).
 */
export async function markdownToDocxFile(markdown: string, suggestedFilename: string): Promise<File> {
    const lines = markdown.split('\n');
    const paragraphs: Paragraph[] = [];

    for (const raw of lines) {
        if (raw.startsWith('### ')) {
            paragraphs.push(new Paragraph({ text: raw.slice(4).trim(), heading: HeadingLevel.HEADING_3 }));
        } else if (raw.startsWith('## ')) {
            paragraphs.push(new Paragraph({ text: raw.slice(3).trim(), heading: HeadingLevel.HEADING_2 }));
        } else if (raw.startsWith('# ')) {
            paragraphs.push(new Paragraph({ text: raw.slice(2).trim(), heading: HeadingLevel.HEADING_1 }));
        } else if (raw.trim() === '' || raw.startsWith('---') || raw.startsWith('___')) {
            paragraphs.push(new Paragraph({ text: '' }));
        } else {
            paragraphs.push(new Paragraph({ children: parseInlineRuns(raw) }));
        }
    }

    const doc = new Document({ sections: [{ children: paragraphs }] });
    const blob = await Packer.toBlob(doc);

    // Очищаем имя файла, убираем .md если есть
    const baseName = suggestedFilename.replace(/\.md$/i, '').replace(/[<>:"/\\|?*]/g, '_') || 'document';
    return new File([blob], `${baseName}.docx`, {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
}

/** Парсит inline-разметку: **bold**, *italic*, ***bold+italic***, `code` */
function parseInlineRuns(text: string): TextRun[] {
    const runs: TextRun[] = [];
    const regex = /(\*\*\*.*?\*\*\*|\*\*.*?\*\*|\*.*?\*|`.*?`)/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
        if (match.index > lastIndex) {
            runs.push(new TextRun({ text: text.slice(lastIndex, match.index) }));
        }
        const part = match[0];
        if (part.startsWith('***') && part.endsWith('***')) {
            runs.push(new TextRun({ text: part.slice(3, -3), bold: true, italics: true }));
        } else if (part.startsWith('**') && part.endsWith('**')) {
            runs.push(new TextRun({ text: part.slice(2, -2), bold: true }));
        } else if (part.startsWith('*') && part.endsWith('*')) {
            runs.push(new TextRun({ text: part.slice(1, -1), italics: true }));
        } else if (part.startsWith('`') && part.endsWith('`')) {
            runs.push(new TextRun({ text: part.slice(1, -1), font: 'Courier New' }));
        } else {
            runs.push(new TextRun({ text: part }));
        }
        lastIndex = match.index + part.length;
    }

    if (lastIndex < text.length) {
        runs.push(new TextRun({ text: text.slice(lastIndex) }));
    }
    return runs.length > 0 ? runs : [new TextRun({ text })];
}
