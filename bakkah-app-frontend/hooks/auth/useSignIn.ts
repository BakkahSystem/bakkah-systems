'use client';

import { useState, useRef, useEffect } from 'react';
import { AuthService } from '@/services/auth.service';
import { SignInFormData } from '@/types/auth.types';

export type SignInFlowStep = 'signin' | 'request-email' | 'otp' | 'reset-password';

export function useSignIn() {
    const [step, setStep] = useState<SignInFlowStep>('signin');
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const timerRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, []);

    const resetState = () => {
        setErrorMsg('');
        setSuccessMsg('');
    };

    const goToStep = (nextStep: SignInFlowStep) => {
        resetState();
        setStep(nextStep);
    };

    const handleSignInSubmit = async (data: SignInFormData) => {
        setLoading(true);
        resetState();
        try {
            await AuthService.signIn(data);
            setSuccessMsg('Login successful! Redirecting...');

            const urlParams = new URLSearchParams(window.location.search);
            const redirectUrl = urlParams.get('redirect') || '/';

            timerRef.current = setTimeout(() => {
                window.location.href = redirectUrl;
            }, 800);
        } catch (error: any) {
            setErrorMsg(error.message || 'Failed to sign in.');
        } finally {
            setLoading(false);
        }
    };

    const handleGoogleSignIn = async () => {
        setLoading(true);
        resetState();
        try {
            await AuthService.signInWithGoogle();
        } catch (error: any) {
            setErrorMsg(error.message || 'Failed to sign in with Google.');
            setLoading(false);
        }
    };

    const handleRequestReset = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email.trim()) {
            setErrorMsg('Please enter your email address');
            return;
        }
        setLoading(true);
        resetState();
        try {
            await AuthService.resetPasswordForEmail(email);
            setSuccessMsg('Reset code sent to your email.');
            setStep('otp');
        } catch (error: any) {
            setErrorMsg(error.message || 'Failed to send reset code.');
        } finally {
            setLoading(false);
        }
    };

    const handleOtpSubmit = async (otp: string) => {
        setLoading(true);
        resetState();
        try {
            await AuthService.verifyRecoveryOtp(email, otp);
            setSuccessMsg('Code verified! Enter your new password.');
            setStep('reset-password');
        } catch (error: any) {
            setErrorMsg(error.message || 'Invalid verification code.');
        } finally {
            setLoading(false);
        }
    };

    const handleResetPasswordSubmit = async (newPassword: string) => {
        setLoading(true);
        resetState();
        try {
            await AuthService.updateUserPassword(newPassword);
            setSuccessMsg('Password updated successfully! Please sign in with your new password.');
            timerRef.current = setTimeout(() => {
                setStep('signin');
                setSuccessMsg('Please sign in with your new password.');
            }, 1500);
        } catch (error: any) {
            setErrorMsg(error.message || 'Failed to update password.');
        } finally {
            setLoading(false);
        }
    };

    return {
        step,
        email,
        setEmail,
        loading,
        errorMsg,
        successMsg,
        goToStep,
        handleSignInSubmit,
        handleGoogleSignIn,
        handleRequestReset,
        handleOtpSubmit,
        handleResetPasswordSubmit,
    };
}
