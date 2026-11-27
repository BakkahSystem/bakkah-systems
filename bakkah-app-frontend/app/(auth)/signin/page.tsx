'use client';

import Image from 'next/image';
import { Loader2, ArrowLeft } from 'lucide-react';
import AuthLayout from '@/components/auth/AuthLayout';
import SignInForm from '@/components/auth/SignInForm';
import OtpForm from '@/components/auth/OtpForm';
import ResetPasswordForm from '@/components/auth/ResetPasswordForm';
import InputField from '@/components/ui/InputField';
import AlertMessage from '@/components/ui/AlertMessage';
import { useSignIn } from '@/hooks/auth/useSignIn';

export default function SignInPage() {
    const auth = useSignIn();

    const getTitleAndSubtitle = () => {
        switch (auth.step) {
            case 'signin':
                return {
                    title: (
                        <span className="flex items-center justify-center gap-3">
                            <Image src="/logo.png" alt="Bakkah Logo" width={32} height={32} className="object-contain" />
                            Welcome Back
                        </span>
                    ),
                    subtitle: 'Enter your credentials to access your account',
                };
            case 'request-email':
                return { title: 'Reset Password', subtitle: 'Enter your email to receive a verification code' };
            case 'otp':
                return { title: 'Verify Code', subtitle: `Enter the 6-digit code sent to ${auth.email}` };
            case 'reset-password':
                return { title: 'Set New Password', subtitle: 'Please enter a strong new password' };
        }
    };

    const { title, subtitle } = getTitleAndSubtitle();

    return (
        <AuthLayout title={title} subtitle={subtitle}>
            <AlertMessage type="error" message={auth.errorMsg} />
            <AlertMessage type="success" message={auth.successMsg} />

            <div className="relative w-full">
                {auth.step === 'signin' && (
                    <SignInForm
                        onSubmit={auth.handleSignInSubmit}
                        onGoogleSubmit={auth.handleGoogleSignIn}
                        onForgotPassword={() => auth.goToStep('request-email')}
                        isLoading={auth.loading}
                    />
                )}

                {auth.step === 'request-email' && (
                    <form onSubmit={auth.handleRequestReset} className="space-y-5 animate-fade-in-up">
                        <InputField
                            name="email"
                            type="email"
                            placeholder="Email Address"
                            value={auth.email}
                            onChange={(e) => auth.setEmail(e.target.value)}
                        />
                        <button
                            type="submit"
                            disabled={auth.loading}
                            className="w-full bg-gradient-to-r from-[#1E5A7A] to-[#2B7A9F] hover:brightness-110 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-[#1E5A7A]/25 transition-all disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
                        >
                            {auth.loading && <Loader2 size={18} className="animate-spin" />}
                            {auth.loading ? 'Sending Code...' : 'Send Verification Code'}
                        </button>
                        <button
                            type="button"
                            onClick={() => auth.goToStep('signin')}
                            className="w-full inline-flex items-center justify-center gap-1.5 text-sm font-bold text-slate-400 hover:text-[#38BDF8] transition-colors cursor-pointer"
                        >
                            <ArrowLeft size={15} /> Back to Sign In
                        </button>
                    </form>
                )}

                {auth.step === 'otp' && (
                    <OtpForm
                        email={auth.email}
                        type="recovery"
                        onSubmit={auth.handleOtpSubmit}
                        isLoading={auth.loading}
                    />
                )}

                {auth.step === 'reset-password' && (
                    <ResetPasswordForm
                        onSubmit={auth.handleResetPasswordSubmit}
                        isLoading={auth.loading}
                    />
                )}
            </div>
        </AuthLayout>
    );
}