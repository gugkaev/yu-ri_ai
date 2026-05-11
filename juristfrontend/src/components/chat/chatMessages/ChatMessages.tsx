'use client'
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import { Message, parseMessageContent, ClarificationContent, AnswerContent, DocumentGeneratedContent, AiSource } from '@/types/chat.types';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { markdownToDocxFile } from '@/utils/markdownToDocx';
import { saveAs } from 'file-saver';
import { getToken } from '@/utils/token.utils';

interface ChatMessagesProps {
    messages: Message[];
    isLoading?: boolean;
    isEditorOpen?: boolean;
    hasMoreMessages?: boolean;
    isLoadingMore?: boolean;
    onLoadMore?: () => void;
    onRegenerateMessage?: (messageId: number) => void;
    onOpenFile?: (url: string, name: string) => void;
    onSendClarification?: (text: string) => void;
    onOpenSources?: (sources: AiSource[]) => void;
    onOpenGeneratedDocument?: (markdown: string, filename: string, title: string) => void;
}

// ─── Clarification Widget ────────────────────────────────────────────────────
const ClarificationWidget = ({ data, onSend, isAnswered = false, answerMessage }: { data: ClarificationContent; onSend: (text: string) => void; isAnswered?: boolean; answerMessage?: string }) => {
    // При загрузке из истории — пробуем восстановить ответы из следующего user-сообщения.
    // Формат отправки: "Вопрос: ответ\nВопрос2: ответ2"
    const initialAnswers = (): string[] => {
        if (!isAnswered || !answerMessage) return data.questions.map(() => '');
        const lines = answerMessage.split('\n');
        return data.questions.map((q) => {
            const line = lines.find(l => l.startsWith(q + ':'));
            return line ? line.slice(q.length + 1).trim() : '';
        });
    };
    const [answers, setAnswers] = useState<string[]>(initialAnswers);
    const [submitted, setSubmitted] = useState(isAnswered);
    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

    const handleSubmit = () => {
        const combined = data.questions
            .map((q, i) => `${q}: ${answers[i].trim()}`)
            .filter((_, i) => answers[i].trim().length > 0)
            .join('\n');
        if (combined) {
            setSubmitted(true);
            onSend(combined);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const next = inputRefs.current[idx + 1];
            if (next) {
                next.focus();
            } else if (allFilled) {
                handleSubmit();
            }
        }
    };

    const allFilled = answers.every(a => a.trim().length > 0);

    if (submitted) {
        return (
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-2"
            >
                <div className="flex items-center gap-2 mb-3">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-400" />
                    <span className="text-[#FFFFFF66] text-xs uppercase tracking-wider">Уточнения отправлены</span>
                </div>
                {data.questions.map((question, i) => (
                    <div key={i} className="flex flex-col gap-0.5 pl-3 border-l border-[#FFFFFF1A]">
                        <span className="text-[#FFFFFF66] text-xs leading-relaxed">{question}</span>
                        <span className="text-white text-sm leading-relaxed">{answers[i]}</span>
                    </div>
                ))}
            </motion.div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="space-y-0"
        >
            {/* Заголовок */}
            <div className="flex items-start gap-3 mb-4">
                <div className="mt-1 flex-shrink-0 w-5 h-5 rounded-full bg-[#3371FB22] border border-[#3371FB66] flex items-center justify-center">
                    <svg className="w-3 h-3 text-[#3371FB]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                </div>
                <p className="text-[#FFFFFFB2] text-sm leading-relaxed">
                    Для точного ответа уточните несколько деталей:
                </p>
            </div>

            {/* Вопросы с полями */}
            <div className="space-y-3">
                {data.questions.map((question, i) => (
                    <div key={i} className="group">
                        <div className="flex items-baseline gap-2.5 mb-1.5">
                            <span className="flex-shrink-0 w-5 h-5 rounded-full bg-[#FFFFFF0A] border border-[#FFFFFF1A] text-[10px] text-[#FFFFFF66] flex items-center justify-center font-medium">
                                {i + 1}
                            </span>
                            <span className="text-[#FFFFFFCC] text-sm leading-relaxed">{question}</span>
                        </div>
                        <div className="pl-7">
                            <input
                                ref={el => { inputRefs.current[i] = el; }}
                                type="text"
                                value={answers[i]}
                                onChange={e => setAnswers(prev => prev.map((a, j) => j === i ? e.target.value : a))}
                                onKeyDown={e => handleKeyDown(e, i)}
                                className="w-full bg-[#FFFFFF08] text-white text-sm rounded-[10px] px-3.5 py-2.5 outline-none placeholder:text-[#FFFFFF33] border border-[#FFFFFF0F] focus:border-[#3371FB66] focus:bg-[#3371FB08] transition-all duration-200"
                                placeholder={`Ответ на вопрос ${i + 1}...`}
                            />
                        </div>
                    </div>
                ))}
            </div>

            {/* Кнопка */}
            <div className="pt-4 pl-7">
                <button
                    onClick={handleSubmit}
                    disabled={!allFilled}
                    className="group flex items-center gap-2 px-5 py-2.5 rounded-[10px] text-sm font-medium transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed bg-[#3371FB] hover:bg-[#2560ea] text-white disabled:bg-[#3371FB]"
                >
                    <span>Отправить ответы</span>
                    <svg className="w-4 h-4 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                    </svg>
                </button>
                {!allFilled && (
                    <p className="mt-2 text-[#FFFFFF33] text-xs">Заполните все поля для отправки</p>
                )}
            </div>
        </motion.div>
    );
};

// ─── Markdown renderer (shared) ─────────────────────────────────────────────
const mdComponents = {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    p: ({node, ...props}: any) => <p className="my-1" {...props} />,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    h1: ({node, ...props}: any) => <h1 className="text-2xl font-bold my-2" {...props} />,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    h2: ({node, ...props}: any) => <h2 className="text-xl font-bold my-2" {...props} />,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    h3: ({node, ...props}: any) => <h3 className="text-lg font-bold my-2" {...props} />,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ul: ({node, ...props}: any) => <ul className="list-disc list-inside my-1" {...props} />,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ol: ({node, ...props}: any) => <ol className="list-decimal list-inside my-1" {...props} />,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    li: ({node, ...props}: any) => <li className="my-0.5" {...props} />,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    a: ({node, ...props}: any) => <a className="text-blue-400 hover:underline" target="_blank" rel="noopener noreferrer" {...props} />,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    code: ({node, className, children, ...props}: any) => {
        const match = /language-(\w+)/.exec(className || '');
        return match ? (
            <div className="bg-gray-800 rounded p-2 my-2 overflow-x-auto">
                <code className={className} {...props}>{children}</code>
            </div>
        ) : (
            <code className="bg-gray-800 rounded px-1 py-0.5" {...props}>{children}</code>
        );
    }
};

// ─── Кнопка скачивания DOCX документа прямо из карточки ───────────────────────────────
const DocDownloadButton = ({ markdown, filename }: { markdown: string; filename: string }) => {
    const [isDownloading, setIsDownloading] = useState(false);
    const handleDownload = async () => {
        if (isDownloading) return;
        setIsDownloading(true);
        try {
            const file = await markdownToDocxFile(markdown, filename);
            saveAs(file, file.name);
        } finally {
            setIsDownloading(false);
        }
    };
    return (
        <button
            onClick={handleDownload}
            disabled={isDownloading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-[10px] bg-[#353535] border border-[#FFFFFF22] text-[#FFFFFF99] text-xs font-medium hover:text-white hover:bg-[#444] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
            {isDownloading ? (
                <span className="inline-block w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
            )}
            Скачать DOCX
        </button>
    );
};

// ─── Main component ──────────────────────────────────────────────────────────
const ChatMessages = ({ messages, isLoading = false, isEditorOpen = false, hasMoreMessages = false, isLoadingMore = false, onLoadMore, onRegenerateMessage, onOpenFile, onSendClarification, onOpenSources, onOpenGeneratedDocument }: ChatMessagesProps) => {
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const [copiedId, setCopiedId] = useState<number | null>(null);
    const [showScrollBtn, setShowScrollBtn] = useState(false);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // Кнопка прокрутки вниз через IntersectionObserver
    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => setShowScrollBtn(!entry.isIntersecting),
            { threshold: 0.1 }
        );
        const el = messagesEndRef.current;
        if (el) observer.observe(el);
        return () => observer.disconnect();
    }, [messages]);

    const copyToClipboard = async (text: string, messageId: number) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedId(messageId);
            setTimeout(() => setCopiedId(null), 2000);
        } catch (err) {
            console.error('Ошибка при копировании:', err);
        }
    };

    const isUserMessage = (message: Message) => message.role === 'user';

    const getPlainTextForCopy = (message: Message): string => {
        const parsed = parseMessageContent(message);
        if (parsed?.__type === 'answer') return parsed.text;
        if (parsed?.__type === 'clarification') return parsed.questions.join('\n');
        if (parsed?.__type === 'document_generated') return parsed.markdown_content;
        return message.content;
    };

    const renderAssistantContent = (message: Message, messageIdx: number) => {
        const parsed = parseMessageContent(message);

        if (parsed?.__type === 'clarification') {
            const nextUserMsg = messages.slice(messageIdx + 1).find(m => m.role === 'user');
            const isAnswered = !!nextUserMsg;
            return (
                <ClarificationWidget
                    data={parsed}
                    onSend={(text) => onSendClarification?.(text)}
                    isAnswered={isAnswered}
                    answerMessage={nextUserMsg?.content}
                />
            );
        }

        if (parsed?.__type === 'answer') {
            return (
                <div>
                    <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>
                        {parsed.text}
                    </ReactMarkdown>
                    {parsed.sources && parsed.sources.length > 0 && (
                        <button
                            onClick={() => onOpenSources?.(parsed.sources)}
                            className="mt-3 flex items-center gap-2 px-3 py-1.5 rounded-[8px] bg-[#3371FB12] border border-[#3371FB30] text-[#3371FB] text-xs hover:bg-[#3371FB20] hover:border-[#3371FB50] transition-all duration-200 group"
                        >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                            </svg>
                            <span>{parsed.sources.length} {parsed.sources.length === 1 ? 'источник' : parsed.sources.length < 5 ? 'источника' : 'источников'}</span>
                            <svg className="w-3 h-3 opacity-60 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                        </button>
                    )}
                </div>
            );
        }

        // Карточка для сгенерированного документа
        if (parsed?.__type === 'document_generated') {
            return (
                <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className="flex flex-col gap-3"
                >
                    <div className="flex items-center gap-3">
                        <div className="flex-shrink-0 w-9 h-9 rounded-[10px] bg-[#3371FB18] border border-[#3371FB44] flex items-center justify-center">
                            <svg className="w-4 h-4 text-[#3371FB]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                        </div>
                        <div>
                            <div className="text-white text-sm font-medium leading-tight">{(parsed as DocumentGeneratedContent).document_title}</div>
                            <div className="text-[#FFFFFF55] text-xs mt-0.5">Документ сформирован</div>
                        </div>
                    </div>
                    {(parsed as DocumentGeneratedContent).warnings.length > 0 && (
                        <div className="flex flex-col gap-1 px-3 py-2 bg-yellow-900/20 border border-yellow-600/30 rounded-[10px]">
                            <div className="text-yellow-400 text-[10px] uppercase tracking-wider mb-1">Требует проверки</div>
                            {(parsed as DocumentGeneratedContent).warnings.map((w, i) => (
                                <div key={i} className="text-yellow-300/80 text-xs leading-relaxed">• {w}</div>
                            ))}
                        </div>
                    )}
                    <div className="flex gap-2 flex-wrap">
                        <button
                            onClick={() => onOpenGeneratedDocument?.(
                                (parsed as DocumentGeneratedContent).markdown_content,
                                (parsed as DocumentGeneratedContent).suggested_filename,
                                (parsed as DocumentGeneratedContent).document_title
                            )}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-[10px] bg-[#3371FB] text-white text-xs font-medium hover:bg-[#2560ea] transition-colors"
                        >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                            Открыть в редакторе
                        </button>
                        <DocDownloadButton
                            markdown={(parsed as DocumentGeneratedContent).markdown_content}
                            filename={(parsed as DocumentGeneratedContent).suggested_filename}
                        />
                    </div>
                </motion.div>
            );
        }

        // Старые plain-text сообщения
        return (
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>
                {message.content}
            </ReactMarkdown>
        );
    };

    return (
        <div className='w-full py-4 md:py-[2.5vw] space-y-2 md:space-y-4 relative z-20'>
            <div className={`mx-auto ${isEditorOpen ? 'max-w-3xl lg:w-[44vw]' : 'max-w-3xl lg:w-[42vw]'}`}>

                {/* Кнопка «загрузить ранние сообщения» (пункт 11) */}
                {hasMoreMessages && (
                    <div className="flex justify-center mb-4">
                        <button
                            onClick={onLoadMore}
                            disabled={isLoadingMore}
                            className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#353535] border border-[#FFFFFF22] text-[#FFFFFF99] text-xs hover:bg-[#444] hover:text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isLoadingMore ? (
                                <span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            ) : (
                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                                </svg>
                            )}
                            {isLoadingMore ? 'Загрузка...' : 'Загрузить ранние сообщения'}
                        </button>
                    </div>
                )}

                {messages.map((message, messageIdx) => (
                    <div
                        key={message.id}
                        className={`flex ${isUserMessage(message) ? 'justify-end' : 'justify-start'} mb-2 md:mb-4`}
                    >
                        <div
                            className={`max-w-[90%] p-2 md:p-[0.7vw] rounded-[16px] ${
                                isUserMessage(message)
                                    ? 'bg-[#353535] text-[#FFFFFF99]'
                                    : 'bg-transparent text-white'
                            }`}
                            style={{
                                boxShadow: isUserMessage(message)
                                    ? '0px 0px 40px 0px rgba(255, 255, 255, 0.1)'
                                    : 'none'
                            }}
                        >
                            <div className='text-sm md:text-base lg:text-[0.95vw] leading-relaxed'>
                                {isUserMessage(message) ? (
                                    <div className="whitespace-pre-wrap">{message.content}</div>
                                ) : (
                                    renderAssistantContent(message, messageIdx)
                                )}

                                {message.attachments && message.attachments.length > 0 && (
                                    <div className="mt-2 space-y-1">
                                        {message.attachments.map((att) => (
                                            <div
                                                key={att.id}
                                                className="flex items-center gap-2 p-2 bg-black/20 rounded text-sm cursor-pointer hover:bg-black/30 transition-colors"
                                                onClick={async (e) => {
                                                    e.preventDefault();
                                                    const lower = att.file_name.toLowerCase();
                                                    if (onOpenFile && (
                                                        lower.endsWith('.doc') ||
                                                        lower.endsWith('.docx') ||
                                                        lower.endsWith('.pdf')
                                                    )) {
                                                        onOpenFile(att.file_url, att.file_name);
                                                    } else {
                                                        // Скачиваем с токеном и открываем через blob URL
                                                        try {
                                                            const token = getToken();
                                                            // Извлекаем релятивный путь (старые сообщения могли содержать http://)
                                                            let fetchUrl = att.file_url;
                                                            try { const p = new URL(att.file_url); fetchUrl = p.pathname + p.search; } catch { /* already relative */ }
                                                            const resp = await fetch(fetchUrl, {
                                                                headers: token ? { 'Authorization': `Bearer ${token}` } : {},
                                                            });
                                                            if (resp.ok) {
                                                                const blob = await resp.blob();
                                                                const blobUrl = URL.createObjectURL(blob);
                                                                const a = document.createElement('a');
                                                                a.href = blobUrl;
                                                                a.download = att.file_name;
                                                                a.click();
                                                                URL.revokeObjectURL(blobUrl);
                                                            }
                                                        } catch {
                                                            // silent
                                                        }
                                                    }
                                                }}
                                            >
                                                <svg className="w-4 h-4 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                                                </svg>
                                                <span className="hover:underline truncate max-w-[200px]">{att.file_name}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {!isUserMessage(message) && parseMessageContent(message)?.__type !== 'clarification' && (
                                    <div className='flex flex-row gap-2 md:gap-3 lg:gap-[0.7vw] mt-2 md:mt-3 lg:mt-[0.7vw]'>
                                        <button
                                            onClick={() => copyToClipboard(getPlainTextForCopy(message), message.id)}
                                            className="hover:opacity-70 transition-opacity"
                                            title={copiedId === message.id ? 'Скопировано!' : 'Копировать'}
                                        >
                                            {copiedId === message.id ? (
                                                <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                </svg>
                                            ) : (
                                                <Image src='/chatImages/copy.png' alt='copy' width={20} height={20} className="w-4 md:w-5 h-auto" />
                                            )}
                                        </button>
                                        <button
                                            onClick={() => onRegenerateMessage?.(message.id)}
                                            className="hover:opacity-70 transition-opacity"
                                            title="Регенерировать"
                                        >
                                            <Image src='/chatImages/update&image.png' alt='regenerate' width={20} height={20} className="w-4 md:w-5 h-auto" />
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                ))}

                {isLoading && (
                    <motion.div
                        className="flex justify-start mb-4 md:mb-6 lg:mb-[1.5vw]"
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.7, ease: 'easeOut' }}
                    >
                        <div className="max-w-[90%]">
                            <div className="px-4 py-2 rounded-[15px] bg-transparent text-white flex items-center gap-2">
                                <div className="flex space-x-1">
                                    <motion.span className="w-2 h-2 bg-white rounded-full inline-block" animate={{ y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 0.7, ease: 'easeInOut' }} />
                                    <motion.span className="w-2 h-2 bg-white rounded-full inline-block" animate={{ y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 0.7, ease: 'easeInOut', delay: 0.1 }} />
                                    <motion.span className="w-2 h-2 bg-white rounded-full inline-block" animate={{ y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 0.7, ease: 'easeInOut', delay: 0.2 }} />
                                </div>
                                <span className="text-base text-white">Думаю...</span>
                            </div>
                        </div>
                    </motion.div>
                )}

                <div ref={messagesEndRef} />
            </div>

            {/* Кнопка «прокрутить вниз» (пункт 5) */}
            <AnimatePresence>
                {showScrollBtn && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        transition={{ duration: 0.15 }}
                        className="sticky bottom-6 flex justify-center z-30 pointer-events-none"
                    >
                        <button
                            className="pointer-events-auto w-9 h-9 rounded-full bg-[#353535] border border-[#FFFFFF33] text-white flex items-center justify-center shadow-lg hover:bg-[#444] transition-colors"
                            onClick={() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })}
                            aria-label="Прокрутить вниз"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default ChatMessages;
