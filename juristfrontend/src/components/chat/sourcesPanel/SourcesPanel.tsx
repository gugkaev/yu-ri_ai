'use client'
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AiSource } from '@/types/chat.types';

interface SourcesPanelProps {
    sources: AiSource[];
    onClose: () => void;
}

const SourcesPanel = ({ sources, onClose }: SourcesPanelProps) => {
    const [expandedId, setExpandedId] = useState<string | null>(null);

    const shortActName = (name: string) =>
        name
            .replace('ГРАЖДАНСКИЙ КОДЕКС РОССИЙСКОЙ ФЕДЕРАЦИИ ЧАСТЬ ВТОРАЯ Принят', 'ГК РФ ч. II')
            .replace('ГРАЖДАНСКИЙ КОДЕКС РОССИЙСКОЙ ФЕДЕРАЦИИ ЧАСТЬ ПЕРВАЯ', 'ГК РФ ч. I')
            .replace('ГРАЖДАНСКИЙ КОДЕКС РОССИЙСКОЙ ФЕДЕРАЦИИ', 'ГК РФ')
            .replace('ТРУДОВОЙ КОДЕКС РОССИЙСКОЙ ФЕДЕРАЦИИ', 'ТК РФ')
            .replace('НАЛОГОВЫЙ КОДЕКС РОССИЙСКОЙ ФЕДЕРАЦИИ ЧАСТЬ ВТОРАЯ', 'НК РФ ч. II')
            .replace('НАЛОГОВЫЙ КОДЕКС РОССИЙСКОЙ ФЕДЕРАЦИИ ЧАСТЬ ПЕРВАЯ', 'НК РФ ч. I')
            .replace('КОДЕКС РОССИЙСКОЙ ФЕДЕРАЦИИ ОБ АДМИНИСТРАТИВНЫХ ПРАВОНАРУШЕНИЯХ', 'КоАП РФ')
            .replace('УГОЛОВНЫЙ КОДЕКС РОССИЙСКОЙ ФЕДЕРАЦИИ', 'УК РФ')
            .trim();

    return (
        <div className="flex flex-col h-full bg-[#161616] border-l border-[#FFFFFF0A]">
            {/* Шапка */}
            <div className="flex-shrink-0 flex items-center justify-between px-4 pt-[2.5vw] pb-4 border-b border-[#FFFFFF0A]">
                <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-[8px] bg-[#3371FB18] border border-[#3371FB30] flex items-center justify-center">
                        <svg className="w-3.5 h-3.5 text-[#3371FB]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                        </svg>
                    </div>
                    <div>
                        <p className="text-white text-sm font-medium">Правовая база</p>
                        <p className="text-[#FFFFFF44] text-xs">{sources.length} {sources.length === 1 ? 'норма' : sources.length < 5 ? 'нормы' : 'норм'}</p>
                    </div>
                </div>
                <button
                    onClick={onClose}
                    className="w-7 h-7 rounded-[8px] bg-[#FFFFFF08] hover:bg-[#FFFFFF12] flex items-center justify-center transition-colors"
                >
                    <svg className="w-3.5 h-3.5 text-[#FFFFFF66]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>
            </div>

            {/* Список источников */}
            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2" style={{ scrollbarWidth: 'none' }}>
                {sources.map((src, idx) => {
                    const isExpanded = expandedId === src.atom_id;
                    const actShort = shortActName(src.act_name);

                    return (
                        <motion.div
                            key={src.atom_id}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.04, duration: 0.25 }}
                            className="rounded-[12px] border border-[#FFFFFF0A] bg-[#FFFFFF04] hover:bg-[#FFFFFF07] transition-colors overflow-hidden"
                        >
                            {/* Карточка-шапка */}
                            <button
                                className="w-full text-left px-3 py-2.5 flex items-start gap-2.5"
                                onClick={() => setExpandedId(isExpanded ? null : src.atom_id)}
                            >
                                {/* Индекс */}
                                <span className="flex-shrink-0 mt-0.5 w-5 h-5 rounded-[5px] bg-[#3371FB18] border border-[#3371FB30] text-[10px] text-[#3371FB] flex items-center justify-center font-semibold">
                                    {idx + 1}
                                </span>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-1.5 mb-0.5">
                                        <span className="text-[#3371FB] text-xs font-semibold">Ст. {src.article.replace('.', '')}</span>
                                        <span className="text-[#FFFFFF22] text-xs">·</span>
                                        <span className="text-[#FFFFFF55] text-xs truncate">{actShort}</span>
                                    </div>
                                    <p className="text-[#FFFFFFCC] text-xs leading-relaxed line-clamp-2">{src.clause_text}</p>
                                </div>
                                <svg
                                    className={`flex-shrink-0 mt-0.5 w-3.5 h-3.5 text-[#FFFFFF33] transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                                    fill="none" stroke="currentColor" viewBox="0 0 24 24"
                                >
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                            </button>

                            {/* Раскрытый полный текст */}
                            <AnimatePresence initial={false}>
                                {isExpanded && (
                                    <motion.div
                                        key="expanded"
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: 'auto', opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        transition={{ duration: 0.2 }}
                                        className="overflow-hidden"
                                    >
                                        <div className="px-3 pb-3 pt-1 border-t border-[#FFFFFF08]">
                                            <p className="text-[#FFFFFF44] text-[10px] uppercase tracking-wider mb-1.5">Полный текст статьи</p>
                                            <p className="text-[#FFFFFFB2] text-xs leading-relaxed whitespace-pre-line">{src.article_full_text}</p>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </motion.div>
                    );
                })}
            </div>
        </div>
    );
};

export default SourcesPanel;
