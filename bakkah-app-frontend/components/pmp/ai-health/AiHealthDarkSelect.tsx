'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export interface DarkSelectOption {
    value: string;
    label: string;
    sublabel?: string;
}

interface AiHealthDarkSelectProps {
    value: string;
    options: DarkSelectOption[];
    placeholder: string;
    onChange: (val: string) => void;
    disabled?: boolean;
}

export default function AiHealthDarkSelect({
    value,
    options,
    placeholder,
    onChange,
    disabled = false,
}: AiHealthDarkSelectProps) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleOutside = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, []);

    const selected = options.find((opt) => opt.value === value);

    return (
        <div className="relative" ref={ref}>
            <button
                type="button"
                disabled={disabled || options.length === 0}
                onClick={() => setOpen((prev) => !prev)}
                className="flex items-center justify-between gap-2.5 min-w-[165px] max-w-[230px] bg-[#0B0F1A] hover:bg-[#151F33] border border-white/[0.12] hover:border-[#38BDF8]/50 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-100 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
                <span className="truncate">{selected ? selected.label : placeholder}</span>
                <ChevronDown
                    size={14}
                    className={`text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180 text-[#38BDF8]' : ''}`}
                />
            </button>

            {open && options.length > 0 && (
                <div className="absolute right-0 top-full mt-2 w-60 bg-[#151F33] border border-white/[0.12] rounded-2xl shadow-2xl shadow-black/75 z-50 py-1.5 max-h-60 overflow-y-auto animate-fade-in-up">
                    {options.map((opt) => {
                        const isSelected = opt.value === value;
                        return (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                    onChange(opt.value);
                                    setOpen(false);
                                }}
                                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs transition cursor-pointer ${
                                    isSelected
                                        ? 'bg-[#38BDF8]/15 text-[#38BDF8] font-extrabold'
                                        : 'text-slate-200 hover:bg-white/[0.06] font-semibold'
                                }`}
                            >
                                <div className="min-w-0">
                                    <p className="truncate">{opt.label}</p>
                                    {opt.sublabel && (
                                        <p className="text-[10px] text-slate-400 truncate mt-0.5">{opt.sublabel}</p>
                                    )}
                                </div>
                                {isSelected && <Check size={14} className="text-[#38BDF8] shrink-0" />}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}