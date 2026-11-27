'use client';

import React from 'react';
import { Calendar, ChevronLeft, ChevronRight, Flag, Users } from 'lucide-react';
import { useGanttView } from '@/hooks/pmp/useGanttView';
import { TableSkeleton } from '@/components/pmp/shared/PmpSkeleton';

export default function GanttView({ tasks, project, isLoading, onTaskClick, onUpdate, teams, users }: any) {
    const g = useGanttView({ tasks, project, onUpdate, teams, users });

    if (isLoading) {
        return <TableSkeleton />;
    }

    if (!tasks || tasks.length === 0) {
        return (
            <div className="bg-[#111827] rounded-3xl border border-white/[0.08] p-10 flex flex-col items-center justify-center min-h-[400px] animate-fade-in-up">
                <Calendar className="w-16 h-16 text-slate-700 mb-4" strokeWidth={1.5} />
                <h3 className="text-xl font-bold text-slate-200">Timeline is empty</h3>
                <p className="text-sm text-slate-500 mt-1">Add tasks in the Table view to visualize them here.</p>
            </div>
        );
    }

    const getBarColor = (status: string) => {
        switch (status) {
            case 'Done':
                return 'bg-gradient-to-r from-emerald-600 to-teal-500 border-t border-emerald-300/30 shadow-[0_4px_15px_rgba(16,185,129,0.25)]';
            case 'In Progress':
                return 'bg-gradient-to-r from-[#1E5A7A] to-[#2B7A9F] border-t border-sky-300/30 shadow-[0_4px_15px_rgba(30,90,122,0.4)]';
            case 'To Do':
                return 'bg-gradient-to-r from-slate-700 to-slate-600 border-t border-slate-400/20';
            default:
                return 'bg-gradient-to-r from-[#B03052] to-[#E11D48] border-t border-rose-300/30 shadow-[0_4px_15px_rgba(176,48,82,0.35)]';
        }
    };

    const todayStr = new Date().toDateString();

    return (
        <div className="bg-[#111827] rounded-3xl border border-white/[0.08] shadow-2xl overflow-hidden animate-fade-in-up flex flex-col select-none">
            {/* Top Toolbar */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-[#131C2E]">
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-[#1E5A7A]/25 border border-[#38BDF8]/20 text-[#38BDF8]">
                        <Calendar size={16} />
                    </div>
                    <h3 className="text-sm font-black text-slate-100 tracking-wide">
                        {g.timelineDays[0].toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </h3>
                    <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-400 ml-2 px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.06]">
                        <span className="w-2.5 h-2.5 rotate-45 bg-[#F43F5E] inline-block" /> Milestones
                    </span>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => g.setDateOffset((p: number) => p - 14)}
                        className="p-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 transition-colors cursor-pointer"
                        title="Previous 14 Days"
                    >
                        <ChevronLeft size={16} />
                    </button>
                    <button
                        type="button"
                        onClick={() => g.setDateOffset(0)}
                        className="px-3.5 py-1.5 rounded-lg border border-[#38BDF8]/30 bg-[#1E5A7A]/25 hover:bg-[#1E5A7A]/40 text-xs font-bold text-[#38BDF8] transition-colors cursor-pointer"
                    >
                        Today
                    </button>
                    <button
                        type="button"
                        onClick={() => g.setDateOffset((p: number) => p + 14)}
                        className="p-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 transition-colors cursor-pointer"
                        title="Next 14 Days"
                    >
                        <ChevronRight size={16} />
                    </button>
                </div>
            </div>

            {/* Days Header */}
            <div className="flex border-b border-white/[0.08] bg-[#0E1422]">
                <div className="w-64 shrink-0 px-6 py-4 border-r border-white/[0.08] font-extrabold text-[11px] text-slate-400 uppercase tracking-widest flex items-center">
                    Disciplines & Tasks
                </div>
                <div className="flex-1 flex overflow-hidden" ref={g.containerRef}>
                    {g.timelineDays.map((day: Date, i: number) => {
                        const isToday = day.toDateString() === todayStr;
                        return (
                            <div
                                key={i}
                                className={`flex-1 min-w-[60px] py-3 flex flex-col items-center justify-center border-r border-white/[0.05] last:border-r-0 ${isToday ? 'bg-cyan-500/10' : ''
                                    }`}
                            >
                                <span className={`text-[10px] font-bold uppercase ${isToday ? 'text-cyan-400' : 'text-slate-500'}`}>
                                    {day.toLocaleDateString('en-US', { weekday: 'short' })}
                                </span>
                                <span
                                    className={`text-sm font-black mt-1 ${isToday
                                            ? 'text-cyan-300 bg-cyan-500/20 border border-cyan-400/40 w-7 h-7 rounded-full flex items-center justify-center shadow-[0_0_10px_rgba(34,211,238,0.35)]'
                                            : 'text-slate-300'
                                        }`}
                                >
                                    {day.getDate()}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Gantt Body */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden min-h-[320px] bg-[#0B0F1A]/60">
                <div className="relative min-h-full pb-10">
                    {/* Subtle Dashed Today Line */}
                    {g.todayIndex !== -1 && (
                        <div
                            className="pointer-events-none absolute top-0 bottom-0 z-10 flex flex-col items-center"
                            style={{ left: `calc(16rem + ${((g.todayIndex + 0.5) / 14)} * (100% - 16rem))` }}
                        >
                            <div className="w-px h-full border-l border-dashed border-cyan-400/70 shadow-[0_0_8px_#22d3ee]" />
                        </div>
                    )}

                    {/* Dependency Arrows SVG */}
                    <svg
                        className="absolute top-0 right-0 h-full pointer-events-none z-20"
                        style={{ width: 'calc(100% - 16rem)' }}
                    >
                        <defs>
                            <marker
                                id="arrow"
                                viewBox="0 0 10 10"
                                refX="5"
                                refY="5"
                                markerWidth="5"
                                markerHeight="5"
                                orient="auto-start-reverse"
                            >
                                <path d="M 0 0 L 10 5 L 0 10 z" fill="#F43F5E" />
                            </marker>
                        </defs>
                        {g.timelineWidth > 0 &&
                            tasks.map((task: any) => {
                                if (!task.depends_on_task_id) return null;
                                const depTask = tasks.find((t: any) => t.id === task.depends_on_task_id);
                                if (!depTask) return null;

                                const depDates = g.getTaskDates(depTask);
                                const taskDates = g.getTaskDates(task);

                                const depStartOffset = (depDates.start.getTime() - g.timelineStartDate.getTime()) / 86400000;
                                const depDuration = depTask.is_milestone
                                    ? 0
                                    : (depDates.due.getTime() - depDates.start.getTime()) / 86400000 + 1;
                                const taskStartOffset = (taskDates.start.getTime() - g.timelineStartDate.getTime()) / 86400000;

                                const x1 = ((depStartOffset + depDuration) / 14) * g.timelineWidth;
                                const y1 = g.taskYPositions?.[depTask.id];
                                const x2 = (taskStartOffset / 14) * g.timelineWidth;
                                const y2 = g.taskYPositions?.[task.id];

                                if (y1 === undefined || y2 === undefined) return null;

                                return (
                                    <path
                                        key={`dep-${task.id}`}
                                        d={`M ${x1} ${y1} C ${x1 + 22} ${y1}, ${x2 - 22} ${y2}, ${x2 - 2} ${y2}`}
                                        fill="transparent"
                                        stroke="#F43F5E"
                                        strokeWidth="2"
                                        strokeDasharray="4,4"
                                        markerEnd="url(#arrow)"
                                        className="opacity-85 transition-all duration-300"
                                    />
                                );
                            })}
                    </svg>

                    {Object.entries(g.groupedTasks).map(([teamName, teamTasks]: [string, any]) => (
                        <div key={teamName}>
                            <div className="flex border-b border-white/[0.07] bg-[#131C2E]/70 h-[44px]">
                                <div className="w-64 shrink-0 px-6 py-2 border-r border-white/[0.08] font-black text-xs text-[#38BDF8] uppercase tracking-wider flex items-center gap-2">
                                    <Users size={14} /> {teamName}
                                </div>
                                <div className="flex-1 flex pointer-events-none">
                                    {g.timelineDays.map((_: Date, i: number) => (
                                        <div key={i} className="flex-1 min-w-[60px] border-r border-white/[0.04] last:border-r-0" />
                                    ))}
                                </div>
                            </div>

                            {teamTasks.map((task: any) => {
                                const activeDates = g.getTaskDates(task);
                                const startOffsetDays = Math.round(
                                    (activeDates.start.getTime() - g.timelineStartDate.getTime()) / 86400000
                                );
                                const durationDays = task.is_milestone
                                    ? 0
                                    : Math.round((activeDates.due.getTime() - activeDates.start.getTime()) / 86400000) + 1;

                                const leftPercent = (startOffsetDays / 14) * 100;
                                const widthPercent = task.is_milestone ? 0 : (durationDays / 14) * 100;
                                const isBarVisible = !(leftPercent > 100 || leftPercent + widthPercent < 0);

                                return (
                                    <div
                                        key={task.id}
                                        className="flex border-b border-white/[0.05] hover:bg-white/[0.03] transition-colors group h-[72px]"
                                    >
                                        <div
                                            onClick={() => onTaskClick && onTaskClick(task)}
                                            className="w-64 shrink-0 px-6 py-4 border-r border-white/[0.08] font-bold text-sm text-slate-200 truncate group-hover:text-[#38BDF8] transition-colors cursor-pointer flex items-center gap-2 bg-[#0E1422]/40"
                                        >
                                            {task.is_milestone && <Flag size={13} className="text-[#F43F5E] shrink-0" />}
                                            <span className="truncate">{task.title}</span>
                                        </div>

                                        <div className="flex-1 relative flex">
                                            {g.timelineDays.map((_: Date, i: number) => (
                                                <div key={i} className="flex-1 min-w-[60px] border-r border-white/[0.04] last:border-r-0 pointer-events-none" />
                                            ))}

                                            {isBarVisible && (
                                                <div
                                                    className={`absolute top-1/2 -translate-y-1/2 flex items-center z-30 ${g.dragState?.taskId === task.id ? 'z-50' : ''
                                                        }`}
                                                    style={
                                                        task.is_milestone
                                                            ? { left: `calc(${leftPercent}% - 12px)` }
                                                            : { left: `${leftPercent}%`, width: `${widthPercent}%`, minWidth: '24px', height: '2.1rem' }
                                                    }
                                                >
                                                    {task.is_milestone ? (
                                                        <div
                                                            className="w-6 h-6 bg-gradient-to-br from-[#F43F5E] to-[#B03052] rotate-45 rounded-sm border border-rose-300/40 shadow-[0_0_14px_rgba(244,63,94,0.6)] cursor-grab active:cursor-grabbing hover:scale-110 transition-transform"
                                                            onMouseDown={(e) => g.handleMouseDown(e, 'move', task)}
                                                        />
                                                    ) : (
                                                        <>
                                                            <div
                                                                className={`absolute inset-0 rounded-full ${getBarColor(
                                                                    task.status
                                                                )} cursor-grab active:cursor-grabbing transition-transform ${g.dragState?.taskId === task.id ? 'scale-[1.03] ring-2 ring-cyan-400/60' : ''
                                                                    }`}
                                                                onMouseDown={(e) => g.handleMouseDown(e, 'move', task)}
                                                            />
                                                            <div
                                                                className="absolute left-0 top-0 bottom-0 w-3 cursor-w-resize z-40 hover:bg-white/20 rounded-l-full"
                                                                onMouseDown={(e) => g.handleMouseDown(e, 'left', task)}
                                                            />
                                                            <div
                                                                className="absolute right-0 top-0 bottom-0 w-3 cursor-e-resize z-40 hover:bg-white/20 rounded-r-full"
                                                                onMouseDown={(e) => g.handleMouseDown(e, 'right', task)}
                                                            />
                                                            <span className="relative text-[11px] font-bold text-white truncate drop-shadow px-3.5 pointer-events-none">
                                                                {task.status}
                                                            </span>
                                                        </>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}