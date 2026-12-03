'use client';

import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, CornerDownRight } from 'lucide-react';
import { CalendarSkeleton } from '@/components/pmp/shared/PmpSkeleton';

export default function CalendarView({ tasks = [], allTasks, isLoading, onTaskClick }: any) {
    const [currentDate, setCurrentDate] = useState(new Date());

    const calendarItems = useMemo(() => {
        if (Array.isArray(allTasks) && allTasks.length > 0) {
            return allTasks;
        }
        return tasks || [];
    }, [allTasks, tasks]);

    if (isLoading) {
        return <CalendarSkeleton />;
    }

    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth();

    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();

    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    const prevMonth = () => setCurrentDate(new Date(currentYear, currentMonth - 1, 1));
    const nextMonth = () => setCurrentDate(new Date(currentYear, currentMonth + 1, 1));
    const goToToday = () => setCurrentDate(new Date());

    const getItemsForDay = (day: number) => {
        return calendarItems.filter((item: any) => {
            if (!item.due_date) return false;
            const dueDate = new Date(item.due_date);
            return dueDate.getDate() === day && dueDate.getMonth() === currentMonth && dueDate.getFullYear() === currentYear;
        });
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'Done': return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
            case 'In Progress': return 'bg-[#1E5A7A]/35 text-[#38BDF8] border-[#38BDF8]/30';
            case 'To Do': return 'bg-white/[0.06] text-slate-300 border-white/[0.1]';
            default: return 'bg-[#B03052]/25 text-rose-300 border-[#B03052]/40';
        }
    };

    return (
        <div className="bg-[#111827] rounded-3xl border border-white/[0.08] shadow-2xl overflow-hidden animate-fade-in-up">
            <div className="p-6 border-b border-white/[0.08] flex items-center justify-between bg-[#131C2E]">
                <div className="flex items-center gap-4">
                    <div className="p-2.5 bg-[#1E5A7A]/25 rounded-xl border border-[#38BDF8]/20 text-[#38BDF8]">
                        <CalendarIcon size={22} strokeWidth={2} />
                    </div>
                    <h2 className="text-2xl font-black text-slate-100">
                        {monthNames[currentMonth]} <span className="text-slate-500 font-bold">{currentYear}</span>
                    </h2>
                </div>
                <div className="flex items-center gap-3">
                    <button type="button" onClick={goToToday} className="px-4 py-2 text-xs font-bold text-[#38BDF8] bg-[#1E5A7A]/25 border border-[#38BDF8]/25 hover:bg-[#1E5A7A]/40 rounded-xl transition-colors cursor-pointer">
                        Today
                    </button>
                    <div className="flex items-center gap-1 bg-[#0B0F1A] border border-white/[0.08] rounded-xl p-1">
                        <button type="button" onClick={prevMonth} className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-white/[0.06] rounded-lg transition-all cursor-pointer">
                            <ChevronLeft size={18} />
                        </button>
                        <button type="button" onClick={nextMonth} className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-white/[0.06] rounded-lg transition-all cursor-pointer">
                            <ChevronRight size={18} />
                        </button>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-7 border-b border-white/[0.08] bg-[#0E1422]">
                {dayNames.map(day => (
                    <div key={day} className="py-3 text-center text-[11px] font-extrabold text-slate-400 uppercase tracking-widest border-r border-white/[0.05] last:border-r-0">
                        {day}
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-7 auto-rows-[minmax(120px,auto)] bg-white/[0.06] gap-[1px]">
                {Array.from({ length: firstDayOfMonth }).map((_, i) => (
                    <div key={`empty-${i}`} className="bg-[#0B0F1A]/80 p-2 opacity-50" />
                ))}

                {Array.from({ length: daysInMonth }).map((_, i) => {
                    const day = i + 1;
                    const isToday = day === new Date().getDate() && currentMonth === new Date().getMonth() && currentYear === new Date().getFullYear();
                    const dayItems = getItemsForDay(day);

                    return (
                        <div key={day} className={`bg-[#111827] p-2.5 flex flex-col hover:bg-[#151E32] transition-colors ${isToday ? 'ring-1 ring-inset ring-cyan-400/50 bg-cyan-500/[0.05]' : ''}`}>
                            <div className="flex justify-between items-start mb-2">
                                <span className={`text-xs font-bold w-7 h-7 flex items-center justify-center rounded-full ${isToday ? 'bg-cyan-500 text-[#0B0F1A] font-black shadow-[0_0_12px_rgba(34,211,238,0.6)]' : 'text-slate-400'}`}>
                                    {day}
                                </span>
                                {dayItems.length > 0 && (
                                    <span className="text-[10px] font-bold text-slate-500">{dayItems.length} items</span>
                                )}
                            </div>

                            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                                {dayItems.map((item: any) => {
                                    const isSubtask = Boolean(item.parent_task_id);
                                    return (
                                        <div
                                            key={item.id}
                                            onClick={() => onTaskClick && onTaskClick(item)}
                                            className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold truncate cursor-pointer hover:brightness-110 transition-all flex items-center gap-1 ${getStatusColor(item.status)} ${isSubtask ? 'opacity-90 border-dashed' : ''}`}
                                            title={isSubtask ? `Subtask: ${item.title}` : item.title}
                                        >
                                            {isSubtask && <CornerDownRight size={11} className="shrink-0 opacity-75" />}
                                            <span className="truncate">{item.title}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}

                {Array.from({ length: (7 - ((firstDayOfMonth + daysInMonth) % 7)) % 7 }).map((_, i) => (
                    <div key={`empty-end-${i}`} className="bg-[#0B0F1A]/80 p-2 opacity-50" />
                ))}
            </div>
        </div>
    );
}