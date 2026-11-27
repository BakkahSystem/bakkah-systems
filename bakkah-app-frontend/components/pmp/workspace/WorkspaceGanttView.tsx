'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
    Loader2,
    Calendar,
    ChevronLeft,
    ChevronRight,
    Folder as FolderIcon,
    LayoutDashboard,
    Flag,
    CornerDownRight,
    ChevronDown,
} from 'lucide-react';
import { useWorkspaceTree } from '@/hooks/pmp/useWorkspaceTree';

const parseLocalDate = (dateInput: any): Date | null => {
    if (!dateInput) return null;
    const str = String(dateInput);
    const ymdMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (ymdMatch) {
        const y = Number(ymdMatch[1]);
        const m = Number(ymdMatch[2]);
        const d = Number(ymdMatch[3]);
        return new Date(y, m - 1, d);
    }
    const parsed = new Date(str);
    if (isNaN(parsed.getTime())) return null;
    return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
};

export default function WorkspaceGanttView({ spaceId, data, isLoading, onTaskClick }: any) {
    const router = useRouter();
    const containerRef = useRef<HTMLDivElement>(null);
    const bodyContentRef = useRef<HTMLDivElement>(null);
    const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});

    const [timelineWidth, setTimelineWidth] = useState(0);
    const [dateOffset, setDateOffset] = useState(0);
    const [taskYPositions, setTaskYPositions] = useState<Record<string, number>>({});

    const {
        expandedFolders,
        expandedProjects,
        expandedTasks,
        isStateLoaded,
        toggleFolder,
        toggleProject,
        toggleTask,
    } = useWorkspaceTree(data);

    const recalculatePositions = useCallback(() => {
        if (!bodyContentRef.current) return;
        const bodyRect = bodyContentRef.current.getBoundingClientRect();
        const nextPositions: Record<string, number> = {};

        Object.entries(rowRefs.current).forEach(([taskId, el]) => {
            if (!el) return;
            const rowRect = el.getBoundingClientRect();
            if (rowRect.height > 0 && document.body.contains(el)) {
                nextPositions[taskId] = rowRect.top - bodyRect.top + rowRect.height / 2;
            }
        });

        setTaskYPositions(nextPositions);
    }, []);

    useEffect(() => {
        if (!containerRef.current) return;
        const observer = new ResizeObserver((entries) => {
            setTimelineWidth(entries[0].contentRect.width);
            recalculatePositions();
        });
        observer.observe(containerRef.current);
        return () => observer.disconnect();
    }, [recalculatePositions, isLoading, isStateLoaded]);

    useEffect(() => {
        const frame = requestAnimationFrame(() => {
            recalculatePositions();
        });
        return () => cancelAnimationFrame(frame);
    }, [data, expandedFolders, expandedProjects, expandedTasks, dateOffset, timelineWidth, recalculatePositions]);

    if (isLoading || !isStateLoaded) {
        return (
            <div className="flex justify-center p-10 bg-[#111827] rounded-3xl border border-white/[0.08]">
                <Loader2 className="w-8 h-8 text-[#38BDF8] animate-spin" />
            </div>
        );
    }

    if (!data || data.length === 0) {
        return (
            <div className="bg-[#111827] rounded-3xl border border-white/[0.08] p-10 flex flex-col items-center justify-center min-h-[400px]">
                <Calendar className="w-16 h-16 text-slate-700 mb-4" strokeWidth={1.5} />
                <h3 className="text-xl font-bold text-slate-200">No projects found</h3>
            </div>
        );
    }

    const baseDate = new Date();
    baseDate.setHours(0, 0, 0, 0);
    baseDate.setDate(baseDate.getDate() + dateOffset);

    const timelineDays = Array.from({ length: 14 }).map((_, i) => {
        const d = new Date(baseDate);
        d.setDate(baseDate.getDate() - 3 + i);
        return d;
    });
    const timelineStartDate = timelineDays[0];
    const todayIndex = timelineDays.findIndex(d => d.toDateString() === new Date().toDateString());

    const getTaskDates = (task: any) => {
        const fallback = parseLocalDate(task.created_at) || new Date();

        if (task.is_milestone) {
            const milestoneDate =
                parseLocalDate(task.due_date) ||
                parseLocalDate(task.start_date) ||
                fallback;
            return { start: milestoneDate, due: milestoneDate };
        }

        const start = parseLocalDate(task.start_date) || fallback;
        let due = parseLocalDate(task.due_date) || new Date(start);
        if (due < start) due = new Date(start);
        return { start, due };
    };

    const compareTasksBySchedule = (a: any, b: any) => {
        const aDates = getTaskDates(a);
        const bDates = getTaskDates(b);

        const startDiff = aDates.start.getTime() - bDates.start.getTime();
        if (startDiff !== 0) return startDiff;

        const dueDiff = aDates.due.getTime() - bDates.due.getTime();
        if (dueDiff !== 0) return dueDiff;

        if (Boolean(a.is_milestone) !== Boolean(b.is_milestone)) {
            return a.is_milestone ? -1 : 1;
        }

        const aCreated = parseLocalDate(a.created_at)?.getTime() || 0;
        const bCreated = parseLocalDate(b.created_at)?.getTime() || 0;
        return aCreated - bCreated;
    };

    const allProjectTasksByProject: Record<string, any[]> = {};
    for (const folder of data || []) {
        for (const project of folder.projects || []) {
            allProjectTasksByProject[project.id] = project.tasks || [];
        }
    }

    return (
        <div className="bg-[#111827] rounded-3xl border border-white/[0.08] shadow-2xl overflow-hidden flex flex-col select-none">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-[#131C2E]">
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-[#1E5A7A]/25 border border-[#38BDF8]/20 text-[#38BDF8]">
                        <Calendar size={16} />
                    </div>
                    <h3 className="text-sm font-black text-slate-100 tracking-wide">
                        {timelineDays[0].toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </h3>
                    <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-400 ml-2 px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.06]">
                        <span className="w-2.5 h-2.5 rotate-45 bg-[#F43F5E] inline-block" /> Milestones
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setDateOffset(p => p - 14)}
                        className="p-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 transition-colors cursor-pointer"
                        title="Previous 14 Days"
                    >
                        <ChevronLeft size={16} />
                    </button>
                    <button
                        type="button"
                        onClick={() => setDateOffset(0)}
                        className="px-3.5 py-1.5 rounded-lg border border-[#38BDF8]/30 bg-[#1E5A7A]/25 hover:bg-[#1E5A7A]/40 text-xs font-bold text-[#38BDF8] transition-colors cursor-pointer"
                    >
                        Today
                    </button>
                    <button
                        type="button"
                        onClick={() => setDateOffset(p => p + 14)}
                        className="p-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 transition-colors cursor-pointer"
                        title="Next 14 Days"
                    >
                        <ChevronRight size={16} />
                    </button>
                </div>
            </div>

            {/* Days Header */}
            <div className="flex border-b border-white/[0.08] bg-[#0E1422]">
                <div className="w-80 shrink-0 px-6 py-4 border-r border-white/[0.08] font-extrabold text-[11px] text-slate-400 uppercase tracking-widest flex items-center">
                    Workspace Overview
                </div>
                <div className="flex-1 flex overflow-hidden" ref={containerRef}>
                    {timelineDays.map((day, i) => {
                        const isToday = day.toDateString() === new Date().toDateString();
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
            <div className="flex-1 overflow-y-auto overflow-x-hidden min-h-[400px] bg-[#0B0F1A]/60">
                <div ref={bodyContentRef} className="relative min-h-full pb-10">
                    {todayIndex !== -1 && (
                        <div
                            className="pointer-events-none absolute top-0 bottom-0 z-10 flex flex-col items-center"
                            style={{ left: `calc(20rem + ${((todayIndex + 0.5) / 14)} * (100% - 20rem))` }}
                        >
                            <div className="w-px h-full border-l border-dashed border-cyan-400/70 shadow-[0_0_8px_#22d3ee]" />
                        </div>
                    )}

                    {/* Dependency Arrows SVG */}
                    <svg
                        className="absolute top-0 right-0 h-full pointer-events-none z-20"
                        style={{ width: 'calc(100% - 20rem)' }}
                    >
                        <defs>
                            <marker
                                id="workspace-dep-arrow"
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
                        {timelineWidth > 0 &&
                            Object.entries(allProjectTasksByProject).map(([projectId, projectTasks]) => {
                                if (!expandedProjects[projectId]) return null;

                                return projectTasks.map((task: any) => {
                                    if (!task.depends_on_task_id) return null;
                                    const depTask = projectTasks.find((t: any) => t.id === task.depends_on_task_id);
                                    if (!depTask) return null;

                                    const y1 = taskYPositions[depTask.id];
                                    const y2 = taskYPositions[task.id];
                                    if (y1 === undefined || y2 === undefined) return null;

                                    const depDates = getTaskDates(depTask);
                                    const taskDates = getTaskDates(task);

                                    const depStartOffset = (depDates.start.getTime() - timelineStartDate.getTime()) / 86400000;
                                    const depDuration = depTask.is_milestone
                                        ? 0
                                        : (depDates.due.getTime() - depDates.start.getTime()) / 86400000 + 1;
                                    const taskStartOffset = (taskDates.start.getTime() - timelineStartDate.getTime()) / 86400000;

                                    const x1 = ((depStartOffset + depDuration) / 14) * timelineWidth;
                                    const x2 = (taskStartOffset / 14) * timelineWidth;

                                    return (
                                        <path
                                            key={`ws-dep-${projectId}-${task.id}`}
                                            d={`M ${x1} ${y1} C ${x1 + 22} ${y1}, ${x2 - 22} ${y2}, ${x2 - 2} ${y2}`}
                                            fill="transparent"
                                            stroke="#F43F5E"
                                            strokeWidth="2"
                                            strokeDasharray="4,4"
                                            markerEnd="url(#workspace-dep-arrow)"
                                            className="opacity-85 transition-all duration-300"
                                        />
                                    );
                                });
                            })}
                    </svg>

                    {data.map((folder: any) => (
                        <div key={folder.id} className="border-b border-white/[0.06] last:border-0">
                            <div
                                className="flex bg-[#131C2E]/80 hover:bg-[#172238] transition-colors cursor-pointer group"
                                onClick={() => router.push(`/pmp/folders/${folder.id}`)}
                            >
                                <div className="w-80 shrink-0 px-4 py-3 border-r border-white/[0.08] font-black text-sm text-slate-100 flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={(e) => toggleFolder(folder.id, e)}
                                        className="text-slate-400 hover:text-[#38BDF8] p-1 rounded-md hover:bg-white/[0.06] transition-colors cursor-pointer"
                                    >
                                        {expandedFolders[folder.id] ? (
                                            <ChevronDown size={15} strokeWidth={2.5} />
                                        ) : (
                                            <ChevronRight size={15} strokeWidth={2.5} />
                                        )}
                                    </button>
                                    <FolderIcon size={15} className="text-[#38BDF8]" />
                                    <span className="group-hover:text-[#38BDF8] transition-colors truncate">{folder.name}</span>
                                </div>
                                <div className="flex-1 flex pointer-events-none">
                                    {timelineDays.map((_, i) => (
                                        <div key={i} className="flex-1 min-w-[60px] border-r border-white/[0.04] last:border-0" />
                                    ))}
                                </div>
                            </div>

                            {expandedFolders[folder.id] &&
                                folder.projects.map((project: any) => (
                                    <div key={project.id}>
                                        <div
                                            className="flex bg-[#0E1422]/70 hover:bg-[#1E5A7A]/15 transition-colors border-b border-white/[0.05] cursor-pointer group"
                                            onClick={() => router.push(`/pmp/projects/${project.id}?view=gantt`)}
                                        >
                                            <div className="w-80 shrink-0 pl-10 pr-4 py-2.5 border-r border-white/[0.08] font-bold text-xs text-[#38BDF8] flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={(e) => toggleProject(project.id, e)}
                                                    className="text-slate-400 hover:text-[#38BDF8] p-1 rounded-md hover:bg-white/[0.06] transition-colors cursor-pointer"
                                                >
                                                    {expandedProjects[project.id] ? (
                                                        <ChevronDown size={14} strokeWidth={2.5} />
                                                    ) : (
                                                        <ChevronRight size={14} strokeWidth={2.5} />
                                                    )}
                                                </button>
                                                <LayoutDashboard size={14} className="text-slate-400 group-hover:text-[#38BDF8] transition-colors" />
                                                <span className="group-hover:underline truncate">{project.name}</span>
                                            </div>
                                            <div className="flex-1 flex pointer-events-none">
                                                {timelineDays.map((_, i) => (
                                                    <div key={i} className="flex-1 min-w-[60px] border-r border-white/[0.04] last:border-0" />
                                                ))}
                                            </div>
                                        </div>

                                        {expandedProjects[project.id] &&
                                            project.tasks &&
                                            (() => {
                                                const mainTasks = project.tasks
                                                    .filter((t: any) => !t.parent_task_id)
                                                    .sort(compareTasksBySchedule);

                                                return mainTasks.map((mainTask: any) => {
                                                    const { start: mainStart, due: mainDue } = getTaskDates(mainTask);
                                                    const mainStartOffsetDays = Math.round(
                                                        (mainStart.getTime() - timelineStartDate.getTime()) / 86400000
                                                    );
                                                    const mainDurationDays = mainTask.is_milestone
                                                        ? 0
                                                        : Math.round((mainDue.getTime() - mainStart.getTime()) / 86400000) + 1;

                                                    const mainLeftPercent = (mainStartOffsetDays / 14) * 100;
                                                    const mainWidthPercent = mainTask.is_milestone ? 0 : (mainDurationDays / 14) * 100;
                                                    const isMainBarVisible = !(mainLeftPercent > 100 || mainLeftPercent + mainWidthPercent < 0);

                                                    const subtasks = project.tasks
                                                        .filter((t: any) => t.parent_task_id === mainTask.id)
                                                        .sort(compareTasksBySchedule);
                                                    const hasSubtasks = subtasks.length > 0;

                                                    return (
                                                        <React.Fragment key={mainTask.id}>
                                                            <div
                                                                ref={(el) => {
                                                                    rowRefs.current[mainTask.id] = el;
                                                                }}
                                                                className="flex h-[42px] hover:bg-white/[0.03] group border-b border-white/[0.04] last:border-0 cursor-pointer"
                                                                onClick={() => onTaskClick && onTaskClick(mainTask)}
                                                            >
                                                                <div className="w-80 shrink-0 pl-16 pr-4 py-2 border-r border-white/[0.08] font-semibold text-xs text-slate-300 flex items-center gap-2">
                                                                    {hasSubtasks ? (
                                                                        <button
                                                                            type="button"
                                                                            onClick={(e) => toggleTask(mainTask.id, e)}
                                                                            className="text-slate-500 hover:text-[#38BDF8] p-1 rounded-md hover:bg-white/[0.06] transition-colors shrink-0 cursor-pointer"
                                                                        >
                                                                            {expandedTasks[mainTask.id] ? (
                                                                                <ChevronDown size={13} strokeWidth={2.5} />
                                                                            ) : (
                                                                                <ChevronRight size={13} strokeWidth={2.5} />
                                                                            )}
                                                                        </button>
                                                                    ) : (
                                                                        <div className="w-5 shrink-0" />
                                                                    )}
                                                                    {mainTask.is_milestone && <Flag size={12} className="text-[#F43F5E] shrink-0" />}
                                                                    <span className="truncate group-hover:text-[#38BDF8] transition-colors">
                                                                        {mainTask.title}
                                                                    </span>
                                                                </div>

                                                                <div className="flex-1 relative flex pointer-events-none">
                                                                    {timelineDays.map((_, i) => (
                                                                        <div
                                                                            key={i}
                                                                            className="flex-1 min-w-[60px] border-r border-white/[0.04] last:border-0"
                                                                        />
                                                                    ))}
                                                                    {isMainBarVisible && (
                                                                        <div
                                                                            className="absolute top-1/2 -translate-y-1/2 flex items-center z-10"
                                                                            style={
                                                                                mainTask.is_milestone
                                                                                    ? { left: `calc(${mainLeftPercent}% - 8px)` }
                                                                                    : {
                                                                                        left: `${mainLeftPercent}%`,
                                                                                        width: `${mainWidthPercent}%`,
                                                                                        minWidth: '12px',
                                                                                        height: '1.3rem',
                                                                                    }
                                                                            }
                                                                        >
                                                                            {mainTask.is_milestone ? (
                                                                                <div className="w-4 h-4 bg-[#F43F5E] rotate-45 rounded-sm shadow-[0_0_10px_rgba(244,63,94,0.6)]" />
                                                                            ) : (
                                                                                <div className="absolute inset-0 rounded-full bg-gradient-to-r from-[#1E5A7A] to-[#38BDF8] opacity-90 shadow-sm" />
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            {expandedTasks[mainTask.id] &&
                                                                hasSubtasks &&
                                                                subtasks.map((subtask: any) => {
                                                                    const { start: subStart, due: subDue } = getTaskDates(subtask);
                                                                    const subStartOffsetDays = Math.round(
                                                                        (subStart.getTime() - timelineStartDate.getTime()) / 86400000
                                                                    );
                                                                    const subDurationDays =
                                                                        Math.round((subDue.getTime() - subStart.getTime()) / 86400000) + 1;
                                                                    const subLeftPercent = (subStartOffsetDays / 14) * 100;
                                                                    const subWidthPercent = (subDurationDays / 14) * 100;
                                                                    const isSubBarVisible = !(
                                                                        subLeftPercent > 100 ||
                                                                        subLeftPercent + subWidthPercent < 0
                                                                    );

                                                                    return (
                                                                        <div
                                                                            key={subtask.id}
                                                                            ref={(el) => {
                                                                                rowRefs.current[subtask.id] = el;
                                                                            }}
                                                                            className="flex h-[34px] bg-white/[0.015] hover:bg-white/[0.04] group border-b border-white/[0.04] last:border-0 cursor-pointer"
                                                                            onClick={() => onTaskClick && onTaskClick(mainTask)}
                                                                        >
                                                                            <div className="w-80 shrink-0 pl-20 pr-4 py-1.5 border-r border-white/[0.08] font-medium text-[11px] text-slate-400 flex items-center gap-1.5">
                                                                                <CornerDownRight size={12} className="text-slate-600 shrink-0" />
                                                                                <span className="truncate group-hover:text-[#38BDF8] transition-colors">
                                                                                    {subtask.title}
                                                                                </span>
                                                                            </div>

                                                                            <div className="flex-1 relative flex pointer-events-none">
                                                                                {timelineDays.map((_, i) => (
                                                                                    <div
                                                                                        key={i}
                                                                                        className="flex-1 min-w-[60px] border-r border-white/[0.04] last:border-0"
                                                                                    />
                                                                                ))}
                                                                                {isSubBarVisible && (
                                                                                    <div
                                                                                        className="absolute top-1/2 -translate-y-1/2 flex items-center z-10 opacity-70"
                                                                                        style={{
                                                                                            left: `${subLeftPercent}%`,
                                                                                            width: `${subWidthPercent}%`,
                                                                                            minWidth: '8px',
                                                                                            height: '0.45rem',
                                                                                        }}
                                                                                    >
                                                                                        <div className="absolute inset-0 rounded-full bg-slate-400" />
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                })}
                                                        </React.Fragment>
                                                    );
                                                });
                                            })()}
                                    </div>
                                ))}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}