'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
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
    useEffect(() => {
        if (!isOpen) return;
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [isOpen, onClose]);

    if (!isOpen || !task) return null;

    const currentProject = project || (projects ? projects.find(p => p.id === task.project_id) : null);
    const projectStartDate = currentProject?.start_date;
    const projectDueDate = currentProject?.due_date;

    const subtasks = allTasks.filter(t => t.parent_task_id === task.id);

    return (
        <div className="fixed inset-0 z-50 flex justify-end">
            <div className="fixed inset-0 bg-black/65 backdrop-blur-sm transition-opacity" onClick={onClose} />

            <div className="relative w-full max-w-md bg-[#0E1422] h-full shadow-2xl shadow-black/80 flex flex-col z-10 animate-slide-in-right border-l border-white/[0.08]">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-[#131C2E]">
                    <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#38BDF8] shadow-[0_0_8px_#38BDF8]" />
                        <h2 className="text-xs font-black text-slate-200 uppercase tracking-widest">Task Details</h2>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 text-slate-400 hover:text-[#F43F5E] hover:bg-[#B03052]/15 rounded-xl transition-colors"
                    >
                        <X size={18} strokeWidth={2.5} />
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-6 space-y-8">
                    {/* Task Title */}
                    <div>
                        <input
                            type="text"
                            defaultValue={task.title}
                            onBlur={(e) => {
                                const newTitle = e.target.value.trim();
                                if (newTitle !== '' && newTitle !== task.title) {
                                    onUpdate(task.id, 'title', newTitle);
                                }
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') e.currentTarget.blur();
                            }}
                            className="text-2xl font-black text-slate-100 bg-transparent border border-transparent hover:border-white/[0.1] focus:bg-[#131C2E] focus:border-[#38BDF8] focus:ring-4 focus:ring-[#38BDF8]/10 rounded-xl px-3 py-1.5 -ml-3 w-full transition-all outline-none"
                        />
                    </div>

                    <TaskProperties
                        task={task}
                        allTasks={allTasks}
                        statuses={statuses}
                        onUpdate={onUpdate}
                        projectStartDate={projectStartDate}
                        projectDueDate={projectDueDate}
                    />

                    <TaskDescription taskId={task.id} initialDescription={task.description || ''} onUpdate={onUpdate} />

                    <TaskSubtasks
                        task={task}
                        subtasks={subtasks}
                        onSubtaskCreated={refreshTasks}
                        onUpdateSubtask={(subId, status) => onUpdate(subId, 'status', status)}
                    />

                    <TaskAttachments taskId={task.id} />

                    <TaskComments taskId={task.id} />

                    <TaskActivityLog key={task.id} taskId={task.id} />

                    <TaskDeleteZone taskId={task.id} onDelete={onDelete} onClose={onClose} />
                </div>
            </div>
        </div>
    );
}