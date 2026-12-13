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
    placeholder?: string;
    disabled?: boolean;
    onChange: (value: string) => void;
}

export default function AiHealthDarkSelect({
    value,
    options,
    placeholder = 'Select...',
    disabled = false,
    onChange,
}: AiHealthDarkSelectProps) {
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    const selectedOption = options.find((opt) => opt.value === value);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target as Node)
            ) {
                setOpen(false);
            }
        }

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div ref={containerRef} className="relative min-w-[180px]">
            <button
                type="button"
                disabled={disabled || options.length === 0}
                onClick={() => setOpen((prev) => !prev)}
                className="w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#0B0F1A] hover:bg-[#131B2E] disabled:opacity-50 border border-white/[0.12] text-xs font-bold text-slate-200 transition cursor-pointer"
            >
                <span className="truncate">
                    {selectedOption ? selectedOption.label : placeholder}
                </span>
                <ChevronDown
                    size={14}
                    className={`text-slate-400 shrink-0 transition-transform ${
                        open ? 'rotate-180' : ''
                    }`}
                />
            </button>

            {open && options.length > 0 && (
                <div className="absolute z-30 mt-1.5 w-full max-h-60 overflow-y-auto rounded-xl bg-[#0E1525] border border-white/[0.14] shadow-2xl py-1">
                    {options.map((option) => {
                        const isSelected = option.value === value;
                        return (
                            <button
                                key={option.value}
                                type="button"
                                onClick={() => {
                                    onChange(option.value);
                                    setOpen(false);
                                }}
                                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2 text-left text-xs transition cursor-pointer ${
                                    isSelected
                                        ? 'bg-[#38BDF8]/15 text-[#38BDF8] font-bold'
                                        : 'text-slate-200 hover:bg-white/[0.06]'
                                }`}
                            >
                                <div className="min-w-0">
                                    <div className="truncate">{option.label}</div>
                                    {option.sublabel && (
                                        <div className="text-[11px] text-slate-400 truncate">
                                            {option.sublabel}
                                        </div>
                                    )}
                                </div>
                                {isSelected && <Check size={14} className="shrink-0" />}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}