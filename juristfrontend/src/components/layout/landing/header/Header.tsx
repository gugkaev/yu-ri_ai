'use client'

import Image from "next/image";
import Link from "next/link";
import {usePathname} from "next/navigation";

const Header = () => {
    const pathName = usePathname();
    return (
        <header className="grid grid-cols-[10vw_1fr] md:grid-cols-[15vw_1fr] lg:grid-cols-[20vw_40vw] h-fit items-center ">
            <Image 
                src='/landingImages/yU-RI.svg' 
                alt='logo' 
                width={79} 
                height={20} 
                className='w-7 sm:w-9 md:w-11 lg:w-[60px] xl:w-[70px] h-auto hover:cursor-pointer'
            />
            <nav className='flex flex-row gap-3 sm:gap-4 md:gap-6 lg:gap-[2vw] text-[10px] sm:text-xs md:text-sm lg:text-[12px] items-center'>
                <Link 
                    href='/landing' 
                    className={`hover:text-[#3371FB] transition-colors ${pathName === '/landing' ? 'underline underline-offset-4 md:underline-offset-8 decoration-[#3371FB]' : ''}`}
                >
                    Главная
                </Link>
                <Link
                    href='/login'
                    className='text-white hover:text-[#3371FB] transition-colors'
                >
                    Вход
                </Link>

            </nav>
        </header>
    )
}

export default Header;