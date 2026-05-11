import { ReactNode, memo } from "react";

interface FormButtonProps {
    children: ReactNode;
    disabled?: boolean;
    type?: 'submit' | 'button' | 'reset';
}

const FormButton = memo(({ children, disabled = false, type = 'submit' }: FormButtonProps) => {
    return (
        <button 
            type={type}
            disabled={disabled}
            className={`flex flex-row w-full justify-center bg-[#3371FB] p-3 md:p-[0.8vw] text-white text-xs sm:text-sm md:text-[11px] rounded-[8px] transition-opacity duration-300 ${
                disabled 
                    ? 'cursor-not-allowed opacity-50' 
                    : 'hover:cursor-pointer hover:opacity-90'
            }`}

        >
            {children}
        </button>
    )
});

FormButton.displayName = 'FormButton';

export default FormButton;