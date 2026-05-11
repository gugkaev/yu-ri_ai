import { ReactNode } from "react";
import { motion } from "framer-motion";

const Button = ({ children, onClick }: { children: ReactNode, onClick?: () => void }) => {
    return (
        <motion.button
            onClick={onClick}
            className='flex flex-row gap-8 items-center w-fit text-[13px] hover:cursor-pointer relative transition-all duration-300 ease-in-out hover:scale-105 will-change-transform'
            whileTap={{ scale: 0.95 }}
            whileHover={{ scale: 1.07 }}
        >
            {children}
        </motion.button>
    );
};

export default Button;