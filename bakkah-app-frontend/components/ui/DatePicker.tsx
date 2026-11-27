'use client';

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface DatePickerProps {
    value: string; // بصيغة "YYYY-MM-DD" أو ""
    onChange: (value: string) => void;
    placeholder?: string;
    className?: string;
    disabled?: boolean;
    minDate?: string;
    maxDate?: string;
}

const MONTH_NAMES = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function toYMD(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function parseYMD(ymd: string): Date | null {
    if (!ymd) return null;
    const parts = ymd.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    const [y, m, d] = parts;
    return new Date(y, m - 1, d);
}

function formatDisplayDate(ymd: string): string {
    const parsed = parseYMD(ymd);
    if (!parsed) return '';
    return parsed.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
}

export default function DatePicker({
    value,
    onChange,
    placeholder = 'Select date',
    className = '',
    disabled = false,
    minDate,
    maxDate,
}: DatePickerProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

    const triggerRef = useRef<HTMLDivElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);

    const selectedDate = useMemo(() => parseYMD(value), [value]);
    const todayStr = useMemo(() => toYMD(new Date()), []);

    const [viewDate, setViewDate] = useState<Date>(() => selectedDate || new Date());

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (selectedDate) {
            setViewDate(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
        }
    }, [value]);

    const updatePosition = useCallback(() => {
        if (!triggerRef.current) return;
        const rect = triggerRef.current.getBoundingClientRect();
        const popoverWidth = 224; // w-56
        const popoverHeight = 276;
        const margin = 8;

        let left = rect.left;
        if (left + popoverWidth > window.innerWidth - margin) {
            left = Math.max(margin, rect.right - popoverWidth);
        }
        if (left < margin) {
            left = margin;
        }

        let top = rect.bottom + 6;
        if (top + popoverHeight > window.innerHeight - margin) {
            const aboveTop = rect.top - popoverHeight - 6;
            if (aboveTop >= margin) {
                top = aboveTop;
            }
        }

        setCoords({ top, left });
    }, []);

    useEffect(() => {
        if (!isOpen) return;
        updatePosition();

        const handleClickOutside = (e: MouseEvent) => {
            const target = e.target as Node;
            const clickedTrigger = triggerRef.current?.contains(target);
            const clickedPopover = popoverRef.current?.contains(target);
            if (!clickedTrigger && !clickedPopover) {
                setIsOpen(false);
            }
        };

        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setIsOpen(false);
        };

        const handleScrollOrResize = () => {
            updatePosition();
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleEscape);
        window.addEventListener('scroll', handleScrollOrResize, true);
        window.addEventListener('resize', handleScrollOrResize);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleEscape);
            window.removeEventListener('scroll', handleScrollOrResize, true);
            window.removeEventListener('resize', handleScrollOrResize);
        };
    }, [isOpen, updatePosition]);

    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();

    const calendarDays = useMemo(() => {
        const firstDayOfMonth = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const daysInPrevMonth = new Date(year, month, 0).getDate();

        const cells: { day: number; ymd: string; inCurrentMonth: boolean }[] = [];

        for (let i = firstDayOfMonth - 1; i >= 0; i--) {
            const d = daysInPrevMonth - i;
            const prevMonthDate = new Date(year, month - 1, d);
            cells.push({
                day: d,
                ymd: toYMD(prevMonthDate),
                inCurrentMonth: false,
            });
        }

        for (let d = 1; d <= daysInMonth; d++) {
            const currDate = new Date(year, month, d);
            cells.push({
                day: d,
                ymd: toYMD(currDate),
                inCurrentMonth: true,
            });
        }

        const remaining = 42 - cells.length;
        for (let d = 1; d <= remaining; d++) {
            const nextMonthDate = new Date(year, month + 1, d);
            cells.push({
                day: d,
                ymd: toYMD(nextMonthDate),
                inCurrentMonth: false,
            });
        }

        return cells;
    }, [year, month]);

    const isDateDisabled = (ymd: string) => {
        if (minDate && ymd < minDate) return true;
        if (maxDate && ymd > maxDate) return true;
        return false;
    };

    const handleSelectDay = (ymd: string) => {
        if (isDateDisabled(ymd)) return;
        onChange(ymd);
        setIsOpen(false);
    };

    const handlePrevMonth = () => {
        setViewDate(new Date(year, month - 1, 1));
    };

    const handleNextMonth = () => {
        setViewDate(new Date(year, month + 1, 1));
    };

    const handleClear = (e: React.MouseEvent) => {
        e.stopPropagation();
        onChange('');
        setIsOpen(false);
    };

    const handleSelectToday = () => {
        if (!isDateDisabled(todayStr)) {
            onChange(todayStr);
            setIsOpen(false);
        }
    };

    const popoverContent =
        isOpen && !disabled ? (
            <div
                ref={popoverRef}
                style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
                className="fixed w-56 bg-[#131C2E] border border-white/[0.12] rounded-2xl shadow-2xl shadow-black/85 p-2.5 z-[9999] animate-fade-in-up"
            >
                {/* Month & Year Header */}
                <div className="flex items-center justify-between mb-2">
                    <div className="text-[11px] font-extrabold text-slate-100">
                        {MONTH_NAMES[month]} <span className="text-[#38BDF8]">{year}</span>
                    </div>
                    <div className="flex items-center gap-1">
                        <button
                            type="button"
                            onClick={handlePrevMonth}
                            title="Previous month"
                            className="p-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-slate-300 hover:text-white border border-white/[0.06] transition-colors cursor-pointer"
                        >
                            <ChevronLeft size={12} strokeWidth={2.25} />
                        </button>
                        <button
                            type="button"
                            onClick={handleNextMonth}
                            title="Next month"
                            className="p-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-slate-300 hover:text-white border border-white/[0.06] transition-colors cursor-pointer"
                        >
                            <ChevronRight size={12} strokeWidth={2.25} />
                        </button>
                    </div>
                </div>

                {/* Weekdays */}
                <div className="grid grid-cols-7 gap-0.5 mb-1 text-center">
                    {WEEKDAYS.map(day => (
                        <div
                            key={day}
                            className="text-[9px] font-extrabold uppercase tracking-wider text-slate-500 py-0.5"
                        >
                            {day}
                        </div>
                    ))}
                </div>

                {/* Days Grid */}
                <div className="grid grid-cols-7 gap-0.5 text-center">
                    {calendarDays.map(({ day, ymd, inCurrentMonth }) => {
                        const isSelected = value === ymd;
                        const isToday = todayStr === ymd;
                        const disabledDay = isDateDisabled(ymd);

                        return (
                            <button
                                key={ymd}
                                type="button"
                                disabled={disabledDay}
                                onClick={() => handleSelectDay(ymd)}
                                className={`h-6 w-full rounded-lg text-[10.5px] font-bold transition-all flex items-center justify-center ${disabledDay
                                        ? 'text-slate-700 cursor-not-allowed'
                                        : isSelected
                                            ? 'bg-[#1E5A7A] text-white shadow-[0_0_10px_rgba(56,189,248,0.3)] border border-[#38BDF8]/40 cursor-pointer'
                                            : isToday
                                                ? 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/35 hover:bg-[#38BDF8]/25 cursor-pointer'
                                                : inCurrentMonth
                                                    ? 'text-slate-200 hover:bg-white/[0.07] hover:text-white cursor-pointer'
                                                    : 'text-slate-600 hover:bg-white/[0.04] hover:text-slate-400 cursor-pointer'
                                    }`}
                            >
                                {day}
                            </button>
                        );
                    })}
                </div>

                {/* Footer Actions */}
                <div className="flex items-center justify-between pt-2 mt-2 border-t border-white/[0.08]">
                    <button
                        type="button"
                        onClick={handleClear}
                        className="text-[10.5px] font-bold text-slate-400 hover:text-[#F43F5E] px-1.5 py-0.5 rounded-md hover:bg-[#B03052]/10 transition-colors cursor-pointer"
                    >
                        Clear
                    </button>
                    <button
                        type="button"
                        onClick={handleSelectToday}
                        className="text-[10.5px] font-extrabold text-[#38BDF8] hover:text-white px-2 py-0.5 rounded-md bg-[#1E5A7A]/25 hover:bg-[#1E5A7A] border border-[#38BDF8]/25 transition-all cursor-pointer"
                    >
                        Today
                    </button>
                </div>
            </div>
        ) : null;

    return (
        <div ref={triggerRef} className={`relative ${className}`}>
            {/* Trigger Button */}
            <div
                role="button"
                tabIndex={disabled ? -1 : 0}
                onClick={() => {
                    if (disabled) return;
                    if (!isOpen) updatePosition();
                    setIsOpen(prev => !prev);
                }}
                onKeyDown={(e) => {
                    if (disabled) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (!isOpen) updatePosition();
                        setIsOpen(prev => !prev);
                    }
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0B0F1A] border text-xs font-semibold transition-all select-none ${disabled
                        ? 'opacity-50 cursor-not-allowed border-white/[0.06]'
                        : isOpen
                            ? 'border-[#38BDF8] ring-2 ring-[#38BDF8]/15 text-slate-100 cursor-pointer'
                            : 'border-white/[0.1] hover:border-[#38BDF8]/40 text-slate-100 cursor-pointer'
                    }`}
            >
                <div className="flex items-center gap-2 min-w-0">
                    <CalendarIcon
                        size={14}
                        className={value ? 'text-[#38BDF8] shrink-0' : 'text-slate-500 shrink-0'}
                        strokeWidth={2}
                    />
                    <span className={`truncate ${value ? 'text-slate-100' : 'text-slate-500 font-medium'}`}>
                        {value ? formatDisplayDate(value) : placeholder}
                    </span>
                </div>

                {value && !disabled && (
                    <button
                        type="button"
                        onClick={handleClear}
                        title="Clear date"
                        className="p-0.5 rounded-md text-slate-500 hover:text-[#F43F5E] hover:bg-[#B03052]/15 transition-colors cursor-pointer shrink-0"
                    >
                        <X size={12} strokeWidth={2.5} />
                    </button>
                )}
            </div>

            {mounted && popoverContent && createPortal(popoverContent, document.body)}
        </div>
    );
}