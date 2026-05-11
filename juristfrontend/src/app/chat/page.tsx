'use client'
import ChatInput from "@/components/chat/chatInput/ChatInput";
import ChatSidebar from "@/components/chat/chatSidebar/ChatSidebar";
import ChatMessages from "@/components/chat/chatMessages/ChatMessages";
import DocumentEditor from "@/components/chat/documentEditor/DocumentEditor";
import SourcesPanel from "@/components/chat/sourcesPanel/SourcesPanel";
import { useState, useEffect } from "react";
import { useChat } from "@/hooks/useChat";
import { Editor } from "@/components/chat/documentEditor/DocumentEditor";
import chatService from "@/services/chat.service";
import websocketService from "@/services/websocket.service";
import { PendingFile, AiSource } from "@/types/chat.types";
import { markdownToDocxFile } from "@/utils/markdownToDocx";
import { getToken } from "@/utils/token.utils";

const ChatPage = () => {
    const { currentChat, sendMessage, createNewChat, isSendingInChat, regenerateAiResponse, hasMoreMessages, loadMoreMessages, isLoadingMore, interactType, setInteractType, error, clearError } = useChat();
    const isSending = !!currentChat && isSendingInChat(currentChat.id);
    const [isEditorOpen, setIsEditorOpen] = useState(false);
    const [attachedFiles, setAttachedFiles] = useState<PendingFile[]>([]);
    const [viewFile, setViewFile] = useState<File | null>(null);
    const [activeSources, setActiveSources] = useState<AiSource[]>([]);
    const [isSourcesOpen, setIsSourcesOpen] = useState(false);
    const [rightTab, setRightTab] = useState<'editor' | 'sources'>('editor');

    const isAnyPanelOpen = isEditorOpen || isSourcesOpen;
    const chatWidth = isAnyPanelOpen ? 44 : 42;

    const handleOpenSources = (sources: AiSource[]) => {
        setActiveSources(sources);
        setIsSourcesOpen(true);
        setRightTab('sources');
    };
    const chatWidthStyle = { width: `${chatWidth}vw` };

    const messages = currentChat?.messages || [];

    // WS: обновляем статус файла когда парсинг завершён
    useEffect(() => {
        const unsub = websocketService.on('document.processed', (data: { document_id: number; status: string }) => {
            setAttachedFiles(prev => prev.map(f =>
                f.documentId === data.document_id
                    ? { ...f, status: data.status === 'completed' ? 'ready' : 'error' }
                    : f
            ));
        });
        return () => { unsub(); };
    }, []);

    const handleFileAttach = async (file: File) => {
        const fileName = file.name.toLowerCase();
        const isDocx = fileName.endsWith('.doc') || fileName.endsWith('.docx');
        setViewFile(null);

        const pendingFile: PendingFile = { file, status: 'uploading' };

        if (isEditorOpen && isDocx) {
            setAttachedFiles([pendingFile]);
        } else {
            setAttachedFiles(prev => [...prev, pendingFile]);
        }

        try {
            const doc = await chatService.uploadDocument(file);
            setAttachedFiles(prev => prev.map(f =>
                f.file === file ? { ...f, status: 'parsing', documentId: doc.id } : f
            ));
        } catch {
            setAttachedFiles(prev => prev.map(f =>
                f.file === file ? { ...f, status: 'error', errorMsg: 'Ошибка загрузки файла' } : f
            ));
        }
    };

    const handleRemoveFile = (pfToRemove: PendingFile) => {
        const newFiles = attachedFiles.filter(f => f !== pfToRemove);
        setAttachedFiles(newFiles);
        if (newFiles.length === 0 && !viewFile && isEditorOpen) {
            setIsEditorOpen(false);
            if (!isSourcesOpen) setRightTab('editor');
        }
    };

    const fetchWithAuth = async (url: string): Promise<Response> => {
        const token = getToken();
        // Извлекаем релятивный путь (backend возвращает /api/media/..., 
        // но старые сообщения могли содержать http://)
        let fetchUrl = url;
        try {
            const parsed = new URL(url);
            fetchUrl = parsed.pathname + parsed.search;
        } catch {
            // url уже релятивный
        }
        return fetch(fetchUrl, {
            headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        });
    };

    const handleOpenFile = async (fileUrl: string, fileName: string) => {
        try {
            const response = await fetchWithAuth(fileUrl);
            if (!response.ok) {
                console.error(`Failed to fetch file: ${response.status} ${response.statusText}`);
                return;
            }
            const blob = await response.blob();
            const file = new File([blob], fileName, { type: blob.type });
            setViewFile(file);
            setIsEditorOpen(true);
            setRightTab('editor');
        } catch (err) {
            console.error('Error opening file:', err);
        }
    };

    const handleOpenGeneratedDocument = async (markdown: string, filename: string) => {
        try {
            const file = await markdownToDocxFile(markdown, filename);
            setViewFile(file);
            setIsEditorOpen(true);
            setRightTab('editor');
        } catch (err) {
            console.error('Error converting document:', err);
        }
    };

    const handleSendMessage = async (text: string) => {
        const messageText = text.trim();

        if (!messageText) return;

        const preUploadedDocIds = attachedFiles
            .filter(f => f.status === 'ready' && f.documentId != null)
            .map(f => f.documentId!);

        await sendMessage(
            messageText,
            undefined,
            preUploadedDocIds.length > 0 ? preUploadedDocIds : undefined
        );

        setAttachedFiles([]);
    };

    return (
        <div className="relative flex h-full">
            <ChatSidebar 
                onEditorOpen={(flag: boolean) => setIsEditorOpen(flag)}
                isEditorOpen={isEditorOpen}
            />

            <div className="flex-1 flex flex-row h-full gap-0">
                {/* Область чата */}
                <div className={`flex flex-col h-full transition-all duration-300 ${isAnyPanelOpen ? 'w-[calc(50%)]' : 'w-full'}`}>

                    {currentChat ? (
                        <>
                        
                        {/* Если нет сообщений - показываем инпут по центру */}
                        {messages.length === 0 ? (
                            <div className="flex-1 flex items-center pb-[4vw]">
                                <div className="w-full">
                                    <div className="mx-auto" style={chatWidthStyle}>
                                        {error && (
                                            <div className="mb-3 p-3 bg-yellow-900/30 border border-yellow-600/50 rounded-lg text-yellow-200 text-sm flex items-start gap-2">
                                                <span>{error}</span>
                                                <button 
                                                    onClick={clearError}
                                                    className="ml-auto text-yellow-400 hover:text-yellow-300"
                                                >
                                                    ✕
                                                </button>
                                            </div>
                                        )}

                                        
                                        <ChatInput
                                            onSendMessage={handleSendMessage}
                                            onFileAttach={handleFileAttach}
                                            disabled={isSending}
                                            attachedFiles={attachedFiles}
                                            onRemoveFile={handleRemoveFile}
                                            interactType={interactType}
                                            onInteractTypeChange={setInteractType}
                                        />
                                    </div>
                                </div>
                            </div>
                        ) : (
                            /* Если есть сообщения - показываем переписку + инпут внизу */
                            <div className="flex-1 flex flex-col overflow-hidden relative">
                                {isEditorOpen && (
                                    <div className="absolute top-0 left-0 w-full h-24 md:h-32 lg:h-[8vw] bg-gradient-to-b from-black via-black/80 to-transparent z-30 pointer-events-none" />
                                )}
                                <div 
                                    className="flex-1 overflow-y-auto"
                                    style={{
                                        scrollbarWidth: 'none',
                                        msOverflowStyle: 'none',
                                    }}
                                >
                                    <style jsx>{`
                                        div::-webkit-scrollbar {
                                            display: none;
                                        }
                                    `}</style>
                                            <ChatMessages 
                                                messages={messages} 
                                                isLoading={isSending}
                                                isEditorOpen={isAnyPanelOpen}
                                                hasMoreMessages={hasMoreMessages}
                                                isLoadingMore={isLoadingMore}
                                                onLoadMore={loadMoreMessages}
                                                onRegenerateMessage={regenerateAiResponse}
                                                onOpenFile={handleOpenFile}
                                                onSendClarification={handleSendMessage}
                                                onOpenSources={handleOpenSources}
                                                onOpenGeneratedDocument={handleOpenGeneratedDocument}
                                            />
                                </div>
                                <div className="flex-shrink-0 w-full pb-[1.5vw]">
                                    <div className="mx-auto" style={chatWidthStyle}>

                                        {error && (
                                            <div className="mb-3 p-3 bg-red-900/30 border border-red-600/50 rounded-lg text-red-200 text-sm flex items-start gap-2">
                                                <span>{error}</span>
                                                <button
                                                    onClick={clearError}
                                                    className="ml-auto text-red-400 hover:text-red-300 flex-shrink-0"
                                                >
                                                    ✕
                                                </button>
                                            </div>
                                        )}
                                        
                                        <ChatInput
                                            onSendMessage={handleSendMessage}
                                            onFileAttach={handleFileAttach}
                                            disabled={isSending}
                                            attachedFiles={attachedFiles}
                                            onRemoveFile={handleRemoveFile}
                                            interactType={interactType}
                                            onInteractTypeChange={setInteractType}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </>
                ) : (
                    <div className="flex-1 flex w-full items-center justify-center">
                        <div style={chatWidthStyle}>
                            

                            <ChatInput
                                onSendMessage={handleSendMessage}
                                onFileAttach={handleFileAttach}
                                disabled={isSending}
                                attachedFiles={attachedFiles}
                                onRemoveFile={handleRemoveFile}
                                interactType={interactType}
                                onInteractTypeChange={setInteractType}
                            />
                        </div>
                    </div>
                )}
                </div>

                {/* Правая панель: редактор и/или источники */}
                {isAnyPanelOpen && (
                    <div className="flex flex-col bg-[#262626] w-[calc(50%)] h-full animate-slideInRight">
                        {/* Таб-бар (показываем только когда открыты оба) */}
                        {isEditorOpen && isSourcesOpen && (
                            <div className="flex-shrink-0 flex items-center gap-1 px-4 pt-[2.5vw] pb-0">
                                <button
                                    onClick={() => setRightTab('editor')}
                                    className={`px-3 py-1.5 rounded-[8px] text-xs font-medium transition-colors ${
                                        rightTab === 'editor'
                                            ? 'bg-[#FFFFFF14] text-white'
                                            : 'text-[#FFFFFF55] hover:text-[#FFFFFF88]'
                                    }`}
                                >
                                    Документ
                                </button>
                                <button
                                    onClick={() => setRightTab('sources')}
                                    className={`px-3 py-1.5 rounded-[8px] text-xs font-medium transition-colors ${
                                        rightTab === 'sources'
                                            ? 'bg-[#FFFFFF14] text-white'
                                            : 'text-[#FFFFFF55] hover:text-[#FFFFFF88]'
                                    }`}
                                >
                                    Источники
                                    {activeSources.length > 0 && (
                                        <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-[#3371FB33] text-[#3371FB] text-[10px]">
                                            {activeSources.length}
                                        </span>
                                    )}
                                </button>
                            </div>
                        )}

                        {/* Контент редактора */}
                        {isEditorOpen && (!isSourcesOpen || rightTab === 'editor') && (
                            <div className="flex flex-col flex-1 gap-[1vw] px-[1vw] pt-[2.5vw] pb-[1vw] overflow-hidden">
                                <Editor />
                                <DocumentEditor
                                    key={(attachedFiles[0]?.file.name ?? viewFile?.name ?? '') + (attachedFiles[0]?.file.lastModified ?? viewFile?.lastModified ?? '')}
                                    file={attachedFiles[0]?.file || viewFile || null}
                                    onClose={() => {
                                        setIsEditorOpen(false);
                                        setAttachedFiles([]);
                                        setViewFile(null);
                                        if (!isSourcesOpen) setRightTab('editor');
                                    }}
                                    onFileSelect={handleFileAttach}
                                />
                            </div>
                        )}

                        {/* Контент источников */}
                        {isSourcesOpen && (!isEditorOpen || rightTab === 'sources') && (
                            <div className="flex-1 overflow-hidden">
                                <SourcesPanel
                                    sources={activeSources}
                                    onClose={() => {
                                        setIsSourcesOpen(false);
                                        if (!isEditorOpen) setRightTab('editor');
                                    }}
                                />
                            </div>
                        )}
                    </div>
                )}
            </div>

        </div>
    )
}

export default ChatPage;