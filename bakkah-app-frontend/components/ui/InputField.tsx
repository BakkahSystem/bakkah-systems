'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, AlertCircle } from 'lucide-react';

interface InputFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
    error?: string;
}

export default function InputField({ error, className, type, ...props }: InputFieldProps) {
    const [showPassword, setShowPassword] = useState(false);
    const isPassword = type === 'password';
    const resolvedType = isPassword && showPassword ? 'text' : type;

    return (
        <div className="w-full relative">
            <div className="relative">
                <input
                    {...props}
                    type={resolvedType}
                    className={`w-full px-4 py-3.5 ${isPassword ? 'pr-11' : ''} bg-[#0B0F1A] border ${error
                            ? 'border-[#F43F5E]/50 focus:border-[#F43F5E] focus:ring-[#F43F5E]/15'
                            : 'border-white/[0.1] hover:border-white/[0.18] focus:border-[#38BDF8] focus:ring-[#38BDF8]/15'
                        } rounded-xl text-sm text-slate-100 placeholder-slate-500 font-medium focus:outline-none focus:ring-4 transition-all duration-200
                    [&:-webkit-autofill]:shadow-[inset_0_0_0px_1000px_#0B0F1A]
                    [&:-webkit-autofill]:[-webkit-text-fill-color:#f1f5f9]
                    [&:-webkit-autofill:hover]:shadow-[inset_0_0_0px_1000px_#0B0F1A]
                    [&:-webkit-autofill:focus]:shadow-[inset_0_0_0px_1000px_#0B0F1A]
                    [color-scheme:dark] ${className || ''}`}
                />

                {isPassword && (
                    <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
                    >
                        {showPassword ? <EyeOff size={17} strokeWidth={1.75} /> : <Eye size={17} strokeWidth={1.75} />}
                    </button>
                )}
            </div>

            {error && (
                <p className="flex items-center gap-1.5 text-[#F43F5E] text-xs font-semibold mt-1.5 ml-1 animate-fade-in-up">
                    <AlertCircle size={13} className="shrink-0" />
                    {error}
                </p>
            )}
        </div>
    );
}