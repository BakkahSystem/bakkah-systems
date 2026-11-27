'use client';

import { useState, useEffect } from 'react';
import { Loader2, RotateCw } from 'lucide-react';
import { AuthService } from '@/services/auth.service';

interface Props {
    email: string;
    type?: 'signup' | 'recovery';
    onSubmit: (otp: string) => Promise<void>;
    isLoading: boolean;
}

export default function OtpForm({ email, type = 'signup', onSubmit, isLoading }: Props) {
    const [otp, setOtp] = useState('');
    const [timer, setTimer] = useState(60);
    const [canResend, setCanResend] = useState(false);
    const [isResending, setIsResending] = useState(false);
    const [message, setMessage] = useState('');

    useEffect(() => {
        if (timer <= 0) {
            setCanResend(true);
            return;
        }
        const interval = setInterval(() => setTimer((p) => p - 1), 1000);
        return () => clearInterval(interval);
    }, [timer]);

    const handleResend = async () => {
        if (!canResend) return;
        setIsResending(true);
        setMessage('');
        try {
            if (type === 'recovery') {
                await AuthService.resendRecoveryOtp(email);
            } else {
                await AuthService.resendOtp(email);
            }
            setTimer(60);
            setCanResend(false);
            setMessage('A new code has been sent to your email.');
        } catch (error: any) {
            setMessage(error.message || 'Failed to resend code.');
        } finally {
            setIsResending(false);
        }
    };

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                onSubmit(otp);
            }}
            className="space-y-6 animate-fade-in-up"
        >
            <div className="text-center">
                <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="••••••"
                    value={otp}
                    required
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    className="w-full px-4 py-5 text-center text-3xl sm:text-4xl tracking-[0.5em] font-black tabular-nums text-[#38BDF8] bg-[#0B0F1A] border border-white/[0.1] rounded-2xl focus:outline-none focus:border-[#38BDF8] focus:ring-4 focus:ring-[#38BDF8]/15 transition-all placeholder-slate-700"
                />
            </div>

            <button
                type="submit"
                disabled={isLoading || otp.length < 6}
                className="w-full bg-gradient-to-r from-[#B03052] to-[#C9385E] hover:brightness-110 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-[#B03052]/25 transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
            >
                {isLoading && <Loader2 size={18} className="animate-spin" />}
                {isLoading ? 'Verifying...' : 'Verify Code'}
            </button>

            <div className="text-center p-4 bg-[#0B0F1A]/70 rounded-2xl border border-white/[0.07]">
                {timer > 0 ? (
                    <p className="text-slate-400 text-xs font-medium">
                        Resend code in{' '}
                        <span className="text-[#F43F5E] font-bold tabular-nums">
                            {Math.floor(timer / 60)}:{timer % 60 < 10 ? `0${timer % 60}` : timer % 60}
                        </span>
                    </p>
                ) : (
                    <button
                        type="button"
                        onClick={handleResend}
                        disabled={isResending}
                        className="inline-flex items-center gap-2 text-[#38BDF8] hover:text-white hover:bg-[#1E5A7A] px-5 py-2 rounded-xl text-xs font-bold transition-all border border-[#38BDF8]/40 disabled:opacity-50 cursor-pointer"
                    >
                        <RotateCw size={14} className={isResending ? 'animate-spin' : ''} />
                        {isResending ? 'Sending...' : 'Resend Code Now'}
                    </button>
                )}
                {message && (
                    <p className={`text-xs font-semibold mt-3 ${message.includes('sent') ? 'text-emerald-400' : 'text-[#F43F5E]'}`}>
                        {message}
                    </p>
                )}
            </div>
        </form>
    );
}