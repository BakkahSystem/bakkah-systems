'use client';

import React, { useEffect, useState } from 'react';
import { X, ArrowLeft, CalendarDays, Calculator, MailPlus } from 'lucide-react';
import { Task } from '@/types/pmp.types';

import TaskProperties from './TaskProperties';
import TaskDescription from './TaskDescription';
import TaskSubtasks from './TaskSubtasks';
import TaskAttachments from './TaskAttachments';
import TaskComments from './TaskComments';
import TaskActivityLog from './TaskActivityLog';
import TaskDeleteZone from './TaskDeleteZone';

interface Props {
    task: Task | null;
    isOpen: boolean;
    onClose: () => void;
    onUpdate: (taskId: string, field: string, value: any) => Promise<void>;
    onDelete: (taskId: string) => void;
    statuses: string[];
    allTasks: Task[];
    refreshTasks: () => void;
    project?: any;
    projects?: any[];
    onInviteTask?: (payload: { type: 'task'; id: string; reference: string }) => void;
}

function computeDurationDays(item: Task, childTasks: Task[]): number {
    if (item.is_milestone) return 0;

    if (item.start_date && item.due_date) {
        const start = new Date(item.start_date);
        const end = new Date(item.due_date);
        if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
            start.setHours(0, 0, 0, 0);
            end.setHours(0, 0, 0, 0);
            return Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);
        }
    }

    if (childTasks.length > 0) {
        const subTotal = childTasks.reduce((sum, s) => sum + computeDurationDays(s, []), 0);
        if (subTotal > 0) return Number(subTotal.toFixed(1));
    }

    return 1;
}

export default function TaskDetailsSidebar({
    task,
    isOpen,
    onClose,
    onUpdate,
    onDelete,
    statuses,
    allTasks,
    refreshTasks,
    project,
    projects,
    onInviteTask,
}: Props) {
    const [activeTask, setActiveTask] = useState<Task | null>(task);
    const [daysInput, setDaysInput] = useState<string>('1');

    useEffect(() => {
        setActiveTask(task);
    }, [task]);

    useEffect(() => {
        if (!activeTask) return;
        const latest = allTasks.find(t => t.id === activeTask.id);
        if (latest) {
            setActiveTask(latest);
        }
    }, [allTasks, activeTask?.id]);

    const currentItem = activeTask || task;
    const subtasks = currentItem ? allTasks.filter(t => t.parent_task_id === currentItem.id) : [];

    useEffect(() => {
        if (!currentItem) return;
        const existingHours = Number((currentItem as any).estimated_hours);
        if (!Number.isNaN(existingHours) && (currentItem as any).estimated_hours !== null && (currentItem as any).estimated_hours !== undefined) {
            setDaysInput(String(Number((existingHours / 8).toFixed(1))));
        } else {
            setDaysInput(String(computeDurationDays(currentItem, subtasks)));
        }
    }, [currentItem?.id, (currentItem as any)?.estimated_hours, currentItem?.start_date, currentItem?.due_date, currentItem?.is_milestone]);

    useEffect(() => {
        if (!isOpen) return;
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [isOpen, onClose]);

    if (!isOpen || !currentItem) return null;

    const isSubtask = Boolean(currentItem.parent_task_id);
    const parentTask = isSubtask ? allTasks.find(t => t.id === currentItem.parent_task_id) : null;

    const currentProject = project || (projects ? projects.find(p => p.id === currentItem.project_id) : null);
    const projectStartDate = currentProject?.start_date;
    const projectDueDate = currentProject?.due_date;

    const commitDurationDays = async (rawVal: string) => {
        const trimmed = rawVal.trim();
        const parsed = trimmed === '' ? computeDurationDays(currentItem, subtasks) : Number(trimmed);
        if (Number.isNaN(parsed) || parsed < 0) {
            const fallback = computeDurationDays(currentItem, subtasks);
            setDaysInput(String(fallback));
            return;
        }
        const normalizedDays = Number(parsed.toFixed(1));
        const hoursVal = Number((normalizedDays * 8).toFixed(2));
        setDaysInput(String(normalizedDays));
        if (Number((currentItem as any).estimated_hours ?? NaN) !== hoursVal) {
            await onUpdate(currentItem.id, 'estimated_hours', hoursVal);
        }
    };

    const handleAutoCalculateDays = async () => {
        const calculatedDays = computeDurationDays(currentItem, subtasks);
        const hoursVal = Number((calculatedDays * 8).toFixed(2));
        setDaysInput(String(calculatedDays));
        await onUpdate(currentItem.id, 'estimated_hours', hoursVal);
    };

    return (
        <div className="fixed inset-0 z-50 flex justify-end">
            <div className="fixed inset-0 bg-black/65 backdrop-blur-sm transition-opacity" onClick={onClose} />

            <div className="relative w-full max-w-md bg-[#0E1422] h-full shadow-2xl shadow-black/80 flex flex-col z-10 animate-slide-in-right border-l border-white/[0.08]">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-[#131C2E]">
                    <div className="flex items-center gap-2 min-w-0">
                        {isSubtask && parentTask && (
                            <button
                                type="button"
                                onClick={() => setActiveTask(parentTask)}
                                className="p-1.5 text-slate-400 hover:text-[#38BDF8] hover:bg-white/[0.06] rounded-lg transition-colors shrink-0 cursor-pointer"
                                title={`Back to ${parentTask.title}`}
                            >
                                <ArrowLeft size={15} />
                            </button>
                        )}
                        <span className="w-2 h-2 rounded-full bg-[#38BDF8] shadow-[0_0_8px_#38BDF8] shrink-0" />
                        <h2 className="text-xs font-black text-slate-200 uppercase tracking-widest truncate">
                            {isSubtask ? 'Subtask Details' : 'Task / Phase Details'}
                        </h2>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                        {onInviteTask && (
                            <button
                                type="button"
                                onClick={() =>
                                    onInviteTask({
                                        type: 'task',
                                        id: currentItem.id,
                                        reference: currentItem.title,
                                    })
                                }
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold text-[#38BDF8] bg-[#38BDF8]/10 hover:bg-[#38BDF8]/20 border border-[#38BDF8]/25 rounded-xl transition-colors cursor-pointer"
                                title="Invite task members to a meeting"
                            >
                                <MailPlus size={13} />
                                <span>Invite</span>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            className="p-2 text-slate-400 hover:text-[#F43F5E] hover:bg-[#B03052]/15 rounded-xl transition-colors cursor-pointer"
                        >
                            <X size={18} strokeWidth={2.5} />
                        </button>
                    </div>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-6 space-y-8">
                    {isSubtask && parentTask && (
                        <div className="text-[11px] font-bold text-slate-400 bg-[#131C2E]/60 px-3.5 py-2 rounded-xl border border-white/[0.06]">
                            Parent Task: <span className="text-[#38BDF8]">{parentTask.title}</span>
                        </div>
                    )}

                    {/* Title */}
                    <div>
                        <input
                            key={currentItem.id}
                            type="text"
                            defaultValue={currentItem.title}
                            onBlur={(e) => {
                                const newTitle = e.target.value.trim();
                                if (newTitle !== '' && newTitle !== currentItem.title) {
                                    onUpdate(currentItem.id, 'title', newTitle);
                                }
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') e.currentTarget.blur();
                            }}
                            className="text-2xl font-black text-slate-100 bg-transparent border border-transparent hover:border-white/[0.1] focus:bg-[#131C2E] focus:border-[#38BDF8] focus:ring-4 focus:ring-[#38BDF8]/10 rounded-xl px-3 py-1.5 -ml-3 w-full transition-all outline-none"
                        />
                    </div>

                    {/* Execution properties specialized for Subtasks */}
                    {isSubtask && (
                        <TaskProperties
                            task={currentItem}
                            allTasks={allTasks}
                            statuses={statuses}
                            onUpdate={onUpdate}
                            projectStartDate={projectStartDate}
                            projectDueDate={projectDueDate}
                        />
                    )}

                    {/* Duration (Days) */}
                    <div className="bg-[#131C2E]/70 p-4 rounded-2xl border border-white/[0.08] space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                            <label
                                htmlFor={`duration-days-${currentItem.id}`}
                                className="flex items-center gap-1.5 text-[11px] font-black text-slate-400 uppercase tracking-wider"
                            >
                                <CalendarDays size={14} className="text-[#38BDF8]" />
                                Duration (Days)
                            </label>
                            <button
                                type="button"
                                onClick={handleAutoCalculateDays}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#38BDF8] hover:text-[#7DD3FC] px-2 py-1 rounded-lg bg-[#38BDF8]/10 border border-[#38BDF8]/20 transition-colors cursor-pointer"
                                title="Auto-calculate duration from dates or subtasks"
                            >
                                <Calculator size={12} />
                                Auto Calculate
                            </button>
                        </div>

                        <div className="flex items-center gap-2">
                            <input
                                id={`duration-days-${currentItem.id}`}
                                type="number"
                                step="0.5"
                                min="0"
                                value={daysInput}
                                onChange={(e) => setDaysInput(e.target.value)}
                                onBlur={(e) => commitDurationDays(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') e.currentTarget.blur();
                                }}
                                className="w-full bg-[#0B0F1A] border border-white/[0.1] focus:border-[#38BDF8] rounded-xl px-3.5 py-2 text-sm font-bold text-slate-100 outline-none"
                            />
                            <span className="text-xs font-bold text-slate-400 shrink-0">days</span>
                        </div>
                    </div>

                    <TaskDescription
                        key={`desc-${currentItem.id}`}
                        taskId={currentItem.id}
                        initialDescription={currentItem.description || ''}
                        onUpdate={onUpdate}
                    />

                    {!isSubtask && (
                        <TaskSubtasks
                            task={currentItem}
                            subtasks={subtasks}
                            onSubtaskCreated={refreshTasks}
                            onUpdateSubtask={(subId, status) => onUpdate(subId, 'status', status)}
                            onSelectSubtask={(sub) => setActiveTask(sub)}
                        />
                    )}

                    <TaskAttachments taskId={currentItem.id} />

                    <TaskComments taskId={currentItem.id} />

                    <TaskActivityLog key={`act-${currentItem.id}`} taskId={currentItem.id} />

                    <TaskDeleteZone taskId={currentItem.id} onDelete={onDelete} onClose={onClose} />
                </div>
            </div>
        </div>
    );
}