'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Loader2, Calendar, ChevronLeft, ChevronRight, Folder, FolderOpen, LayoutDashboard, Flag, CornerDownRight } from 'lucide-react';

export default function WorkspaceGanttView({ spaceId, data, isLoading, onTaskClick }: any) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [timelineWidth, setTimelineWidth] = useState(0);
    const [dateOffset, setDateOffset] = useState(0);

    const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
    const [expandedProjects, setExpandedProjects] = useState<Record<string, boolean>>({});

    useEffect(() => {
        if (!containerRef.current) return;
        const observer = new ResizeObserver((entries) => {
            setTimelineWidth(entries[0].contentRect.width);
        });
        observer.observe(containerRef.current);
        return () => observer.disconnect();
    }, []);

    const toggleFolder = (folderId: string) => {
        setExpandedFolders(prev => ({ ...prev, [folderId]: !prev[folderId] }));
    };

    const toggleProject = (projectId: string) => {
        setExpandedProjects(prev => ({ ...prev, [projectId]: !prev[projectId] }));
    };

    if (isLoading) {
        return <div className="flex justify-center p-10"><Loader2 className="w-8 h-8 text-[#1E5A7A] animate-spin" /></div>;
    }

    if (!data || data.length === 0) {
        return (
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 flex flex-col items-center justify-center min-h-[400px]">
                <Calendar className="w-16 h-16 text-gray-200 mb-4" strokeWidth={1.5} />
                <h3 className="text-xl font-bold text-[#1F2937]">No projects found</h3>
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

    const getTaskDates = (task: any) => {
        const start = task.start_date ? new Date(task.start_date) : new Date(task.created_at);
        start.setHours(0, 0, 0, 0);
        let due = task.due_date ? new Date(task.due_date) : new Date(start);
        due.setHours(0, 0, 0, 0);
        if (due < start) due = new Date(start);
        return { start, due };
    };

    return (
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden flex flex-col select-none">
            {/* Header (Controls) */}
            <div className="flex items-center justify-between px-6 py-3 border-b border-gray-100 bg-white">
                <h3 className="text-sm font-bold text-[#1F2937] flex items-center gap-2">
                    <Calendar size={16} className="text-[#1E5A7A]" />
                    {timelineDays[0].toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                </h3>
                <div className="flex items-center gap-2">
                    <button onClick={() => setDateOffset(p => p - 14)} className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 transition-colors" title="Previous 14 Days">
                        <ChevronLeft size={16} />
                    </button>
                    <button onClick={() => setDateOffset(0)} className="px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-bold text-gray-600 transition-colors">
                        Today
                    </button>
                    <button onClick={() => setDateOffset(p => p + 14)} className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 transition-colors" title="Next 14 Days">
                        <ChevronRight size={16} />
                    </button>
                </div>
            </div>

            {/* Timeline Header (Days) */}
            <div className="flex border-b border-gray-100 bg-[#F8FAFC]/80">
                <div className="w-80 shrink-0 px-6 py-4 border-r border-gray-100 font-extrabold text-xs text-gray-500 uppercase tracking-wider flex items-center">
                    Workspace Overview
                </div>
                <div className="flex-1 flex overflow-hidden" ref={containerRef}>
                    {timelineDays.map((day, i) => {
                        const isToday = day.toDateString() === new Date().toDateString();
                        return (
                            <div key={i} className={`flex-1 min-w-[60px] py-3 flex flex-col items-center justify-center border-r border-gray-100 last:border-r-0 ${isToday ? 'bg-[#1E5A7A]/5' : ''}`}>
                                <span className={`text-[10px] font-bold uppercase ${isToday ? 'text-[#1E5A7A]' : 'text-gray-400'}`}>
                                    {day.toLocaleDateString('en-US', { weekday: 'short' })}
                                </span>
                                <span className={`text-sm font-black mt-1 ${isToday ? 'text-[#1E5A7A] bg-[#1E5A7A]/10 w-7 h-7 rounded-full flex items-center justify-center' : 'text-[#1F2937]'}`}>
                                    {day.getDate()}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Gantt Body */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden min-h-[400px] pb-10">
                {data.map((folder: any) => (
                    <div key={folder.id} className="border-b border-gray-100 last:border-0">
                        {/* Folder Row */}
                        <div className="flex bg-gray-50 hover:bg-gray-100 transition-colors">
                            <div
                                className="w-80 shrink-0 px-4 py-3 border-r border-gray-100 font-black text-sm text-[#1F2937] flex items-center gap-2 cursor-pointer"
                                onClick={() => toggleFolder(folder.id)}
                            >
                                {expandedFolders[folder.id] ? <FolderOpen size={16} className="text-[#1E5A7A]" /> : <Folder size={16} className="text-gray-400" />}
                                {folder.name}
                            </div>
                            <div className="flex-1 flex pointer-events-none">
                                {timelineDays.map((_, i) => (
                                    <div key={i} className="flex-1 min-w-[60px] border-r border-gray-100/50 last:border-0"></div>
                                ))}
                            </div>
                        </div>

                        {/* Projects inside Folder */}
                        {expandedFolders[folder.id] && folder.projects.map((project: any) => (
                            <div key={project.id}>
                                {/* Project Row */}
                                <div className="flex bg-white hover:bg-gray-50/50 transition-colors border-b border-gray-50">
                                    <div
                                        className="w-80 shrink-0 pl-10 pr-4 py-2 border-r border-gray-100 font-bold text-xs text-[#1E5A7A] flex items-center gap-2 cursor-pointer"
                                        onClick={() => toggleProject(project.id)}
                                    >
                                        <LayoutDashboard size={14} />
                                        {project.name}
                                    </div>
                                    <div className="flex-1 flex pointer-events-none">
                                        {timelineDays.map((_, i) => (
                                            <div key={i} className="flex-1 min-w-[60px] border-r border-gray-100/50 last:border-0"></div>
                                        ))}
                                    </div>
                                </div>

                                {/* 🌟 Tasks & Subtasks inside Project 🌟 */}
                                {expandedProjects[project.id] && project.tasks && (() => {
                                    // فصل المهام الرئيسية عن الفرعية
                                    const mainTasks = project.tasks.filter((t: any) => !t.parent_task_id);

                                    return mainTasks.map((mainTask: any) => {
                                        // حسابات المهمة الرئيسية
                                        const { start: mainStart, due: mainDue } = getTaskDates(mainTask);
                                        const mainStartOffsetDays = Math.round((mainStart.getTime() - timelineStartDate.getTime()) / 86400000);
                                        const mainDurationDays = mainTask.is_milestone ? 0 : Math.round((mainDue.getTime() - mainStart.getTime()) / 86400000) + 1;

                                        const mainLeftPercent = (mainStartOffsetDays / 14) * 100;
                                        const mainWidthPercent = mainTask.is_milestone ? 0 : (mainDurationDays / 14) * 100;
                                        const isMainBarVisible = !(mainLeftPercent > 100 || mainLeftPercent + mainWidthPercent < 0);

                                        // جلب المهام الفرعية التابعة للمهمة دي
                                        const subtasks = project.tasks.filter((t: any) => t.parent_task_id === mainTask.id);

                                        return (
                                            <React.Fragment key={mainTask.id}>
                                                {/* صف المهمة الرئيسية */}
                                                <div className="flex h-[40px] hover:bg-gray-50 group border-b border-gray-50 last:border-0">
                                                    <div
                                                        className="w-80 shrink-0 pl-16 pr-4 py-2 border-r border-gray-100 font-medium text-xs text-gray-700 truncate cursor-pointer hover:text-[#1E5A7A] flex items-center gap-2"
                                                        onClick={() => onTaskClick && onTaskClick(mainTask)}
                                                    >
                                                        {mainTask.is_milestone && <Flag size={12} className="text-[#B03052]" />}
                                                        {mainTask.title}
                                                    </div>

                                                    <div className="flex-1 relative flex pointer-events-none">
                                                        {timelineDays.map((_, i) => (
                                                            <div key={i} className="flex-1 min-w-[60px] border-r border-gray-100/50 last:border-0"></div>
                                                        ))}
                                                        {isMainBarVisible && (
                                                            <div
                                                                className="absolute top-1/2 -translate-y-1/2 flex items-center z-10"
                                                                style={mainTask.is_milestone
                                                                    ? { left: `calc(${mainLeftPercent}% - 8px)` }
                                                                    : { left: `${mainLeftPercent}%`, width: `${mainWidthPercent}%`, minWidth: '10px', height: '1.25rem' }
                                                                }
                                                            >
                                                                {mainTask.is_milestone ? (
                                                                    <div className="w-4 h-4 bg-[#B03052] rotate-45 rounded-sm shadow-sm" />
                                                                ) : (
                                                                    <div className="absolute inset-0 rounded bg-blue-400 opacity-80 shadow-sm"></div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* صفوف المهام الفرعية (Subtasks) */}
                                                {subtasks.map((subtask: any) => {
                                                    // حسابات المهمة الفرعية (لو عايزة ترسمي ليها بار صغير، لو مش عايزة ممكن نمسح الـ div بتاع البار)
                                                    const { start: subStart, due: subDue } = getTaskDates(subtask);
                                                    const subStartOffsetDays = Math.round((subStart.getTime() - timelineStartDate.getTime()) / 86400000);
                                                    const subDurationDays = Math.round((subDue.getTime() - subStart.getTime()) / 86400000) + 1;
                                                    const subLeftPercent = (subStartOffsetDays / 14) * 100;
                                                    const subWidthPercent = (subDurationDays / 14) * 100;
                                                    const isSubBarVisible = !(subLeftPercent > 100 || subLeftPercent + subWidthPercent < 0);

                                                    return (
                                                        <div key={subtask.id} className="flex h-[32px] bg-gray-50/30 hover:bg-gray-100 group border-b border-gray-50 last:border-0">
                                                            <div
                                                                className="w-80 shrink-0 pl-20 pr-4 py-1.5 border-r border-gray-100 font-medium text-[11px] text-gray-500 truncate cursor-pointer hover:text-[#1E5A7A] flex items-center gap-1.5"
                                                                // 🌟 هنا بنبعت المهمة الرئيسية لما اليوزر يدوس على الساب تاسك 🌟
                                                                onClick={() => onTaskClick && onTaskClick(mainTask)}
                                                            >
                                                                <CornerDownRight size={12} className="text-gray-300 shrink-0" />
                                                                {subtask.title}
                                                            </div>

                                                            <div className="flex-1 relative flex pointer-events-none">
                                                                {timelineDays.map((_, i) => (
                                                                    <div key={i} className="flex-1 min-w-[60px] border-r border-gray-100/50 last:border-0"></div>
                                                                ))}

                                                                {/* رسم بار رفيع جداً وشفاف للساب تاسك عشان الشكل العام (ممكن يتمسح لو مش حاباه) */}
                                                                {isSubBarVisible && (
                                                                    <div
                                                                        className="absolute top-1/2 -translate-y-1/2 flex items-center z-10 opacity-50"
                                                                        style={{ left: `${subLeftPercent}%`, width: `${subWidthPercent}%`, minWidth: '8px', height: '0.5rem' }}
                                                                    >
                                                                        <div className="absolute inset-0 rounded-full bg-gray-400"></div>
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
    );
}