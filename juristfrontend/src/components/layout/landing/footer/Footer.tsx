import Image from "next/image";
import Link from "next/link";

const Footer = () => {
    return (
        <footer className="grid grid-rows-[min-content_min-content] md:grid-rows-1 gap-8 md:gap-12 lg:gap-[5vw] w-full h-fit py-6 md:py-8 lg:py-[1.5vw] px-4 md:px-0">
            <div className="flex flex-col md:flex-row h-min w-full items-start justify-between min-h-0 gap-8 md:gap-6 lg:gap-0 md:pr-8 lg:pr-[5vw]">
                <Image
                    src={'landingImages/yU-RI big.svg'}
                    alt={'logo'}
                    width={156}
                    height={20}
                    className="w-20 md:w-28 lg:w-[100px] h-auto"
                />
                <div className="grid grid-cols-2  gap-8 md:gap-6 lg:gap-[2vw] w-full md:w-auto">
                    <nav className="flex flex-col gap-2 md:gap-3 lg:gap-[0.8vw]">
                        <header className="text-sm md:text-base lg:text-[15px] font-medium">Navigation</header>
                        <Link href={'/landing'} className="text-[#FFFFFFB2] text-xs md:text-sm lg:text-[11px] hover:text-white transition-colors">Главная</Link>
                        <Link href={'/login'} className="text-[#FFFFFFB2] text-xs md:text-sm lg:text-[11px] hover:text-white transition-colors">Вход</Link>
                        <Link href={'/register'} className="text-[#FFFFFFB2] text-xs md:text-sm lg:text-[11px] hover:text-white transition-colors">Регистрация</Link>
                        <Link href={'/login'} className="text-[#FFFFFFB2] text-xs md:text-sm lg:text-[11px] hover:text-white transition-colors">Чат</Link>
                    </nav>

                    <div className="flex flex-col justify-between gap-4 md:gap-3 lg:gap-[1vw] min-h-0">
                        <section className="flex flex-col gap-2 md:gap-3 lg:gap-[0.8vw]">
                            <header className="text-sm md:text-base lg:text-[15px] font-medium">Contacts</header>
                            <span className="text-[#FFFFFFB2] text-xs md:text-sm lg:text-[11px]">+7 925 258 46 20</span>
                            <span className="text-[#FFFFFFB2] text-xs md:text-sm lg:text-[11px]">support@yu-ri.ru</span>
                            <span className="text-[#FFFFFFB2] text-xs md:text-sm lg:text-[11px]">Москва, Покровский бульвар, дом 11</span>
                        </section>

                        <div className="flex flex-row items-start gap-4 md:gap-6 lg:gap-[2vw] mt-auto">
                            <Image 
                                src={'landingImages/whatsapp.svg'} 
                                alt={'whatsapp'} 
                                width={18} 
                                height={18}
                                className="w-4 md:w-5 lg:w-[18px] h-auto cursor-pointer hover:opacity-80 transition-opacity"
                            />
                                <Image 
                                    src={'landingImages/instagram.svg'} 
                                    alt={'instagram'} 
                                    width={18} 
                                    height={18}
                                    className="w-4 md:w-5 lg:w-[18px] h-auto cursor-pointer hover:opacity-80 transition-opacity"
                                />
                            <Image 
                                src={'landingImages/telegram.svg'} 
                                alt={'telegram'} 
                                width={18} 
                                height={18}
                                className="w-4 md:w-5 lg:w-[18px] h-auto cursor-pointer hover:opacity-80 transition-opacity"
                            />
                            <Image 
                                src={'landingImages/facebook.svg'} 
                                alt={'facebook'} 
                                width={18} 
                                height={18}
                                className="w-4 md:w-5 lg:w-[18px] h-auto cursor-pointer hover:opacity-80 transition-opacity"
                            />
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex flex-row h-fit w-full items-start justify-between pt-4 md:pt-0 border-t md:border-t-0 border-[#FFFFFF1A]">
                <span className="text-[#FFFFFFB2] text-[10px] md:text-xs lg:text-[9px]">YU-RI. All Rights Reserved.</span>
                <span className="text-[#FFFFFFB2] text-[10px] md:text-xs lg:text-[9px]">© 2025</span>
            </div>
        </footer>
    )
}

export default Footer;