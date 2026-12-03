'use client';

import React, { useEffect, useState } from 'react';
import { X, ArrowLeft } from 'lucide-react';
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
}

export default function TaskDetailsSidebar({ task, isOpen, onClose, onUpdate, onDelete, statuses, allTasks, refreshTasks, project, projects }: Props) {
    const [activeTask, setActiveTask] = useState<Task | null>(task);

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

    useEffect(() => {
        if (!isOpen) return;
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [isOpen, onClose]);

    const currentItem = activeTask || task;
    if (!isOpen || !currentItem) return null;

    const isSubtask = Boolean(currentItem.parent_task_id);
    const parentTask = isSubtask ? allTasks.find(t => t.id === currentItem.parent_task_id) : null;

    const currentProject = project || (projects ? projects.find(p => p.id === currentItem.project_id) : null);
    const projectStartDate = currentProject?.start_date;
    const projectDueDate = currentProject?.due_date;

    const subtasks = allTasks.filter(t => t.parent_task_id === currentItem.id);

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
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-2 text-slate-400 hover:text-[#F43F5E] hover:bg-[#B03052]/15 rounded-xl transition-colors cursor-pointer"
                    >
                        <X size={18} strokeWidth={2.5} />
                    </button>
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