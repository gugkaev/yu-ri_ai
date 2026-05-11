'use client'
import Image from 'next/image'
import { useChat } from '@/hooks/useChat'
import { useAuth } from '@/context/AuthContext'
import { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from 'react-dom';
import ProfileModal from '@/components/profile/ProfileModal';

interface ChatSidebarProps {
    onEditorOpen: (arg: boolean) => void;
    isEditorOpen: boolean;
}

const ChatSidebar = ({onEditorOpen, isEditorOpen}: ChatSidebarProps) => {
    const { chats, currentChat, selectChat, createNewChat, loadChats, deleteChat, pinChat, isLoading } = useChat();
    const { logout, user, refreshUser } = useAuth();
    const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
    const [isSearching, setSearching] = useState(false);
    const [searchValue, setSearchValue] = useState<string>('');
    const [openMenuId, setOpenMenuId] = useState<number | null>(null);
    const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });
    const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
    const [userMenuPosition, setUserMenuPosition] = useState({ top: 0, left: 0 });
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const [mounted, setMounted] = useState(false);
    const buttonRefs = useRef<{ [key: number]: HTMLButtonElement | null }>({});
    const userMenuButtonRef = useRef<HTMLButtonElement | null>(null);

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (!user && refreshUser) {
            refreshUser();
        }
    }, [user, refreshUser]);

    useEffect(() => {
        loadChats();
    }, [loadChats]);

    useEffect(() => {
        if (isEditorOpen) {
            setIsSidebarOpen(false);
        } else {
            setIsSidebarOpen(true);
        }
    }, [isEditorOpen]);

    const filteredChats = useMemo(() => {
        const validChats = chats.filter(chat => chat.id !== undefined && chat.id !== null);
        const result = !searchValue.trim()
            ? validChats
            : validChats.filter(chat =>
                chat.title.toLowerCase().includes(searchValue.toLowerCase())
              );
        return [...result].sort((a, b) => {
            if (a.is_pinned === b.is_pinned) return 0;
            return a.is_pinned ? -1 : 1;
        });
    }, [chats, searchValue]);

    const handleNewChat = async () => {
        const newChat = await createNewChat('Новый чат');
    };

    const handleSelectChat = async (chatId: number) => {
        await selectChat(chatId);
    };

    const handleDeleteChat = async (e: React.MouseEvent, chatId: number) => {
        e.stopPropagation();
        setOpenMenuId(null);
        await deleteChat(chatId);
    };

    const handlePinChat = async (e: React.MouseEvent, chatId: number) => {
        e.stopPropagation();
        setOpenMenuId(null);
        await pinChat(chatId);
    };

    const handleMenuEnter = (e: React.MouseEvent, chatId: number) => {
        // Появление меню ровно под курсором
        setMenuPosition({
            top: e.clientY - 60,
            left: e.clientX - 20
        });
        setOpenMenuId(chatId);
    };

    const handleMenuLeave = () => {
        setOpenMenuId(null);
    };

    const handleUserMenuEnter = (e: React.MouseEvent) => {
        // Появление меню ближе к курсору
        setUserMenuPosition({
            top: e.clientY - 60,
            left: e.clientX - 20
        });
        setIsUserMenuOpen(true);
    };

    const handleUserMenuLeave = () => {
        setIsUserMenuOpen(false);
    };

    const handleSettings = () => {
        setIsUserMenuOpen(false);
        setIsProfileOpen(true);
    };

    const handleLogout = () => {
        try {
            setIsUserMenuOpen(false);
            logout();
        } catch (error) {
            console.error('Ошибка при выходе:', error);
            // Все равно закрываем меню
            setIsUserMenuOpen(false);
        }
    };

    return (
        <>
            {isSidebarOpen && (
                <aside className="w-64 sm:w-72 md:w-80 lg:w-[20vw] bg-[#262626] flex flex-col h-full gap-4 md:gap-6 lg:gap-[2vw] py-4 md:py-6 lg:py-[2.5vw] px-3 md:px-4 lg:px-[2vw]">
                    <header className={'flex flex-row h-min w-full justify-between items-center'}>
                        <Image
                            src='/chatImages/yU-RI (3).svg'
                            alt={'logo'}
                            width={70}
                            height={16}
                            className="w-14 md:w-16 lg:w-[70px] h-auto"
                        />

                        <Image
                            src='/chatImages/chatOpen.svg'
                            alt={'toggle sidebar'}
                            width={20}
                            height={20}
                            onClick={() => setIsSidebarOpen(false)}
                            className={'hover:cursor-pointer w-4 md:w-5 h-auto'}
                        />
                    </header>

                    <nav className={'flex flex-col gap-1'}>
                        <header className={'text-[10px] text-[#FFFFFF80] mb-1'}>Действия</header>
                        
                        {/* Поиск */}
                        <span
                            className={'flex flex-row gap-2 rounded-[8px] p-2 md:p-[0.7vw] hover:bg-[#333333] hover:cursor-pointer'}
                            onClick={() => setSearching(true)}
                        >
                            <Image
                                src={'/chatImages/Search.svg'}
                                alt={'search'}
                                width={18}
                                height={18}
                                className="w-4 md:w-[18px] h-auto"
                            />
                            {isSearching ? (
                                <input
                                    placeholder={'Поиск...'}
                                    type="text"
                                    value={searchValue}
                                    onChange={(e) => setSearchValue(e.target.value)}
                                    onBlur={() => !searchValue && setSearching(false)}
                                    autoFocus
                                    className={'outline-none border-none bg-transparent text-white text-xs md:text-[13px] w-full'}
                                />
                            ) : (
                                <span className={'text-white text-xs md:text-[13px]'}>Поиск в чатах</span>
                            )}
                        </span>

                        {/* Новый чат */}
                        <span 
                            className={'flex flex-row gap-2 rounded-[8px] p-2 md:p-[0.7vw] hover:bg-[#333333] hover:cursor-pointer'}
                            onClick={handleNewChat}
                        >
                            <Image
                                src={'/chatImages/NewFile.svg'}
                                alt={'new chat'}
                                width={18}
                                height={18}
                                className="w-4 md:w-[18px] h-auto"
                            />
                            <span className={'text-white text-xs md:text-[13px]'}>Новый чат</span>
                        </span>

                        {/* Открыть редактор */}
                        <span
                            className={'flex flex-row gap-2 rounded-[8px] p-2 md:p-[0.7vw] hover:bg-[#333333] hover:cursor-pointer'}
                            onClick={() => {
                                onEditorOpen(true);
                                setIsSidebarOpen(false);
                            }}
                        >
                            <Image
                                src={'/chatImages/Edit_Pencil.svg'}
                                alt={'open editor'}
                                width={18}
                                height={18}
                                className="w-4 md:w-[18px] h-auto"
                            />
                            <span className={'text-white text-xs md:text-[13px]'}>Открыть редактор</span>
                        </span>
                    </nav>

                    {/* Список чатов */}
                    <section className={'flex flex-col gap-1 flex-1 overflow-hidden'}>
                        <header className={'text-[10px] text-[#FFFFFF80] mb-1'}>
                            Чаты {chats.length > 0 && `(${chats.length})`}
                        </header>
                        
                        <div className="flex flex-col gap-1 overflow-y-auto flex-1 pr-1 custom-scrollbar">
                            {isLoading && chats.length === 0 ? (
                                <div className="text-[#FFFFFF80] text-xs text-center py-4">
                                    Загрузка...
                                </div>
                            ) : filteredChats.length === 0 ? (
                                <div className="text-[#FFFFFF80] text-xs text-center py-4">
                                    {searchValue ? 'Ничего не найдено' : 'Нет чатов'}
                                </div>
                            ) : (
                                    filteredChats.map((chat, index) => (
                                    <div
                                        key={chat.id ?? `chat-${index}`}
                                        onClick={() => chat.id && handleSelectChat(chat.id)}
                                        className={`relative group flex flex-row items-center justify-between gap-2 rounded-[8px] p-2 md:p-[0.7vw] hover:bg-[#333333] hover:cursor-pointer  transition-colors ${
                                            currentChat?.id === chat.id ? 'bg-[#333333]' : ''
                                        }`}
                                    >
                                        {chat.is_pinned && (
                                            <Image
                                                src={'chatImages/pin_icon.svg'}
                                                alt="pinned"
                                                width={8}
                                                height={8}
                                                className="absolute left-1 top-1 opacity-50 flex-shrink-0"
                                            />
                                        )}
                                         <div className="flex items-center min-w-0">
                                             <span className="text-white group-hover:text-[#3371FB] text-xs md:text-[13px] truncate">
                                                 {chat.title}
                                             </span>
                                         </div>

                                        {chat.id && (
                                            <button
                                                ref={(el) => { if (chat.id) buttonRefs.current[chat.id] = el; }}
                                                onMouseEnter={(e) => handleMenuEnter(e, chat.id)}
                                                onClick={(e) => e.stopPropagation()}
                                                className={`px-1 py-2 hover:bg-[#FFFFFF1A] rounded-[40px] transition-all cursor-pointer ${
                                                    openMenuId === chat.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                                                }`}
                                            >
                                                <Image
                                                    src={'chatImages/threePoints.svg'}
                                                    alt="menu"
                                                    width={12}
                                                    height={12}
                                                />
                                            </button>
                                        )}
                                    </div>
                                ))
                            )}
                        </div>
                    </section>

                    <section className={'group flex flex-row items-center h-fit w-full gap-2 pr-4'}>
                        <Image
                            src={'/chatImages/user.svg'}
                            alt={'avatar'}
                            width={25}
                            height={25}
                            className=" h-full w-auto"
                        />
                        <div className={'flex flex-row flex-1 justify-between items-center'}>
                            <div className={'flex flex-col gap-1 h-fit'}>
                                <span className={'flex flex-row gap-1 text-[13px] text-white'}>
                                    <span>{user?.username.split(' ')[0] || 'Пользователь'}</span>
                                    <span>{user?.username.split(' ')[1] || ''}</span>
                                </span>
                                <span className={'text-[10px] text-[#FFFFFF80]'}>
                                    {user?.email || 'email@example.com'}
                                </span>
                            </div>

                            <button
                                ref={userMenuButtonRef}
                                onMouseEnter={handleUserMenuEnter}
                                onClick={(e) => e.stopPropagation()}
                                className={`px-1 py-2 hover:bg-[#FFFFFF1A] rounded-[40px] transition-all cursor-pointer`}
                            >
                                <Image
                                    src={'chatImages/threePoints.svg'}
                                    alt="menu"
                                    width={12}
                                    height={12}
                                />
                            </button>
                        </div>
                    </section>
                </aside>
            )}

            {!isSidebarOpen && (
                <aside className={'absolute top-4 md:top-[2.5vw] left-3 md:left-[2vw] flex flex-row gap-2 md:gap-3 rounded-[8px] bg-[#262626] w-fit h-fit p-2 md:p-[0.7vw] z-50'}>
                    <Image
                        src='/chatImages/chatOpen.svg'
                        alt={'open sidebar'}
                        width={18}
                        height={18}
                        onClick={() => {
                            // Если редактор открыт - сначала закрываем его с проверкой изменений
                            if (isEditorOpen) {
                                const closeEditor = (window as Window & { closeDocumentEditor?: () => void; openSidebarAfterClose?: () => void }).closeDocumentEditor;
                                const windowWithFunctions = window as Window & { openSidebarAfterClose?: () => void };
                                
                                // Устанавливаем callback для открытия сайдбара после закрытия редактора
                                windowWithFunctions.openSidebarAfterClose = () => {
                                    setIsSidebarOpen(true);
                                    delete windowWithFunctions.openSidebarAfterClose;
                                };
                                
                                if (closeEditor) {
                                    closeEditor();
                                } else {
                                    onEditorOpen(false);
                                    setIsSidebarOpen(true);
                                }
                            } else {
                                setIsSidebarOpen(true);
                            }
                        }}
                        className={'hover:cursor-pointer w-4 md:w-[18px] h-auto'}
                    />

                    <Image
                        src='/chatImages/NewFile.svg'
                        alt={'new chat'}
                        width={20}
                        height={20}
                        onClick={handleNewChat}
                        className={'hover:cursor-pointer w-4 md:w-5 h-auto'}
                    />

                    <Image
                        src='/chatImages/Edit_Pencil.svg'
                        alt={'editor'}
                        width={20}
                        height={20}
                        onClick={() => {
                            if (isEditorOpen) {
                                const closeEditor = (window as Window & { closeDocumentEditor?: () => void }).closeDocumentEditor;
                                if (closeEditor) {
                                    closeEditor();
                                } else {
                                    onEditorOpen(false);
                                }
                            } else {
                                // Иначе открываем редактор
                                onEditorOpen(true);
                            }
                        }}
                        className={'hover:cursor-pointer w-4 md:w-5 h-auto'}
                    />
                </aside>
            )}

            {/* Portal для меню чатов - рендерится поверх всего */}
            {mounted && openMenuId !== null && createPortal(
                <div 
                    className="fixed z-[9999] flex flex-col bg-[#333333] rounded-[8px] p-1 shadow-xl border border-[#444444]"
                    style={{ top: `${menuPosition.top}px`, left: `${menuPosition.left}px` }}
                    onMouseLeave={handleMenuLeave}
                    onClick={(e) => e.stopPropagation()}
                    onMouseOut={(e) => {
                        const related = e.relatedTarget as HTMLElement | null;
                        if (!related || !e.currentTarget.contains(related)) {
                            handleMenuLeave();
                        }
                    }}
                >
                    <button
                        onClick={(e) => handleDeleteChat(e, openMenuId)}
                        className="flex flex-row px-3 py-2 gap-2 items-center text-white text-xs md:text-[13px] hover:bg-[#FFFFFF1A] rounded-[8px] cursor-pointer whitespace-nowrap"
                    >
                        <Image
                            src={'chatImages/Trash_Empty.svg'}
                            alt="tresh"
                            width={16}
                            height={18}
                        />
                        Удалить
                    </button>
                    <button
                        onClick={(e) => handlePinChat(e, openMenuId)}
                        className="flex flex-row px-3 py-2 gap-2 items-center text-white text-xs md:text-[13px] hover:bg-[#FFFFFF1A] rounded-[8px] cursor-pointer whitespace-nowrap"
                    >
                        <Image
                            src={'chatImages/pin_icon.svg'}
                            alt="pin"
                            width={16}
                            height={18}
                        />
                        {chats.find(c => c.id === openMenuId)?.is_pinned ? 'Открепить' : 'Закрепить'}
                    </button>
                </div>,
                document.body
            )}

            {/* Portal для меню пользователя */}
            {mounted && isUserMenuOpen && createPortal(
                <div 
                    className="fixed z-[9999] flex flex-col bg-[#333333] rounded-[8px] p-1 shadow-xl border border-[#444444]"
                    style={{ top: `${userMenuPosition.top}px`, left: `${userMenuPosition.left}px` }}
                    onMouseLeave={handleUserMenuLeave}
                    onClick={(e) => e.stopPropagation()}
                    onMouseOut={(e) => {
                        const related = e.relatedTarget as HTMLElement | null;
                        if (!related || !e.currentTarget.contains(related)) {
                            handleUserMenuLeave();
                        }
                    }}
                >
                    <button
                        onClick={handleSettings}
                        className="flex flex-row px-3 py-2 gap-2 items-center text-white text-xs md:text-[13px] hover:bg-[#FFFFFF1A] rounded-[8px] cursor-pointer whitespace-nowrap"
                    >
                        <Image
                            src={'chatImages/Settings.svg'}
                            alt="settings"
                            width={16}
                            height={18}
                        />
                        Настройки
                    </button>
                    <button
                        onClick={handleLogout}
                        className="flex flex-row px-3 py-2 gap-2 items-center text-white text-xs md:text-[13px] hover:bg-[#FFFFFF1A] rounded-[8px] cursor-pointer whitespace-nowrap"
                    >
                        <Image
                            src={'chatImages/Log_Out.svg'}
                            alt="logout"
                            width={16}
                            height={18}
                        />
                        Выйти
                    </button>
                </div>,
                document.body
            )}
            <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
        </>
    )
}

export default ChatSidebar;
