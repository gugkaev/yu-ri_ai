'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, UserLogin, UserRegisterForm } from '@/types/auth.types';
import authService from '@/services/auth.service';
import { getToken, getRefreshToken } from '@/utils/token.utils';
import { handleApiError } from '@/utils/error.utils';
import { useRouter } from 'next/navigation';

interface AuthContextType {
    user: User | null;
    isLoading: boolean;
    error: string | null;
    userEmail: string | null;
    login: (credentials: UserLogin) => Promise<void>;
    register: (userData: UserRegisterForm) => Promise<void>;
    verifyCode: (code: string) => Promise<void>;
    resendCode: () => Promise<void>;
    logout: () => void;
    clearError: () => void;
    refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const [userEmail, setUserEmail] = useState<string | null>(null);
    const router = useRouter();

    const refreshUser = async () => {
        try {
            const userData = await authService.getCurrentUser();
            setUser(userData);
        } catch (err) {
            console.error('Failed to refresh user:', err);
        }
    };

    useEffect(() => {
        const checkAuth = async () => {
            setIsLoading(true);
            const accessToken = getToken();
            const refreshToken = getRefreshToken();
            
            if (!accessToken && refreshToken) {
                try {
                    await authService.refreshToken();
                } catch {
                    authService.logout();
                    setIsLoading(false);
                    return;
                }
            }
            
            const currentToken = getToken();
            if (currentToken) {
                try {
                    const userData = await authService.getCurrentUser();
                    setUser(userData);
                } catch (err) {
                    console.error('Error loading user:', err);
                    if (err && typeof err === 'object' && 'status_code' in err && err.status_code === 401) {
                        authService.logout();
                    }
                }
            }
            setIsLoading(false);
        };
        checkAuth();
    }, []);

    const login = async (credentials: UserLogin) => {
        try {
            setIsLoading(true);
            setError(null);
            
            await authService.login(credentials);
            
            try {
                const userData = await authService.getCurrentUser();
                setUser(userData);
            } catch {
                // Игнорируем ошибку, пользователь уже авторизован
            }
            
            setError(null);
            router.push('/chat');
        } catch (err) {
            const errorMessage = handleApiError(err);
            setError(errorMessage);
            throw err;
        } finally {
            setIsLoading(false);
        }
    };

    const register = async (userData: UserRegisterForm) => {
        try {
            setIsLoading(true);
            setError(null);
            
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            const { passwordConfirm: _, ...registerData } = userData;
            
            await authService.register(registerData);
            
            setUserEmail(userData.email);
            
            setError(null);
            router.push('/verify-email');
        } catch (err) {
            const errorMessage = handleApiError(err);
            setError(errorMessage);
        } finally {
            setIsLoading(false);
        }
    };

    const verifyCode = async (code: string) => {
        try {
            setIsLoading(true);
            setError(null);
            
            if (!userEmail) {
                setError('Email не найден. Пожалуйста, зарегистрируйтесь снова.');
                throw {
                    status_code: 400,
                    detail: 'Email не найден. Пожалуйста, зарегистрируйтесь снова.',
                };
            }
            
            const response = await authService.verifyEmailCode(userEmail, code);
            
            setError(null);
            
            if (response.access_token && response.refresh_token) {
                try {
                    const userData = await authService.getCurrentUser();
                    setUser(userData);
                } catch {
                    // Игнорируем ошибку, пользователь уже авторизован
                }
                // редирект не делаем — пользователь сам нажмёт кнопку в VerifyCard
            }
            // если токены не вернулись — статус 'success' всё равно покажет кнопку
        } catch (err) {
            const errorMessage = handleApiError(err);
            setError(errorMessage);
            throw err;
        } finally {
            setIsLoading(false);
        }
    };

    const resendCode = async () => {
        try {
            setIsLoading(true);
            setError(null);
            if (!userEmail) {
                setError('Email не найден. Пожалуйста, зарегистрируйтесь снова.');
                throw new Error('Email не найден');
            }
            await authService.resendVerificationCode(userEmail);
        } catch (err) {
            const errorMessage = handleApiError(err);
            setError(errorMessage);
            throw err;
        } finally {
            setIsLoading(false);
        }
    };

    const logout = () => {
        try {
            authService.logout();
            setUser(null);
            setUserEmail(null);
            setError(null);
            router.push('/login');
        } catch {
            setUser(null);
            setUserEmail(null);
            setError(null);
            router.push('/login');
        }
    };

    const clearError = () => {
        setError(null);
    };

    const value: AuthContextType = {
        user,
        isLoading,
        error,
        userEmail,
        login,
        register,
        verifyCode,
        resendCode,
        logout,
        clearError,
        refreshUser,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth должен использоваться внутри AuthProvider');
    }
    return context;
};

