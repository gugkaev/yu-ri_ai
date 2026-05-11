'use client'
import VerifyCard from "@/components/auth/verifyCard/VerifyCard";
import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthContext";

const RESEND_COOLDOWN = 60;

const VerifyEmailPage = () => {
    const [code, setCode] = useState('');
    const [status, setStatus] = useState<'input' | 'success' | 'error'>('input');
    const [countdown, setCountdown] = useState(RESEND_COOLDOWN);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const { verifyCode, resendCode, isLoading, error, userEmail } = useAuth();

    useEffect(() => {
        timerRef.current = setInterval(() => {
            setCountdown(prev => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => { if (timerRef.current) clearInterval(timerRef.current); };
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!code.trim()) return;
        try {
            await verifyCode(code);
            setStatus('success');
        } catch {
            setStatus('error');
        }
    };

    const handleResend = async () => {
        if (countdown > 0) return;
        try {
            await resendCode();
            setCountdown(RESEND_COOLDOWN);
        } catch {
        }
    };

    return (
        <>
            <VerifyCard
                status={status}
                code={code}
                setCode={setCode}
                onSubmit={handleSubmit}
                onResend={handleResend}
                resendCountdown={countdown}
                isLoading={isLoading}
                error={error}
                userEmail={userEmail}
            />
        </>
    );
};

export default VerifyEmailPage;