"use client"

import Button from "@/components/ui/Button";
import {useRouter} from "next/navigation";
import Image from "next/image";
import { motion } from "framer-motion";

const Greeting = () => {
    const router = useRouter();
    return (
        <motion.section className='grid grid-cols-[10vw_1fr] md:grid-cols-[15vw_1fr] lg:grid-cols-[20vw_40vw] items-center h-max'>
            <div></div>
            <motion.div
                className='flex flex-col gap-3 sm:gap-5 md:gap-8 lg:gap-[3vw]'
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
            >
                <p className='text-2xl sm:text-3xl md:text-5xl lg:text-6xl xl:text-7xl 2xl:text-[86px] leading-tight text-start md:text-left font-opensans'
                >Ваш личный ассистент</p>
                <Button onClick={() => router.push('/login')}>
                    <span className='text-xs sm:text-sm md:text-base lg:text-lg'>Попробовать бесплатно</span>
                    <Image
                        src={'landingImages/Button pointer.svg'}
                        alt='Button pointer'
                        width={85}
                        height={50}
                        className='w-10 h-auto sm:w-12 md:w-16 lg:w-20 xl:w-[85px]'
                    />
                </Button>
            </motion.div>
        </motion.section>
    )
}

export default Greeting;