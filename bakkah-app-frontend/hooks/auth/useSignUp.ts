'use client';

import { useState, useRef, useEffect } from 'react';
import { AuthService } from '@/services/auth.service';
import { SignUpFormData } from '@/types/auth.types';

export function useSignUp() {
    const [step, setStep] = useState<'signup' | 'otp'>('signup');
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const [savedData, setSavedData] = useState<SignUpFormData | null>(null);
    const timerRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, []);

    const handleSignUpSubmit = async (data: SignUpFormData) => {
        setLoading(true);
        setErrorMsg('');
        setSuccessMsg('');
        try {
            await AuthService.signUp(data);
            setSavedData(data);
            setSuccessMsg('Verification code has been sent to your email.');
            setStep('otp');
        } catch (error: any) {
            setErrorMsg(error.message || 'Failed to create account.');
        } finally {
            setLoading(false);
        }
    };

    const handleOtpSubmit = async (otp: string) => {
        if (!savedData) return;
        setLoading(true);
        setErrorMsg('');
        setSuccessMsg('');
        try {
            await AuthService.verifyOtpAndSaveProfile({
                email: savedData.email,
                token: otp,
                role: savedData.role,
                username: savedData.username,
                phone: savedData.phone,
            });
            setSuccessMsg('Account verified successfully! Redirecting...');

            const urlParams = new URLSearchParams(window.location.search);
            const redirectUrl = urlParams.get('redirect') || '/';

            timerRef.current = setTimeout(() => {
                window.location.href = savedData.role === 'admin' ? '/admin' : redirectUrl;
            }, 1200);
        } catch (error: any) {
            setErrorMsg(error.message || 'Invalid verification code.');
        } finally {
            setLoading(false);
        }
    };

    return {
        step,
        loading,
        errorMsg,
        successMsg,
        savedData,
        handleSignUpSubmit,
        handleOtpSubmit,
    };
}