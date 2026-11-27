'use client';

import React, { useEffect } from 'react';
import { Loader2, X, AlertTriangle, LogOut, ShieldAlert } from 'lucide-react';

export type ConfirmVariant = 'danger' | 'warning' | 'info';

interface ConfirmModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void | Promise<void>;
    title: string;
    description: React.ReactNode;
    confirmText?: string;
    cancelText?: string;
    variant?: ConfirmVariant;
    icon?: React.ReactNode;
    isLoading?: boolean;
}

export default function ConfirmModal({
    isOpen,
    onClose,
    onConfirm,
    title,
    description,
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    variant = 'danger',
    icon,
    isLoading = false,
}: ConfirmModalProps) {
    useEffect(() => {
        if (!isOpen || isLoading) return;
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [isOpen, isLoading, onClose]);

    if (!isOpen) return null;

    const styles = {
        danger: {
            topBar: 'from-[#F43F5E] via-[#B03052] to-transparent',
            glow: 'bg-[#B03052]/25',
            iconRing: 'bg-[#B03052]/15 border-[#F43F5E]/30 text-[#F43F5E] shadow-[0_0_25px_rgba(244,63,94,0.2)]',
            btn: 'bg-gradient-to-r from-[#B03052] to-[#D6365D] hover:brightness-110 shadow-lg shadow-[#B03052]/30 text-white',
            defaultIcon: <AlertTriangle size={24} strokeWidth={1.75} />,
        },
        warning: {
            topBar: 'from-amber-400 via-amber-500 to-transparent',
            glow: 'bg-amber-500/20',
            iconRing: 'bg-amber-500/15 border-amber-400/30 text-amber-400 shadow-[0_0_25px_rgba(251,191,36,0.18)]',
            btn: 'bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 shadow-lg shadow-amber-500/25 text-slate-950',
            defaultIcon: <ShieldAlert size={24} strokeWidth={1.75} />,
        },
        info: {
            topBar: 'from-[#38BDF8] via-[#1E5A7A] to-transparent',
            glow: 'bg-[#1E5A7A]/30',
            iconRing: 'bg-[#1E5A7A]/25 border-[#38BDF8]/35 text-[#38BDF8] shadow-[0_0_25px_rgba(56,189,248,0.2)]',
            btn: 'bg-gradient-to-r from-[#1E5A7A] to-[#2B7A9F] hover:brightness-110 shadow-lg shadow-[#1E5A7A]/30 text-white',
            defaultIcon: <LogOut size={24} strokeWidth={1.75} />,
        },
    }[variant];

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-[#050811]/80 backdrop-blur-md transition-opacity"
                onClick={() => !isLoading && onClose()}
            />

            {/* Modal Card */}
            <div className="relative z-10 w-full max-w-[400px] bg-gradient-to-b from-[#151F33] to-[#0E1422] border border-white/[0.1] rounded-3xl shadow-[0_25px_70px_-15px_rgba(0,0,0,0.85)] overflow-hidden animate-fade-in-up">
                {/* Top Accent Line */}
                <div className={`h-1 w-full bg-gradient-to-r ${styles.topBar}`} />

                {/* Ambient Glow */}
                <div className={`pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-44 h-44 rounded-full blur-[65px] ${styles.glow}`} />

                {/* Close Button */}
                <button
                    type="button"
                    onClick={onClose}
                    disabled={isLoading}
                    aria-label="Close"
                    className="absolute top-4 right-4 z-20 p-1.5 rounded-xl text-slate-400 hover:text-slate-100 hover:bg-white/[0.08] transition-colors disabled:opacity-40 cursor-pointer"
                >
                    <X size={17} strokeWidth={2} />
                </button>

                <div className="p-7 pt-8 text-center relative z-10">
                    {/* Icon */}
                    <div className={`w-14 h-14 mx-auto mb-5 rounded-2xl border flex items-center justify-center ${styles.iconRing}`}>
                        {icon || styles.defaultIcon}
                    </div>

                    {/* Text */}
                    <h3 className="text-xl font-black text-slate-100 tracking-tight mb-2">
                        {title}
                    </h3>
                    <div className="text-sm text-slate-400 font-medium leading-relaxed mb-7 px-1">
                        {description}
                    </div>

                    {/* Actions */}
                    <div className="grid grid-cols-2 gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isLoading}
                            className="py-3 px-4 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-slate-300 text-sm font-bold transition-all disabled:opacity-50 cursor-pointer"
                        >
                            {cancelText}
                        </button>
                        <button
                            type="button"
                            onClick={onConfirm}
                            disabled={isLoading}
                            className={`py-3 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-60 cursor-pointer ${styles.btn}`}
                        >
                            {isLoading && <Loader2 size={16} className="animate-spin" />}
                            {confirmText}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}