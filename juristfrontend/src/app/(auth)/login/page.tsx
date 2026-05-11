'use client'
import AuthCard from "@/components/auth/authCard/AuthCard";
import { useState, FormEvent, useEffect, Suspense } from "react";
import FormButton from "@/components/ui/formButton/FormButton";
import { useAuth } from "@/context/AuthContext";
import { useSearchParams } from "next/navigation";

const LoginForm = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [validationError, setValidationError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const { login, isLoading, error } = useAuth();
    const searchParams = useSearchParams();

    useEffect(() => {
        if (searchParams.get('verified') === 'true') {
            setSuccessMessage('Email успешно подтвержден! Теперь можете войти.');
        }
    }, [searchParams]);

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setValidationError('');

        if (!email) {
            setValidationError('Введите почту');
            return;
        }

        if (!email.includes('@') || !email.includes('.')) {
            setValidationError('Введите корректную почту');
            return;
        }

        if (!password) {
            setValidationError('Введите пароль');
            return;
        }
        
        await login({ email, password });
    };

    const displayError = validationError || error;

    return (
        <>
            <AuthCard>
                <form onSubmit={handleSubmit} noValidate className='flex flex-col gap-3 md:gap-[0.8vw]'>
                    {successMessage && (
                        <div className='text-white text-xs sm:text-sm md:text-[0.9vw] text-center'>
                            {successMessage}
                        </div>
                    )}
                    {displayError && (
                        <div className='text-white text-xs sm:text-sm md:text-[0.9vw] text-center'>
                            {displayError}
                        </div>
                    )}
                    
                    <input
                        type='email'
                        placeholder="Введите почту"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        disabled={isLoading}
                        autoComplete="email"
                        suppressHydrationWarning
                        className='outline-none bg-[#333333] p-3 md:p-[0.8vw] text-xs sm:text-sm md:text-[12px] rounded-[8px] focus:bg-[#333333] autofill:bg-[#333333] autofill:text-white'
                    />
                    <div className='relative'>
                        <input
                            type={showPassword ? 'text' : 'password'}
                            placeholder="Введите пароль"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            disabled={isLoading}
                            autoComplete="current-password"
                            suppressHydrationWarning
                            className='outline-none bg-[#333333] p-3 md:p-[0.8vw] pr-10 md:pr-[2.5vw] text-xs sm:text-sm md:text-[12px] rounded-[8px] focus:bg-[#333333] autofill:bg-[#333333] autofill:text-white w-full'
                        />
                        <button
                            type='button'
                            onClick={() => setShowPassword(!showPassword)}
                            className='absolute right-3 md:right-[0.8vw] top-1/2 -translate-y-1/2 text-[#FFFFFFB2] hover:text-white transition-colors'
                            disabled={isLoading}
                        >
                            {showPassword ? (
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 md:w-[1.2vw] md:h-[1.2vw]">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" />
                                </svg>
                            ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 md:w-[1.2vw] md:h-[1.2vw]">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                                </svg>
                            )}
                        </button>
                    </div>

                    <div className='flex flex-col mt-2 md:mt-[0.5vw] gap-2 md:gap-[0.5vw]'>
                        <a href='#' className='self-end text-xs sm:text-sm md:text-[13px] text-[#FFFFFFB2]'>
                            Забыли пароль?
                        </a>

                        <FormButton disabled={isLoading}>
                            {isLoading ? 'ЗАГРУЗКА...' : 'ВОЙТИ'}
                        </FormButton>
                    </div>

                    <span className='self-center text-xs sm:text-sm md:text-[12px] text-white font-semibold'>
                        Нет аккаунта?
                        <a href='/register' className='text-[#3371FB]'> Зарегистрироваться</a>
                    </span>
                </form>
            </AuthCard>
        </>
    )
}

const LoginPage = () => {
    return (
        <Suspense fallback={<div>Загрузка...</div>}>
            <LoginForm />
        </Suspense>
    );
};

export default LoginPage;