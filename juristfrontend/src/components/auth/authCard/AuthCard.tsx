import Link from "next/link";
import {ReactNode} from "react";
import {usePathname} from "next/navigation";
import Image from "next/image";

const AuthCard = ({children}: {children: ReactNode}) => {
    const pathName = usePathname();
    return (
        <div className='flex items-center justify-center min-h-screen px-4 py-6'>
            <div className='flex flex-col bg-[#1D1D1D] rounded-[12px] sm:rounded-[14px] md:rounded-[16px] p-6 sm:p-8 md:p-10 lg:p-[1.5vw] gap-4 sm:gap-5 md:gap-6 lg:gap-[2vw] w-full max-w-[400px] sm:max-w-[450px] md:max-w-[500px] lg:max-w-[25vw]'>
                <h1 className='self-center mb-2 sm:mb-3 md:mb-4 lg:mb-[0.6vw]'>
                    <Image
                        src={'/authImages/yU-RI.svg'}
                        alt={'logo'}
                        width={117}
                        height={30}
                        className='w-20 h-auto sm:w-24 md:w-28 lg:w-[117px]'
                    />
                </h1>
                <h2 className='flex flex-row text-base sm:text-lg md:text-xl lg:text-[25px] text-white gap-3 sm:gap-4 md:gap-6 lg:gap-[1.5vw] justify-center'>
                    <Link 
                        href='/login' 
                        className={`hover:text-[#3371FB] transition-colors ${pathName === '/login' ? 'underline underline-offset-4 md:underline-offset-8 decoration-1.5 decoration-[#3371FB]' : ''}`}
                    >
                        Авторизация
                    </Link>

                    <Link 
                        href='/register' 
                        className={`hover:text-[#3371FB] transition-colors ${pathName === '/register' ? 'underline underline-offset-4 md:underline-offset-8 decoration-1.5 decoration-[#3371FB]' : ''}`}
                    >
                        Регистрация
                    </Link>
                </h2>
                {children}
            </div>
        </div>
    )
}

export default AuthCard;