'use client'
import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '@/context/AuthContext';
import apiRequest from '@/lib/api/client';

interface ProfileModalProps {
    isOpen: boolean;
    onClose: () => void;
}

type Tab = 'profile' | 'security';

export default function ProfileModal({ isOpen, onClose }: ProfileModalProps) {
    const { user, refreshUser } = useAuth();
    const [activeTab, setActiveTab] = useState<Tab>('profile');
    const [mounted, setMounted] = useState(false);

    // Profile tab state
    const [username, setUsername] = useState('');
    const [profileLoading, setProfileLoading] = useState(false);
    const [profileError, setProfileError] = useState('');
    const [profileSuccess, setProfileSuccess] = useState('');

    // Security tab state
    const [oldPassword, setOldPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [securityLoading, setSecurityLoading] = useState(false);
    const [securityError, setSecurityError] = useState('');
    const [securitySuccess, setSecuritySuccess] = useState('');

    const overlayRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (isOpen && user) {
            setUsername(user.username);
            setProfileError('');
            setProfileSuccess('');
            setSecurityError('');
            setSecuritySuccess('');
            setOldPassword('');
            setNewPassword('');
            setConfirmPassword('');
            setActiveTab('profile');
        }
    }, [isOpen, user]);

    const handleOverlayClick = (e: React.MouseEvent) => {
        if (e.target === overlayRef.current) {
            onClose();
        }
    };

    const handleProfileSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setProfileError('');
        setProfileSuccess('');

        if (!username.trim()) {
            setProfileError('Имя пользователя не может быть пустым');
            return;
        }

        setProfileLoading(true);
        try {
            await apiRequest('/api/users/me/', {
                method: 'PATCH',
                body: JSON.stringify({ username: username.trim() }),
            });
            await refreshUser();
            setProfileSuccess('Профиль успешно обновлён');
        } catch (err: unknown) {
            const error = err as { message?: string };
            setProfileError(error.message || 'Не удалось обновить профиль');
        } finally {
            setProfileLoading(false);
        }
    };

    const handlePasswordChange = async (e: React.FormEvent) => {
        e.preventDefault();
        setSecurityError('');
        setSecuritySuccess('');

        if (newPassword.length < 8) {
            setSecurityError('Новый пароль должен содержать не менее 8 символов');
            return;
        }
        if (newPassword !== confirmPassword) {
            setSecurityError('Пароли не совпадают');
            return;
        }

        setSecurityLoading(true);
        try {
            await apiRequest('/api/users/change_password/', {
                method: 'POST',
                body: JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
            });
            setSecuritySuccess('Пароль успешно изменён');
            setOldPassword('');
            setNewPassword('');
            setConfirmPassword('');
        } catch (err: unknown) {
            const error = err as { message?: string };
            setSecurityError(error.message || 'Не удалось изменить пароль');
        } finally {
            setSecurityLoading(false);
        }
    };

    if (!mounted || !isOpen) return null;

    const modal = (
        <div
            ref={overlayRef}
            onClick={handleOverlayClick}
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60"
        >
            <div className="bg-[#262626] rounded-2xl w-full max-w-md mx-4 shadow-2xl overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between px-6 pt-6 pb-4">
                    <h2 className="text-white text-xl font-semibold">Настройки</h2>
                    <button
                        onClick={onClose}
                        className="text-[#A0A0A0] hover:text-white transition-colors p-1 rounded-lg hover:bg-white/10"
                        aria-label="Закрыть"
                    >
                        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                            <path d="M15 5L5 15M5 5l10 10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
                        </svg>
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex px-6 gap-1 border-b border-white/10">
                    <button
                        onClick={() => setActiveTab('profile')}
                        className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors -mb-px ${
                            activeTab === 'profile'
                                ? 'text-white border-b-2 border-[#3371FB]'
                                : 'text-[#A0A0A0] hover:text-white'
                        }`}
                    >
                        Профиль
                    </button>
                    <button
                        onClick={() => setActiveTab('security')}
                        className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors -mb-px ${
                            activeTab === 'security'
                                ? 'text-white border-b-2 border-[#3371FB]'
                                : 'text-[#A0A0A0] hover:text-white'
                        }`}
                    >
                        Безопасность
                    </button>
                </div>

                {/* Content */}
                <div className="px-6 py-6">
                    {activeTab === 'profile' && (
                        <form onSubmit={handleProfileSave} className="flex flex-col gap-4">
                            <div className="flex flex-col gap-1.5">
                                <label className="text-[#A0A0A0] text-sm">Имя пользователя</label>
                                <input
                                    type="text"
                                    value={username}
                                    onChange={e => setUsername(e.target.value)}
                                    className="bg-[#333333] text-white rounded-xl px-4 py-2.5 text-sm outline-none border border-transparent focus:border-[#3371FB]/50 transition-colors placeholder-[#666]"
                                    placeholder="Введите имя пользователя"
                                    autoComplete="username"
                                />
                            </div>

                            {profileError && (
                                <p className="text-red-400 text-sm">{profileError}</p>
                            )}
                            {profileSuccess && (
                                <p className="text-[#3371FB] text-sm">{profileSuccess}</p>
                            )}

                            <button
                                type="submit"
                                disabled={profileLoading}
                                className="mt-2 bg-[#3371FB] hover:bg-[#2560ea] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl px-4 py-2.5 text-sm transition-colors"
                            >
                                {profileLoading ? 'Сохранение...' : 'Сохранить'}
                            </button>
                        </form>
                    )}

                    {activeTab === 'security' && (
                        <form onSubmit={handlePasswordChange} className="flex flex-col gap-4">
                            <div className="flex flex-col gap-1.5">
                                <label className="text-[#A0A0A0] text-sm">Текущий пароль</label>
                                <input
                                    type="password"
                                    value={oldPassword}
                                    onChange={e => setOldPassword(e.target.value)}
                                    className="bg-[#333333] text-white rounded-xl px-4 py-2.5 text-sm outline-none border border-transparent focus:border-[#3371FB]/50 transition-colors placeholder-[#666]"
                                    placeholder="Введите текущий пароль"
                                    autoComplete="current-password"
                                />
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <label className="text-[#A0A0A0] text-sm">Новый пароль</label>
                                <input
                                    type="password"
                                    value={newPassword}
                                    onChange={e => setNewPassword(e.target.value)}
                                    className="bg-[#333333] text-white rounded-xl px-4 py-2.5 text-sm outline-none border border-transparent focus:border-[#3371FB]/50 transition-colors placeholder-[#666]"
                                    placeholder="Минимум 8 символов"
                                    autoComplete="new-password"
                                />
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <label className="text-[#A0A0A0] text-sm">Подтвердите пароль</label>
                                <input
                                    type="password"
                                    value={confirmPassword}
                                    onChange={e => setConfirmPassword(e.target.value)}
                                    className="bg-[#333333] text-white rounded-xl px-4 py-2.5 text-sm outline-none border border-transparent focus:border-[#3371FB]/50 transition-colors placeholder-[#666]"
                                    placeholder="Повторите новый пароль"
                                    autoComplete="new-password"
                                />
                            </div>

                            {securityError && (
                                <p className="text-red-400 text-sm">{securityError}</p>
                            )}
                            {securitySuccess && (
                                <p className="text-[#3371FB] text-sm">{securitySuccess}</p>
                            )}

                            <button
                                type="submit"
                                disabled={securityLoading}
                                className="mt-2 bg-[#3371FB] hover:bg-[#2560ea] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl px-4 py-2.5 text-sm transition-colors"
                            >
                                {securityLoading ? 'Изменение...' : 'Изменить пароль'}
                            </button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );

    return createPortal(modal, document.body);
}
