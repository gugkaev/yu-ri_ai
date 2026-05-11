import React, { useRef, KeyboardEvent } from 'react';
import FormButton from "@/components/ui/formButton/FormButton";
import { useRouter } from 'next/navigation';

interface VerifyCardProps {
    status: 'input' | 'success' | 'error';
    code: string;
    setCode: (code: string) => void;
    onSubmit: (e: React.FormEvent) => void;
    onResend: () => void;
    resendCountdown: number;
    isLoading: boolean;
    error: string | null;
    userEmail: string | null;
}

const VerifyCard = ({ status, code, setCode, onSubmit, onResend, resendCountdown, isLoading, error, userEmail }: VerifyCardProps) => {
    const router = useRouter();
    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

    const codeDigits = code.padEnd(6, ' ').split('').slice(0, 6);
    
    const handleInputChange = (index: number, value: string) => {

        const newValue = value.slice(0, 1).toUpperCase();
        
        const newCodeArray = [...codeDigits];
        newCodeArray[index] = newValue || ' ';
        const newCode = newCodeArray.join('').trim();
        setCode(newCode);
        
        if (newValue && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }
    };
    
    const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Backspace') {
            e.preventDefault();

            if (codeDigits[index] && codeDigits[index] !== ' ') {
                const newCodeArray = [...codeDigits];
                newCodeArray[index] = ' ';
                const newCode = newCodeArray.join('').trim();
                setCode(newCode);
            } 

            else if (index > 0) {
                inputRefs.current[index - 1]?.focus();
            }
        } else if (e.key === 'ArrowLeft' && index > 0) {
            e.preventDefault();
            inputRefs.current[index - 1]?.focus();
        } else if (e.key === 'ArrowRight' && index < 5) {
            e.preventDefault();
            inputRefs.current[index + 1]?.focus();
        }
    };
    
    const handlePaste = (e: React.ClipboardEvent) => {
        e.preventDefault();
        const pastedData = e.clipboardData.getData('text').toUpperCase().slice(0, 6);
        setCode(pastedData);

        const nextIndex = Math.min(pastedData.length, 5);
        inputRefs.current[nextIndex]?.focus();
    };
    
    const getTitle = () => {
        switch (status) {
            case 'success':
                return 'Аккаунт подтвержден';
            case 'error':
                return 'Подтвердите ваш аккаунт';
            default:
                return 'Подтвердите ваш аккаунт';
        }
    };

    const getContent = (): React.ReactNode => {
        switch (status) {
            case 'success':
                return (
                    <div className='flex flex-col items-center gap-4'>
                        <div className='text-center text-sm sm:text-base md:text-lg lg:text-[0.8vw] uppercase'>
                            Ваш email успешно подтвержден!
                        </div>
                        <button
                            type='button'
                            onClick={() => router.push('/chat')}
                            className='w-full bg-[#3371FB] hover:bg-[#2560ea] text-white font-bold py-3 rounded-[8px] text-sm uppercase transition-colors'
                        >
                            Перейти в чат
                        </button>
                    </div>
                );
            case 'error':
            case 'input':
            default:
                return (
                    <form onSubmit={onSubmit} className='flex flex-col gap-4 '>
                        <div className='text-xs md:text-[13px] lg:text-[0.8vw] text-center text-[#FFFFFFB2]'>
                            Мы отправили письмо с кодом на {userEmail || 'вашу почту'}.<br/>
                            Введите его ниже:<br/>
                        </div>

                        {error && (
                            <div className='text-white text-xs sm:text-sm md:text-base lg:text-[0.9vw] text-center'>
                                {error}
                            </div>
                        )}

                        <div className='flex justify-between'>
                            {[0, 1, 2, 3, 4, 5].map((index) => (
                                <input
                                    key={index}
                                    ref={(el) => {
                                        inputRefs.current[index] = el;
                                    }}
                                    type='text'
                                    inputMode='text'
                                    placeholder='_'
                                    value={codeDigits[index] === ' ' ? '' : codeDigits[index]}
                                    onChange={(e) => handleInputChange(index, e.target.value)}
                                    onKeyDown={(e) => handleKeyDown(index, e)}
                                    onPaste={handlePaste}
                                    disabled={isLoading}
                                    maxLength={1}
                                    className='w-8 h-12 sm:w-10 sm:h-14 md:w-12 md:h-16 outline-none bg-[#333333] text-white text-center text-lg sm:text-xl md:text-2xl font-bold rounded-[8px] focus:placeholder-transparent transition-all uppercase'
                                    autoFocus={index === 0}
                                />
                            ))}
                        </div>

                        <FormButton disabled={isLoading || code.length < 6}>
                            {isLoading ? 'ПРОВЕРКА...' : 'ОТПРАВИТЬ'}
                        </FormButton>

                        <button
                            type='button'
                            onClick={onResend}
                            disabled={resendCountdown > 0 || isLoading}
                            className={`text-center text-[11px] font-bold ${
                                resendCountdown > 0
                                    ? 'text-[#FFFFFF4D] cursor-not-allowed'
                                    : 'text-[#3371FB] hover:cursor-pointer'
                            }`}
                        >
                            {resendCountdown > 0
                                ? `Отправить повторно через ${resendCountdown}с`
                                : 'Отправить код повторно'}
                        </button>

                        <button
                            type='button'
                            onClick={() => router.back()}
                            className={'text-center text-[11px] text-[#3371FB] font-bold  hover:cursor-pointer'}
                        >
                            Назад
                        </button>
                    </form>
                );
        }
    };

    return (
        <div className='flex items-center justify-center min-h-screen px-4'>
            <div className='flex flex-col bg-[#1D1D1D] rounded-[16px] p-6 sm:p-8 md:p-10 lg:p-[1.5vw] gap-2  w-full max-w-[400px] sm:max-w-[450px] md:max-w-[500px] lg:max-w-[25vw]'>
                <span className='text-base md:text-lg lg:text-[1.6vw] text-white font-bold text-center'>
                    {getTitle()}
                </span>
                <div>
                    {getContent()}
                </div>
            </div>
        </div>
    )
}

export default VerifyCard;