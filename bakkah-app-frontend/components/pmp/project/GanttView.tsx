'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Flag, Users, ChevronDown, CornerDownRight } from 'lucide-react';
import { useGanttView, GanttZoomRange } from '@/hooks/pmp/useGanttView';
import { TableSkeleton } from '@/components/pmp/shared/PmpSkeleton';

const ZOOM_OPTIONS: { days: GanttZoomRange; label: string }[] = [
    { days: 14, label: '14D' },
    { days: 30, label: '30D' },
    { days: 60, label: '60D' },
];

export default function GanttView({ tasks, allTasks, project, isLoading, onTaskClick, onUpdate, teams, users }: any) {
    const g = useGanttView({ tasks, allTasks, project, onUpdate, teams, users });

    const bodyWrapperRef = useRef<HTMLDivElement>(null);
    const barRefs = useRef<Record<string, HTMLDivElement | null>>({});
    const [arrowCoords, setArrowCoords] = useState<
        Array<{ id: string; x1: number; y1: number; x2: number; y2: number }>
    >([]);

    const updateArrowCoords = useCallback(() => {
        const wrapperEl = bodyWrapperRef.current;
        if (!wrapperEl) return;
        const wrapperRect = wrapperEl.getBoundingClientRect();
        if (wrapperRect.width === 0) return;

        const nextCoords: Array<{ id: string; x1: number; y1: number; x2: number; y2: number }> = [];

        for (const task of g.sourceTasks) {
            if (!task.depends_on_task_id) continue;
            const fromEl = barRefs.current[task.depends_on_task_id];
            const toEl = barRefs.current[task.id];
            if (!fromEl || !toEl) continue;

            const fromRect = fromEl.getBoundingClientRect();
            const toRect = toEl.getBoundingClientRect();

            if (
                (fromRect.width === 0 && fromRect.height === 0) ||
                (toRect.width === 0 && toRect.height === 0) ||
                !document.body.contains(fromEl) ||
                !document.body.contains(toEl)
            ) {
                continue;
            }

            const x1 = fromRect.right - wrapperRect.left;
            const y1 = fromRect.top + fromRect.height / 2 - wrapperRect.top;
            const x2 = toRect.left - wrapperRect.left;
            const y2 = toRect.top + toRect.height / 2 - wrapperRect.top;

            nextCoords.push({ id: task.id, x1, y1, x2, y2 });
        }

        setArrowCoords(nextCoords);
    }, [g.sourceTasks]);

    useEffect(() => {
        const frame = requestAnimationFrame(updateArrowCoords);
        return () => cancelAnimationFrame(frame);
    }, [
        updateArrowCoords,
        g.expandedTasks,
        g.visibleDays,
        g.timelineStartDate,
        g.timelineWidth,
        g.tempDates,
        g.dragState,
        g.groupedTasks,
    ]);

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

    const getBarColor = (status: string, isSubtask = false) => {
        if (isSubtask) {
            switch (status) {
                case 'Done':
                    return 'bg-gradient-to-r from-emerald-500/80 to-teal-400/80';
                case 'In Progress':
                    return 'bg-gradient-to-r from-[#256E96] to-[#38BDF8]';
                default:
                    return 'bg-slate-600/85';
            }
        }
        switch (status) {
            case 'Done':
                return 'bg-gradient-to-r from-emerald-600 to-teal-500 border-t border-emerald-300/30 shadow-[0_2px_10px_rgba(16,185,129,0.25)]';
            case 'In Progress':
                return 'bg-gradient-to-r from-[#1E5A7A] to-[#2B7A9F] border-t border-sky-300/30 shadow-[0_2px_10px_rgba(30,90,122,0.35)]';
            case 'To Do':
                return 'bg-gradient-to-r from-slate-700 to-slate-600 border-t border-slate-400/20';
            default:
                return 'bg-gradient-to-r from-[#B03052] to-[#E11D48] border-t border-rose-300/30 shadow-[0_2px_10px_rgba(176,48,82,0.3)]';
        }
    };

    const todayStr = new Date().toDateString();
    const totalDays = g.visibleDays;
    const stepDays = Math.max(7, Math.round(totalDays / 2));
    const minDayCellWidth = totalDays >= 60 ? 22 : totalDays >= 30 ? 32 : 48;

    const renderTimelineRow = (item: any, isSubtask: boolean) => {
        const activeDates = g.getEffectiveDates(item);
        const startOffsetDays = Math.round(
            (activeDates.start.getTime() - g.timelineStartDate.getTime()) / 86400000
        );
        const durationDays = item.is_milestone
            ? 0
            : Math.round((activeDates.due.getTime() - activeDates.start.getTime()) / 86400000) + 1;

        const leftPercent = (startOffsetDays / totalDays) * 100;
        const widthPercent = item.is_milestone ? 0 : (durationDays / totalDays) * 100;
        const isBarVisible = !(leftPercent > 100 || leftPercent + widthPercent < 0);

        const subs = !isSubtask ? (g.subtasksByParent[item.id] || []) : [];
        const hasSubs = subs.length > 0;
        const isExpanded = Boolean(g.expandedTasks[item.id]);

        return (
            <div
                key={item.id}
                className={`flex border-b border-white/[0.05] hover:bg-white/[0.03] transition-colors group ${isSubtask ? 'h-[36px] bg-white/[0.015]' : 'h-[44px]'
                    }`}
            >
                <div
                    onClick={() => onTaskClick && onTaskClick(item)}
                    className={`w-64 shrink-0 border-r border-white/[0.08] truncate group-hover:text-[#38BDF8] transition-colors cursor-pointer flex items-center gap-1.5 ${isSubtask
                            ? 'pl-9 pr-3 py-1.5 font-medium text-xs text-slate-400 bg-[#0B0F1A]/60'
                            : 'px-3 py-2 font-bold text-xs text-slate-200 bg-[#0E1422]/40'
                        }`}
                >
                    {!isSubtask && (
                        hasSubs ? (
                            <button
                                type="button"
                                onClick={(e) => g.toggleExpandTask(item.id, e)}
                                className="text-slate-400 hover:text-[#38BDF8] p-1 rounded-md hover:bg-white/[0.06] transition-colors shrink-0 cursor-pointer"
                            >
                                {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                            </button>
                        ) : (
                            <span className="w-5 shrink-0" />
                        )
                    )}

                    {isSubtask && <CornerDownRight size={12} className="text-slate-600 shrink-0" />}
                    {item.is_milestone && <Flag size={12} className="text-[#F43F5E] shrink-0" />}
                    <span className="truncate">{item.title}</span>
                </div>

                <div className="flex-1 relative flex">
                    {g.timelineDays.map((_: Date, i: number) => (
                        <div
                            key={i}
                            style={{ minWidth: `${minDayCellWidth}px` }}
                            className="flex-1 border-r border-white/[0.04] last:border-r-0 pointer-events-none"
                        />
                    ))}

                    {isBarVisible && (
                        <div
                            ref={(el) => {
                                barRefs.current[item.id] = el;
                            }}
                            className={`absolute top-1/2 -translate-y-1/2 flex items-center z-30 ${g.dragState?.taskId === item.id ? 'z-50' : ''
                                }`}
                            style={
                                item.is_milestone
                                    ? { left: `calc(${leftPercent}% - ${isSubtask ? '6px' : '8px'})` }
                                    : {
                                        left: `${leftPercent}%`,
                                        width: `${widthPercent}%`,
                                        minWidth: isSubtask ? '14px' : '18px',
                                        height: isSubtask ? '0.95rem' : '1.25rem',
                                    }
                            }
                        >
                            {item.is_milestone ? (
                                <div
                                    className={`${isSubtask ? 'w-3 h-3' : 'w-4 h-4'
                                        } bg-gradient-to-br from-[#F43F5E] to-[#B03052] rotate-45 rounded-sm border border-rose-300/40 shadow-[0_0_10px_rgba(244,63,94,0.55)] cursor-grab active:cursor-grabbing hover:scale-110 transition-transform`}
                                    onMouseDown={(e) => g.handleMouseDown(e, 'move', item)}
                                />
                            ) : (
                                <>
                                    <div
                                        className={`absolute inset-0 rounded-full ${getBarColor(
                                            item.status,
                                            isSubtask
                                        )} cursor-grab active:cursor-grabbing transition-transform ${g.dragState?.taskId === item.id ? 'scale-[1.03] ring-2 ring-cyan-400/60' : ''
                                            }`}
                                        onMouseDown={(e) => g.handleMouseDown(e, 'move', item)}
                                    />
                                    <div
                                        className="absolute left-0 top-0 bottom-0 w-2.5 cursor-w-resize z-40 hover:bg-white/20 rounded-l-full"
                                        onMouseDown={(e) => g.handleMouseDown(e, 'left', item)}
                                    />
                                    <div
                                        className="absolute right-0 top-0 bottom-0 w-2.5 cursor-e-resize z-40 hover:bg-white/20 rounded-r-full"
                                        onMouseDown={(e) => g.handleMouseDown(e, 'right', item)}
                                    />
                                    <span className="relative text-[10px] font-bold text-white truncate drop-shadow px-2.5 pointer-events-none">
                                        {item.status}
                                    </span>
                                </>
                            )}
                        </div>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="bg-[#111827] rounded-3xl border border-white/[0.08] shadow-2xl overflow-hidden animate-fade-in-up flex flex-col select-none">
            {/* Top Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-white/[0.08] bg-[#131C2E]">
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-[#1E5A7A]/25 border border-[#38BDF8]/20 text-[#38BDF8]">
                        <Calendar size={16} />
                    </div>
                    <h3 className="text-sm font-black text-slate-100 tracking-wide">
                        {g.timelineDays[0].toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </h3>
                    <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-400 px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.06]">
                        <span className="w-2 h-2 rotate-45 bg-[#F43F5E] inline-block" /> Milestones
                    </span>
                </div>

                <div className="flex items-center gap-2">
                    <div className="inline-flex items-center bg-[#0B0F1A] p-0.5 rounded-lg border border-white/[0.08] mr-1">
                        {ZOOM_OPTIONS.map((opt) => (
                            <button
                                key={opt.days}
                                type="button"
                                onClick={() => g.setVisibleDays(opt.days)}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${g.visibleDays === opt.days
                                        ? 'bg-[#1E5A7A] text-white'
                                        : 'text-slate-400 hover:text-slate-200'
                                    }`}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={() => g.setDateOffset((p: number) => p - stepDays)}
                        className="p-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 transition-colors cursor-pointer"
                        title={`Previous ${stepDays} Days`}
                    >
                        <ChevronLeft size={16} />
                    </button>
                    <button
                        type="button"
                        onClick={() => g.setDateOffset(0)}
                        className="px-3 py-1.5 rounded-lg border border-[#38BDF8]/30 bg-[#1E5A7A]/25 hover:bg-[#1E5A7A]/40 text-xs font-bold text-[#38BDF8] transition-colors cursor-pointer"
                    >
                        Today
                    </button>
                    <button
                        type="button"
                        onClick={() => g.setDateOffset((p: number) => p + stepDays)}
                        className="p-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 transition-colors cursor-pointer"
                        title={`Next ${stepDays} Days`}
                    >
                        <ChevronRight size={16} />
                    </button>
                </div>
            </div>

            {/* Days Header */}
            <div className="flex border-b border-white/[0.08] bg-[#0E1422]">
                <div className="w-64 shrink-0 px-4 py-2.5 border-r border-white/[0.08] font-extrabold text-[11px] text-slate-400 uppercase tracking-widest flex items-center">
                    Disciplines & Tasks
                </div>
                <div className="flex-1 flex overflow-hidden" ref={g.containerRef}>
                    {g.timelineDays.map((day: Date, i: number) => {
                        const isToday = day.toDateString() === todayStr;
                        const showDayNumber = totalDays <= 30 || i % 2 === 0 || isToday;
                        return (
                            <div
                                key={i}
                                style={{ minWidth: `${minDayCellWidth}px` }}
                                className={`flex-1 py-2 flex flex-col items-center justify-center border-r border-white/[0.05] last:border-r-0 ${isToday ? 'bg-cyan-500/10' : ''
                                    }`}
                            >
                                {totalDays <= 30 && (
                                    <span className={`text-[9px] font-bold uppercase ${isToday ? 'text-cyan-400' : 'text-slate-500'}`}>
                                        {day.toLocaleDateString('en-US', { weekday: 'narrow' })}
                                    </span>
                                )}
                                <span
                                    className={`text-[11px] font-black mt-0.5 ${isToday
                                            ? 'text-cyan-300 bg-cyan-500/20 border border-cyan-400/40 w-5 h-5 rounded-full flex items-center justify-center shadow-[0_0_8px_rgba(34,211,238,0.35)]'
                                            : showDayNumber
                                                ? 'text-slate-300'
                                                : 'text-slate-600'
                                        }`}
                                >
                                    {showDayNumber ? day.getDate() : '·'}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Gantt Body */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden min-h-[320px] bg-[#0B0F1A]/60">
                <div ref={bodyWrapperRef} className="relative min-h-full pb-8">
                    {g.todayIndex !== -1 && (
                        <div
                            className="pointer-events-none absolute top-0 bottom-0 z-10 flex flex-col items-center"
                            style={{ left: `calc(16rem + ${((g.todayIndex + 0.5) / totalDays)} * (100% - 16rem))` }}
                        >
                            <div className="w-px h-full border-l border-dashed border-cyan-400/70 shadow-[0_0_8px_#22d3ee]" />
                        </div>
                    )}

                    {/* Dependency Arrows SVG */}
                    <svg className="absolute inset-0 w-full h-full pointer-events-none z-20 overflow-visible">
                        <defs>
                            <marker
                                id="arrow"
                                viewBox="0 0 10 10"
                                refX="7"
                                refY="5"
                                markerWidth="6"
                                markerHeight="6"
                                orient="auto-start-reverse"
                            >
                                <path d="M 0 0 L 10 5 L 0 10 z" fill="#F43F5E" />
                            </marker>
                        </defs>
                        {arrowCoords.map((line) => {
                            const midX = (line.x1 + line.x2) / 2;
                            return (
                                <path
                                    key={`dep-${line.id}`}
                                    d={`M ${line.x1} ${line.y1} C ${midX} ${line.y1}, ${midX} ${line.y2}, ${line.x2 - 4} ${line.y2}`}
                                    fill="transparent"
                                    stroke="#F43F5E"
                                    strokeWidth="2"
                                    strokeDasharray="4,4"
                                    markerEnd="url(#arrow)"
                                    className="opacity-90"
                                />
                            );
                        })}
                    </svg>

                    {Object.entries(g.groupedTasks).map(([teamName, teamTasks]: [string, any]) => (
                        <div key={teamName}>
                            <div className="flex border-b border-white/[0.07] bg-[#131C2E]/70 h-[34px]">
                                <div className="w-64 shrink-0 px-4 py-1.5 border-r border-white/[0.08] font-black text-[11px] text-[#38BDF8] uppercase tracking-wider flex items-center gap-2">
                                    <Users size={13} /> <span className="truncate">{teamName}</span>
                                </div>
                                <div className="flex-1 flex pointer-events-none">
                                    {g.timelineDays.map((_: Date, i: number) => (
                                        <div
                                            key={i}
                                            style={{ minWidth: `${minDayCellWidth}px` }}
                                            className="flex-1 border-r border-white/[0.04] last:border-r-0"
                                        />
                                    ))}
                                </div>
                            </div>

                            {teamTasks.map((task: any) => {
                                const subs = g.subtasksByParent[task.id] || [];
                                const isExpanded = Boolean(g.expandedTasks[task.id]);

                                return (
                                    <React.Fragment key={task.id}>
                                        {renderTimelineRow(task, false)}
                                        {isExpanded && subs.map((sub: any) => renderTimelineRow(sub, true))}
                                    </React.Fragment>
                                );
                            })}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}