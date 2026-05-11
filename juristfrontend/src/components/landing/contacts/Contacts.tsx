import Image from "next/image";
const Contacts = () => {

    return (
        <section className='grid grid-cols-[10vw_1fr] md:grid-cols-[15vw_1fr] lg:grid-cols-[20vw_1fr] items-center h-fit'>
            {/* Левая зона без pointer */}
            <div className='flex justify-start'></div>

            <div className='flex flex-col gap-8 sm:gap-12 md:gap-20 lg:gap-24 xl:gap-[10vw]'>
                <header className='text-xl sm:text-2xl md:text-3xl lg:text-4xl xl:text-[50px] underline underline-offset-4 sm:underline-offset-8 md:underline-offset-16 decoration-1 sm:decoration-2 decoration-[#3371FB] text-start md:text-left'>
                    Контакты
                </header>

                <div className='flex flex-col gap-6 sm:gap-8 md:gap-12 lg:gap-16 xl:gap-[5.2vw]'>
                    <div className='flex flex-col sm:flex-row gap-5 sm:gap-8 md:gap-12 lg:gap-16 xl:gap-[10vw]'>
                        <article className='flex flex-col gap-1 sm:gap-2'>
                            <span className='text-[#FFFFFFB2] text-[10px] sm:text-xs'>ТЕЛЕФОН</span>
                            <span className='sm:text-lg md:text-xl lg:text-2xl xl:text-[35px]'>+7 925 258 46 20</span>
                        </article>

                        <article className='flex flex-col gap-1 sm:gap-2'>
                            <span className='text-[#FFFFFFB2] text-[10px] sm:text-xs'>ПОЧТА</span>
                            <span className='sm:text-lg md:text-xl lg:text-2xl xl:text-[35px] break-all'>support@yu-ri.ru</span>
                        </article>
                    </div>

                    <div className='flex flex-col gap-1 sm:gap-2'>
                        <span className='text-[#FFFFFFB2] text-[10px] sm:text-xs'>АДРЕС</span>
                        <span className='sm:text-lg md:text-xl lg:text-2xl xl:text-[35px]'>Москва, Покровский бульвар, дом 11</span>
                    </div>
                </div>
            </div>

        </section>
    )
}

export default Contacts;