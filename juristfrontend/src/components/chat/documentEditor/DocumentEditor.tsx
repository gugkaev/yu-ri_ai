'use client'
import { useState, DragEvent, useEffect, useRef, useCallback } from 'react';
import mammoth from 'mammoth';
import { Document, Packer, Paragraph, TextRun, AlignmentType } from 'docx';
import { saveAs } from 'file-saver';
import Image from "next/image";

interface DocumentEditorProps {
    file: File | null;
    onClose: () => void;
    onFileSelect: (file: File) => void;
}

export const Editor = () => {
    const [fontSize, setFontSize] = useState('3');
    const [fontFamily, setFontFamily] = useState('Montserrat');
    const [isFontDropdownOpen, setIsFontDropdownOpen] = useState(false);
    const [isSizeDropdownOpen, setIsSizeDropdownOpen] = useState(false);
    const fontDropdownRef = useRef<HTMLDivElement>(null);
    const sizeDropdownRef = useRef<HTMLDivElement>(null);

    const fontOptions = ['Montserrat', 'Arial', 'Times New Roman'];
    const sizeOptions = [
        { value: '1', label: '10' },
        { value: '2', label: '12' },
        { value: '3', label: '14' },
        { value: '4', label: '16' },
        { value: '5', label: '18' },
        { value: '6', label: '20' },
        { value: '7', label: '24' }
    ];

    // устарел (возможно заменить)
    const handleFormat = (command: string, value?: string) => {
        document.execCommand(command, false, value);
    };

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (fontDropdownRef.current && !fontDropdownRef.current.contains(event.target as Node)) {
                setIsFontDropdownOpen(false);
            }
            if (sizeDropdownRef.current && !sizeDropdownRef.current.contains(event.target as Node)) {
                setIsSizeDropdownOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    const handleSaveFile = async () => {
        const saveFunction = (window as Window & { saveDocumentEditor?: () => Promise<void> }).saveDocumentEditor;
        if (process.env.NODE_ENV === 'development') {
            console.log('handleSaveFile вызван, saveFunction:', saveFunction);
        }
        if (saveFunction) {
            await saveFunction();
        }
    };

    return (
        <div className='flex flex-row gap-0 w-full h-fit bg-transparent'>
            <div className='flex flex-row gap-[1.5vw] items-center justify-center pr-[1vw] border-r-1 border-[#FFFFFF1A]'>
                <Image
                    src='/editorImages/Vector_1.svg'
                    alt=''
                    width={7}
                    height={7}

                />

                <Image
                    src='/editorImages/Vector_2.svg'
                    alt=''
                    width={7}
                    height={7}

                />
            </div>

            <div className='flex flex-row items-center justify-center px-[1vw] border-r-1 border-[#FFFFFF1A]'>
                <Image
                    src='/editorImages/arrow-down-to-line.svg'
                    alt='download'
                    width={16}
                    height={16}
                    onClick={handleSaveFile}
                    title="Сохранить"
                    className="cursor-pointer"
                />
            </div>

                <div className='flex flex-row '>
                    <div className='relative w-[18vw] px-[1vw] border-r-1 border-[#FFFFFF1A]' ref={fontDropdownRef}>
                        <button
                            onClick={() => setIsFontDropdownOpen(!isFontDropdownOpen)}
                            className='bg-transparent text-white py-[0.2vw] text-[13px] w-full  text-left flex justify-between items-center hover:cursor-pointer'
                        >
                            <span>{fontFamily}</span>
                            <Image
                                src={'chatImages/dropdown.svg'}
                                alt={'dropdown'}
                                width={15}
                                height={15}
                            ></Image>
                        </button>
                        {isFontDropdownOpen && (
                            <div className='absolute top-full left-0 w-full px-[0.8vw] mt-[0.1vw] z-10'>
                                <div className={'bg-[#262626] rounded-[4px]'}>
                                    {fontOptions.map((font) => (
                                        <button
                                            key={font}
                                            onClick={() => {
                                                setFontFamily(font);
                                                handleFormat('fontName', font);
                                                setIsFontDropdownOpen(false);
                                            }}
                                            className='w-full text-left text-white rounded-[4px] px-[0.2vw] py-[0.2vw] text-[13px] hover:bg-[#FFFFFF1A] hover:cursor-pointer'
                                        >
                                            {font}
                                        </button>
                                    ))}
                                </div>

                            </div>
                        )}
                    </div>

                    <div className='relative px-[1vw] w-[4.5vw] border-r-1 border-[#FFFFFF1A]' ref={sizeDropdownRef}>
                        <button
                            onClick={() => setIsSizeDropdownOpen(!isSizeDropdownOpen)}
                            className='bg-transparent text-white py-[0.2vw]  text-[13px] w-full text-left flex justify-between items-center hover:cursor-pointer'
                        >
                            <span>{sizeOptions.find(s => s.value === fontSize)?.label}</span>
                            <Image
                                src={'chatImages/dropdown.svg'}
                                alt={'dropdown'}
                                width={15}
                                height={15}
                            ></Image>
                        </button>
                        {isSizeDropdownOpen && (
                            <div className='absolute top-full left-0 w-full px-[0.8vw] mt-[0.1vw] z-10'>
                                <div className={'bg-[#262626] rounded-[4px]'}>
                                {sizeOptions.map((size) => (
                                    <button
                                        key={size.value}
                                        onClick={() => {
                                            setFontSize(size.value);
                                            handleFormat('fontSize', size.value);
                                            setIsSizeDropdownOpen(false);
                                        }}
                                        className='w-full text-left text-white rounded-[4px] px-[0.2vw] py-[0.2vw] text-[13px] hover:bg-[#FFFFFF1A] hover:cursor-pointer'
                                    >
                                        {size.label}
                                    </button>
                                ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

            <div className='flex flex-row px-[1vw] gap-[0.5vw] items-center justify-center border-r-1 border-[#FFFFFF1A]'>
                <Image
                    src='/editorImages/bold.svg'
                    alt='bold'
                    width={16}
                    height={16}
                    onClick={() => handleFormat('bold')}
                />

                <Image
                    src='/editorImages/italic.svg'
                    alt='italic'
                    width={16}
                    height={16}
                    onClick={() => handleFormat('italic')}
                />

                <Image
                    src='/editorImages/underline.svg'
                    alt='underline'
                    width={16}
                    height={16}
                    onClick={() => handleFormat('underline')}
                />

                <Image
                    src='/editorImages/strikethrough.svg'
                    alt='strikethrough'
                    width={16}
                    height={16}
                    onClick={() => handleFormat('strikeThrough')}
                />

                <Image
                    src='/editorImages/type.svg'
                    alt='type'
                    width={16}
                    height={16}
                    onClick={() => handleFormat('removeFormat')}
                />
            </div>

            <div className='flex flex-row gap-[0.5vw] items-center justify-center px-[1vw] border-r-1 border-[#FFFFFF1A]'>
                <Image
                    src='/editorImages/align-left.svg'
                    alt='indentLeft'
                    width={16}
                    height={16}
                    onClick={() => handleFormat('justifyLeft')}
                />

                <Image
                    src='/editorImages/align-center.svg'
                    alt='indentRight'
                    width={16}
                    height={16}
                    onClick={() => handleFormat('justifyCenter')}
                />

                <Image
                    src='/editorImages/align-right.svg'
                    alt='indent'
                    width={16}
                    height={16}
                    onClick={() => handleFormat('justifyRight')}
                />
            </div>

            <div className='flex flex-row gap-[0.5vw] pl-[1vw] items-center justify-center'>
                <Image
                    src='/editorImages/list.svg'
                    alt='list'
                    width={16}
                    height={16}
                    onClick={() => handleFormat('insertUnorderedList')}
                />

                <Image
                    src='/editorImages/numberedList.svg'
                    alt='numberedList'
                    width={16}
                    height={16}
                    onClick={() => handleFormat('insertOrderedList')}
                />
            </div>

        </div>
    );
}

const DocumentEditor = ({ file, onClose, onFileSelect }: DocumentEditorProps) => {
    const [isDragging, setIsDragging] = useState(false);
    const [fileUrl, setFileUrl] = useState<string | null>(null);
    const [docxHtml, setDocxHtml] = useState<string | null>(null);
    const [hasChanges, setHasChanges] = useState(false);
    const [showCloseConfirm, setShowCloseConfirm] = useState(false);
    const [showNewFileConfirm, setShowNewFileConfirm] = useState(false);
    const [pendingFile, setPendingFile] = useState<File | null>(null);
    const [isContentLoaded, setIsContentLoaded] = useState(false);
    const contentEditableRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (file) {
            const url = URL.createObjectURL(file);
            setFileUrl(url);
            setHasChanges(false);
            setIsContentLoaded(false);

            if (file.name.endsWith('.docx')) {
                const reader = new FileReader();
                reader.onload = async (e) => {
                    const arrayBuffer = e.target?.result as ArrayBuffer;
                    try {
                        const result = await mammoth.convertToHtml({ arrayBuffer });
                        setDocxHtml(result.value);
                    } catch (error) {
                        console.error('Ошибка при чтении DOCX:', error);
                    }
                };
                reader.readAsArrayBuffer(file);
            }

            return () => {
                URL.revokeObjectURL(url);
                setFileUrl(null);
                setDocxHtml(null);
                setIsContentLoaded(false);
            };
        }
    }, [file]);

    useEffect(() => {
        if (process.env.NODE_ENV === 'development') {
            console.log('useEffect загрузки содержимого, docxHtml:', !!docxHtml, 'isContentLoaded:', isContentLoaded);
        }
        
        if (docxHtml && contentEditableRef.current && !isContentLoaded) {
            if (process.env.NODE_ENV === 'development') {
                console.log('Устанавливаем содержимое в редактор');
            }
            contentEditableRef.current.innerHTML = docxHtml;
            setIsContentLoaded(true);
        }
    }, [docxHtml, isContentLoaded]);

    useEffect(() => {
        if (process.env.NODE_ENV === 'development') {
            console.log('hasChanges изменился на:', hasChanges);
        }
    }, [hasChanges]);

    const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
        
        const droppedFile = e.dataTransfer.files[0];
        if (droppedFile) {
            handleNewFileSelect(droppedFile);
        }
    };

    const handleNewFileSelect = (newFile: File) => {
        if (hasChanges && file) {
            setPendingFile(newFile);
            setShowNewFileConfirm(true);
        } else {
            onFileSelect(newFile);
            setHasChanges(false);
        }
    };

    const handleConfirmNewFile = () => {
        if (pendingFile) {
            onFileSelect(pendingFile);
            setPendingFile(null);
            setHasChanges(false);
        }
        setShowNewFileConfirm(false);

        const windowWithCallback = window as Window & { openSidebarAfterClose?: () => void };
        delete windowWithCallback.openSidebarAfterClose;
    };

    const handleCancelNewFile = () => {
        setPendingFile(null);
        setShowNewFileConfirm(false);

        const windowWithCallback = window as Window & { openSidebarAfterClose?: () => void };
        delete windowWithCallback.openSidebarAfterClose;
    };

    const handleSaveAndLoadNew = async () => {
        await saveCurrentDocument();
        if (pendingFile) {
            onFileSelect(pendingFile);
            setPendingFile(null);
            setHasChanges(false);
        }
        setShowNewFileConfirm(false);

        const windowWithCallback = window as Window & { openSidebarAfterClose?: () => void };
        delete windowWithCallback.openSidebarAfterClose;
    };

    // Подтверждение закрытия без сохранения
    const handleConfirmClose = () => {
        setHasChanges(false);
        setShowCloseConfirm(false);
        onClose();

        const windowWithCallback = window as Window & { openSidebarAfterClose?: () => void };
        if (windowWithCallback.openSidebarAfterClose) {
            if (process.env.NODE_ENV === 'development') {
                console.log('Закрытие без сохранения, вызываем openSidebarAfterClose');
            }
            windowWithCallback.openSidebarAfterClose();
        }
    };

    const handleCancelClose = () => {
        if (process.env.NODE_ENV === 'development') {
            console.log('Отмена закрытия, удаляем openSidebarAfterClose');
        }
        setShowCloseConfirm(false);

        const windowWithCallback = window as Window & { openSidebarAfterClose?: () => void };
        delete windowWithCallback.openSidebarAfterClose;
    };

    const handleSaveAndClose = async () => {
        await saveCurrentDocument();
        setHasChanges(false);
        setShowCloseConfirm(false);
        onClose();

        const windowWithCallback = window as Window & { openSidebarAfterClose?: () => void };
        if (windowWithCallback.openSidebarAfterClose) {
            if (process.env.NODE_ENV === 'development') {
                console.log('Сохранение и закрытие, вызываем openSidebarAfterClose');
            }
            windowWithCallback.openSidebarAfterClose();
        }
    };

    const saveCurrentDocument = useCallback(async () => {
        const contentEditableElement = contentEditableRef.current;
        
        if (process.env.NODE_ENV === 'development') {
            console.log('saveCurrentDocument вызван, contentEditableElement:', contentEditableElement);
            console.log('Содержимое для сохранения:', contentEditableElement?.innerHTML.substring(0, 100));
        }
        
        if (!contentEditableElement) {
            console.error('Не найден редактируемый элемент');
            return;
        }

        try {
            const parseElement = (el: HTMLElement): TextRun[] => {
                const runs: TextRun[] = [];
                
                for (let i = 0; i < el.childNodes.length; i++) {
                    const node = el.childNodes[i];
                    
                    if (node.nodeType === Node.TEXT_NODE) {
                        const text = node.textContent || '';
                        if (text) {
                            runs.push(new TextRun({
                                text: text,
                                font: "Montserrat",
                                size: 24,
                            }));
                        }
                    } else if (node.nodeType === Node.ELEMENT_NODE) {
                        const child = node as HTMLElement;
                        const tagName = child.tagName.toLowerCase();
                        const text = child.textContent || '';
                        
                        if (tagName === 'b' || tagName === 'strong') {
                            runs.push(new TextRun({ text, font: "Montserrat", size: 24, bold: true }));
                        } else if (tagName === 'i' || tagName === 'em') {
                            runs.push(new TextRun({ text, font: "Montserrat", size: 24, italics: true }));
                        } else if (tagName === 'u') {
                            runs.push(new TextRun({ text, font: "Montserrat", size: 24, underline: {} }));
                        } else if (tagName === 's' || tagName === 'strike') {
                            runs.push(new TextRun({ text, font: "Montserrat", size: 24, strike: true }));
                        } else {
                            runs.push(new TextRun({ text, font: "Montserrat", size: 24 }));
                        }
                    }
                }
                
                return runs;
            };
            
            const paragraphs: Paragraph[] = [];
            
            for (let i = 0; i < contentEditableElement.children.length; i++) {
                const child = contentEditableElement.children[i] as HTMLElement;
                const tagName = child.tagName.toLowerCase();
                
                if (tagName === 'p' || tagName === 'div') {
                    const textRuns = parseElement(child);
                    paragraphs.push(new Paragraph({
                        children: textRuns.length > 0 ? textRuns : [new TextRun({ text: "" })],
                        alignment: child.style.textAlign === 'center' ? AlignmentType.CENTER : 
                                  child.style.textAlign === 'right' ? AlignmentType.RIGHT : 
                                  AlignmentType.LEFT,
                    }));
                } else if (tagName === 'ul' || tagName === 'ol') {
                    for (let j = 0; j < child.children.length; j++) {
                        const li = child.children[j] as HTMLElement;
                        const textRuns = parseElement(li);
                        paragraphs.push(new Paragraph({
                            children: textRuns.length > 0 ? textRuns : [new TextRun({ text: li.textContent || "" })],
                        }));
                    }
                } else {
                    const textRuns = parseElement(child);
                    if (textRuns.length > 0) {
                        paragraphs.push(new Paragraph({ children: textRuns }));
                    }
                }
            }
            
            if (paragraphs.length === 0) {
                const textContent = contentEditableElement.innerText || '';
                const lines = textContent.split('\n');
                for (const line of lines) {
                    if (line.trim()) {
                        paragraphs.push(new Paragraph({
                            children: [new TextRun({ text: line, font: "Montserrat", size: 24 })],
                        }));
                    }
                }
            }
            
            const doc = new Document({
                sections: [{ properties: {}, children: paragraphs }],
            });

            const blob = await Packer.toBlob(doc);
            const fileName = file?.name.replace(/\.[^/.]+$/, '') || 'document';
            saveAs(blob, `${fileName}_edited_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.docx`);
            
            if (process.env.NODE_ENV === 'development') {
                console.log('Файл сохранен, сбрасываем hasChanges');
            }
            setHasChanges(false);
        } catch (error) {
            console.error('Ошибка при сохранении файла:', error);
        }
    }, [file]);

    // Запрос на закрытие редактора
    const handleCloseRequest = useCallback(() => {
        if (process.env.NODE_ENV === 'development') {
            console.log('closeDocumentEditor вызван, hasChanges:', hasChanges);
        }
        if (hasChanges) {
            setShowCloseConfirm(true);
        } else {
            onClose();
            
            // Вызываем callback если он был установлен (для случая когда нет изменений)
            const windowWithCallback = window as Window & { openSidebarAfterClose?: () => void };
            if (windowWithCallback.openSidebarAfterClose) {
                if (process.env.NODE_ENV === 'development') {
                    console.log('Нет изменений, сразу вызываем openSidebarAfterClose');
                }
                windowWithCallback.openSidebarAfterClose();
            }
        }
    }, [hasChanges, onClose]);

    useEffect(() => {
        const windowWithFunctions = window as Window & { 
            closeDocumentEditor?: () => void;
            saveDocumentEditor?: () => Promise<void>;
        };
        windowWithFunctions.closeDocumentEditor = handleCloseRequest;
        windowWithFunctions.saveDocumentEditor = saveCurrentDocument;
        
        return () => {
            delete windowWithFunctions.closeDocumentEditor;
            delete windowWithFunctions.saveDocumentEditor;
        };
    }, [handleCloseRequest, saveCurrentDocument]);

    return (
        <div className="w-full h-full bg-[#FFFFFF33] flex flex-col overflow-hidden relative">
            
            <div className="flex-1 overflow-hidden">
                {file ? (
                    <div className="w-full h-full">
                        {file.name.endsWith('.docx') && docxHtml ? (
                            <div className="w-full h-full overflow-auto bg-white rounded-[10px] p-[2vw]">
                                <div 
                                    ref={contentEditableRef}
                                    className="text-black prose prose-sm max-w-none outline-none"
                                    contentEditable
                                    onInput={() => {
                                        if (process.env.NODE_ENV === 'development') {
                                            console.log('onInput сработал');
                                        }
                                        setHasChanges(true);
                                    }}
                                    onKeyDown={() => {
                                        if (!hasChanges) {
                                            if (process.env.NODE_ENV === 'development') {
                                                console.log('onKeyDown установил hasChanges в true');
                                            }
                                            setHasChanges(true);
                                        }
                                    }}
                                    onPaste={() => {
                                        if (process.env.NODE_ENV === 'development') {
                                            console.log('onPaste установил hasChanges в true');
                                        }
                                        setHasChanges(true);
                                    }}
                                    style={{
                                        fontSize: '0.9vw',
                                        lineHeight: '1.6',
                                    }}
                                    suppressContentEditableWarning
                                />
                            </div>
                        ) : file.name.toLowerCase().endsWith('.pdf') ? (
                            <div className="w-full h-full">
                                <iframe
                                    src={fileUrl || ''}
                                    className="w-full h-full rounded-[10px]"
                                    title={file.name}
                                />
                            </div>
                        ) : file.name.endsWith('.doc') ? (
                            <div className="w-full h-full flex flex-col">
                                <iframe
                                    src={fileUrl || ''}
                                    className="w-full h-full rounded-[10px] bg-white"
                                    title={file.name}
                                />
                            </div>
                        ) : (
                            <div className="w-full h-full">
                            <div className="w-full h-full flex flex-col items-center justify-center rounded-[15px]">
                                <div className="text-[#FFFFFFCC] text-[1vw] text-center">
                                    Формат документа не поддерживается для просмотра
                                </div>
                            </div>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="w-full h-full p-[1.5vw]">
                        <div 
                            className={`w-full h-full flex flex-col items-center justify-center rounded-[15px] transition-colors ${
                                isDragging 
                                    ? 'bg-[#FFFFFF0A]' 
                                    : 'border-[#FFFFFF33] hover:border-[#FFFFFF66]'
                            }`}
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                        >
                            
                            <p className="text-[#FFFFFFCC] text-[1vw]">
                                Выберите документ или прикрепите его сюда
                            </p>
                            
                        </div>
                    </div>
                )}
            </div>

            {/* Диалог подтверждения закрытия */}
            {showCloseConfirm && (
                <div className="fixed inset-0 bg-black/50 z-[10000] flex items-center justify-center">
                    <div className="bg-[#1D1D1D] rounded-[16px] p-6 max-w-md mx-4">
                        <h3 className="text-white text-lg font-bold mb-4">
                            Несохраненные изменения
                        </h3>
                        <p className="text-[#FFFFFFB2] text-sm mb-6">
                            Вы внесли изменения в документ. Хотите сохранить их перед закрытием?
                        </p>
                        <div className="flex gap-3 justify-end">
                            <button
                                onClick={handleCancelClose}
                                className="p-2 bg-[#333333] text-sm text-white rounded-[8px]"
                            >
                                Отмена
                            </button>
                            <button
                                onClick={handleConfirmClose}
                                className="p-2 bg-[#333333] text-sm text-white rounded-[8px]"
                            >
                                Не сохранять
                            </button>
                            <button
                                onClick={handleSaveAndClose}
                                className="bg-[#3371FB] p-2 text-sm text-white rounded-[8px]"
                            >
                                Сохранить
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Диалог подтверждения загрузки нового файла */}
            {showNewFileConfirm && (
                <div className="fixed inset-0 bg-black/50 z-[10000] flex items-center justify-center">
                    <div className="bg-[#1D1D1D] rounded-[16px] p-6 max-w-md mx-4">
                        <h3 className="text-white text-lg font-bold mb-4">
                            Несохраненные изменения
                        </h3>
                        <p className="text-[#FFFFFFB2] text-sm mb-6">
                            У вас есть несохраненные изменения в текущем документе. Хотите сохранить их перед открытием нового файла?
                        </p>
                        <div className="flex gap-3 justify-end">
                            <button
                                onClick={handleCancelNewFile}
                                className="p-2 bg-[#333333] text-sm text-white rounded-[8px] "
                            >
                                Отмена
                            </button>
                            <button
                                onClick={handleConfirmNewFile}
                                className="p-2 bg-[#333333] text-sm text-white rounded-[8px] "
                            >
                                Не сохранять
                            </button>
                            <button
                                onClick={handleSaveAndLoadNew}
                                className="p-2 bg-[#3371FB] text-white text-sm rounded-[8px] "
                            >
                                Сохранить
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DocumentEditor;
