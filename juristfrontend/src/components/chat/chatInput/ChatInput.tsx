'use client'
import Image from 'next/image'
import { useState, useRef, KeyboardEvent, DragEvent } from 'react'
import { PendingFile, InteractType } from '@/types/chat.types'

interface ChatInputProps {
    onSendMessage: (message: string) => void;
    onFileAttach?: (file: File) => void;
    disabled?: boolean;
    attachedFiles?: PendingFile[];
    onRemoveFile?: (pf: PendingFile) => void;
    interactType?: InteractType;
    onInteractTypeChange?: (type: InteractType) => void;
}

const FileStatusIcon = ({ status }: { status: PendingFile['status'] }) => {
    if (status === 'uploading' || status === 'parsing')
        return <span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />;
    if (status === 'ready') return <span className="text-green-400 text-xs">✓</span>;
    if (status === 'error') return <span className="text-red-400 text-xs">!</span>;
    return null;
};

const statusLabel: Record<PendingFile['status'], string> = {
    uploading: 'Загрузка...',
    parsing: 'Парсинг...',
    ready: 'Готов',
    error: 'Ошибка',
};

const ACCEPTED_EXTENSIONS = ['.doc', '.docx', '.pdf', '.pptx', '.xlsx', '.xls', '.ppt', '.rtf', '.odt', '.txt'];

const ChatInput = ({ onSendMessage, onFileAttach, disabled = false, attachedFiles = [], onRemoveFile, interactType = 'analysis', onInteractTypeChange }: ChatInputProps) => {
    const [input, setInput] = useState('');
    const [isDragging, setIsDragging] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const adjustHeight = () => {
        const el = textareaRef.current;
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = `${Math.min(el.scrollHeight, 130)}px`;
    };

    const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        if (!disabled) setIsDragging(true);
    };

    const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        // Сбрасываем только когда курсор реально покидает контейнер,
        // а не уходит на дочерний элемент
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setIsDragging(false);
        }
    };

    const handleDrop = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
        if (disabled || !onFileAttach) return;
        const droppedFile = e.dataTransfer.files[0];
        if (!droppedFile) return;
        const ext = '.' + droppedFile.name.split('.').pop()?.toLowerCase();
        if (ACCEPTED_EXTENSIONS.includes(ext)) {
            onFileAttach(droppedFile);
        }
    };

    const allFilesReady = attachedFiles.length === 0 ||
        attachedFiles.every(f => f.status === 'ready' || f.status === 'error');
    const canSend = !disabled && input.trim().length > 0 && allFilesReady;

    const handleSend = () => {
        if (!canSend) return;
        onSendMessage(input.trim());
        setInput('');
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
        }
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const inputPlaceholder = () => {
        if (disabled) return 'Отправка...';
        if (attachedFiles.some(f => f.status === 'uploading' || f.status === 'parsing'))
            return 'Файл подготавливается, можно писать вопрос...';
        if (interactType === 'generate_doc')
            return 'Опишите документ: стороны, условия, требования...';
        return 'Введите ваш запрос';
    };

    return (
        <div
            className={`flex flex-col bg-[#353535] rounded-[30px] w-full h-fit p-3 md:p-4 lg:p-[1.2vw] gap-3 md:gap-4 lg:gap-[1.2vw] relative transition-all duration-150 ${disabled ? 'opacity-70' : ''} ${isDragging ? 'ring-2 ring-blue-400/60' : ''}`}
            style={{ boxShadow: isDragging ? '0px 0px 35.4px 0px rgba(99, 162, 255, 0.4)' : '0px 0px 35.4px 0px rgba(255, 255, 255, 0.2)' }}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
        >
            {isDragging && (
                <div className="absolute inset-0 rounded-[30px] bg-blue-500/10 flex items-center justify-center pointer-events-none z-10">
                    <span className="text-blue-300 text-sm font-medium">Отпустите файл для прикрепления</span>
                </div>
            )}
            <div className='flex flex-row gap-2 md:gap-3 lg:gap-[0.7vw] w-full h-fit items-center'>
                <label className={`${disabled ? 'cursor-not-allowed' : 'hover:cursor-pointer'}`}>
                    <Image
                        src='/chatImages/add file.svg'
                        alt='attach'
                        width={25}
                        height={25}
                        className="w-5 md:w-6 h-auto"
                    />
                    <input
                        type='file'
                        accept='.doc,.docx,.pdf'
                        className='hidden'
                        disabled={disabled}
                        onChange={(e) => {
                            const selectedFile = e.target.files?.[0];
                            if (selectedFile && onFileAttach) {
                                onFileAttach(selectedFile);
                            }
                            e.target.value = '';
                        }}
                    />
                </label>

                <textarea
                    ref={textareaRef}
                    rows={1}
                    placeholder={inputPlaceholder()}
                    value={input}
                    onChange={(e) => { setInput(e.target.value); adjustHeight(); }}
                    onKeyDown={handleKeyDown}
                    disabled={disabled}
                    className='flex-grow bg-transparent text-white outline-none text-xs md:text-sm lg:text-[14px] placeholder:text-gray-400 disabled:cursor-not-allowed resize-none overflow-y-auto leading-relaxed custom-scrollbar'
                    style={{ maxHeight: '130px' }}
                />

                <button
                    onClick={handleSend}
                    disabled={!canSend}
                    className={`transition-opacity ${!canSend ? 'opacity-50 cursor-not-allowed' : 'hover:opacity-80 hover:cursor-pointer'}`}
                >
                    {disabled ? (
                        <div className="w-5 md:w-6 h-5 md:h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                        <Image src='/chatImages/send.svg' alt='send' width={25} height={25} className="w-5 md:w-6 h-auto" />
                    )}
                </button>
            </div>

            {attachedFiles.length > 0 && (
                <div className="flex flex-wrap gap-2">
                    {attachedFiles.map((pf, index) => (
                        <div
                            key={`${pf.file.name}-${index}`}
                            className={`flex flex-row items-center gap-2 w-fit h-fit px-3 py-2 rounded-[8px] text-xs md:text-sm text-white ${
                                pf.status === 'error' ? 'bg-red-900/60' :
                                pf.status === 'ready' ? 'bg-green-900/50' :
                                'bg-[#444]'
                            }`}
                            title={pf.errorMsg || statusLabel[pf.status]}
                        >
                            <FileStatusIcon status={pf.status} />
                            <span className="truncate max-w-[160px]">{pf.file.name}</span>
                            <span className="text-gray-400 text-[10px] whitespace-nowrap">{statusLabel[pf.status]}</span>
                            <button
                                onClick={() => onRemoveFile && onRemoveFile(pf)}
                                className="text-white ml-1 hover:text-red-400"
                                disabled={disabled}
                            >
                                ✕
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {/* Тумблер режима: Анализ / Генерация */}
            <div className="flex items-center gap-2">
                <div className="flex items-center bg-[#2a2a2a] rounded-full p-[3px] gap-[2px]">
                    <button
                        type="button"
                        onClick={() => onInteractTypeChange?.('analysis')}
                        className={`px-3 py-[4px] rounded-full text-[11px] font-medium transition-all duration-150 ${
                            interactType !== 'generate_doc'
                                ? 'bg-[#3371FB] text-white shadow-sm'
                                : 'text-[#FFFFFF55] hover:text-[#FFFFFF99]'
                        }`}
                    >
                        Анализ
                    </button>
                    <button
                        type="button"
                        onClick={() => onInteractTypeChange?.('generate_doc')}
                        className={`px-3 py-[4px] rounded-full text-[11px] font-medium transition-all duration-150 ${
                            interactType === 'generate_doc'
                                ? 'bg-[#3371FB] text-white shadow-sm'
                                : 'text-[#FFFFFF55] hover:text-[#FFFFFF99]'
                        }`}
                    >
                        Генерация
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ChatInput;