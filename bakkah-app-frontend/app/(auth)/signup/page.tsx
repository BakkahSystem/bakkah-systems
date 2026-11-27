'use client';

import Image from 'next/image';
import AuthLayout from '@/components/auth/AuthLayout';
import SignUpForm from '@/components/auth/SignUpForm';
import OtpForm from '@/components/auth/OtpForm';
import AlertMessage from '@/components/ui/AlertMessage';
import { useSignUp } from '@/hooks/auth/useSignUp';

export default function SignUpPage() {
    const auth = useSignUp();

    return (
        <AuthLayout
            title={
                auth.step === 'signup' ? (
                    <span className="flex items-center justify-center gap-3">
                        <Image src="/logo.png" alt="Bakkah Logo" width={32} height={32} className="object-contain" />
                        Create an Account
                    </span>
                ) : (
                    'Verify Your Email'
                )
            }
            subtitle={
                auth.step === 'signup'
                    ? 'Enter your details below to get started'
                    : `Enter the 6-digit code sent to ${auth.savedData?.email}`
            }
        >
            <AlertMessage type="error" message={auth.errorMsg} />
            <AlertMessage type="success" message={auth.successMsg} />

            <div className="relative w-full">
                {auth.step === 'signup' && (
                    <SignUpForm onSubmit={auth.handleSignUpSubmit} isLoading={auth.loading} />
                )}
                {auth.step === 'otp' && (
                    <OtpForm
                        email={auth.savedData?.email || ''}
                        onSubmit={auth.handleOtpSubmit}
                        isLoading={auth.loading}
                    />
                )}
            </div>
        </AuthLayout>
    );
}