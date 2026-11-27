'use client';

import { CheckCircle2, XCircle } from 'lucide-react';
import { ToastState } from '@/hooks/shared/useToast';

export default function Toast({ toast }: { toast: ToastState }) {
    if (!toast.show) return null;

    return (
        <div
            className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-2xl border text-white text-sm font-bold animate-fade-in-up ${
                toast.type === 'success'
                    ? 'bg-emerald-600/95 border-emerald-400/30'
                    : 'bg-[#B03052]/95 border-[#F43F5E]/40'
            }`}
        >
            {toast.type === 'success' ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
            <span>{toast.message}</span>
        </div>
    );
}