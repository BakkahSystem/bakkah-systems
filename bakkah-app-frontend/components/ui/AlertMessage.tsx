'use client';

import { AlertCircle, CheckCircle2 } from 'lucide-react';

export default function AlertMessage({ type, message }: { type: 'error' | 'success'; message: string }) {
    if (!message) return null;
    const isError = type === 'error';

    return (
        <div
            className={`mb-6 p-3.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2.5 border animate-fade-in-up ${
                isError
                    ? 'bg-[#B03052]/15 text-[#F43F5E] border-[#B03052]/30 shadow-lg shadow-[#B03052]/10'
                    : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25 shadow-lg shadow-emerald-500/10'
            }`}
        >
            {isError ? <AlertCircle size={17} className="shrink-0" /> : <CheckCircle2 size={17} className="shrink-0" />}
            <span>{message}</span>
        </div>
    );
}