'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface DropdownOption {
    value: string;
    label: string;
    hint?: string;
}

export function DarkSelect({
    value,
    onChange,
    options,
    placeholder = 'Select...',
}: {
    value: string;
    onChange: (val: string) => void;
    options: DropdownOption[];
    placeholder?: string;
}) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const selected = options.find((o) => o.value === value);

    return (
        <div ref={ref} className="relative">
            <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                className={`w-full flex items-center justify-between gap-2 bg-[#0B0F1A] border rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all text-left cursor-pointer ${
                    open
                        ? 'border-[#38BDF8] ring-2 ring-[#38BDF8]/15 text-slate-100'
                        : 'border-white/[0.08] hover:border-white/[0.16] text-slate-100'
                }`}
            >
                <span className={selected ? 'text-slate-100 truncate' : 'text-slate-500 truncate'}>
                    {selected ? selected.label : placeholder}
                </span>
                <ChevronDown
                    size={16}
                    className={`text-slate-400 shrink-0 transition-transform duration-200 ${
                        open ? 'rotate-180 text-[#38BDF8]' : ''
                    }`}
                />
            </button>

            {open && (
                <div className="absolute left-0 right-0 mt-1.5 bg-[#131C2E] border border-white/[0.12] rounded-2xl shadow-2xl shadow-black/70 py-1.5 z-40 max-h-60 overflow-y-auto animate-fade-in-up">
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
                                className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm transition-colors text-left cursor-pointer ${
                                    isSelected
                                        ? 'bg-[#1E5A7A]/30 text-[#38BDF8] font-bold'
                                        : 'text-slate-200 hover:bg-white/[0.05] font-medium'
                                }`}
                            >
                                <span className="truncate">{opt.label}</span>
                                {isSelected && <Check size={15} className="text-[#38BDF8] shrink-0" />}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}