'use client';

import React, { useState } from 'react';
import { CheckSquare, Plus, Loader2, Circle, CheckCircle2, Trash2, SlidersHorizontal, Flag } from 'lucide-react';
import { PmpService } from '@/services/pmp.service';
import { Task } from '@/types/pmp.types';

interface Props {
    task: Task;
    subtasks: Task[];
    onSubtaskCreated: () => void;
    onUpdateSubtask: (subtaskId: string, status: string) => void;
    onSelectSubtask?: (subtask: Task) => void;
}

export default function TaskSubtasks({ task, subtasks, onSubtaskCreated, onUpdateSubtask, onSelectSubtask }: Props) {
    const [title, setTitle] = useState('');
    const [isCreating, setIsCreating] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    const handleCreateSubtask = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim()) return;

        setIsCreating(true);
        try {
            await PmpService.createSubtask({
                title: title.trim(),
                project_id: task.project_id,
                parent_task_id: task.id,
                status: 'To Do',
                priority: 'Medium'
            });
            setTitle('');
            onSubtaskCreated();
        } catch (error) {
            console.error("Error creating subtask:", error);
        } finally {
            setIsCreating(false);
        }
    };

    const handleRenameSubtask = async (subtaskId: string, newTitle: string) => {
        if (!newTitle.trim()) return;
        try {
            await PmpService.updateTask(subtaskId, { title: newTitle.trim() });
            onSubtaskCreated();
        } catch (error) {
            console.error("Error renaming subtask:", error);
        }
    };

    const handleDeleteSubtask = async (subtaskId: string) => {
        setDeletingId(subtaskId);
        try {
            await PmpService.deleteTask(subtaskId);
            onSubtaskCreated();
        } catch (error) {
            console.error("Error deleting subtask:", error);
        } finally {
            setDeletingId(null);
        }
    };

    const completedCount = subtasks.filter(s => s.status === 'Done').length;
    const progressPercent = subtasks.length > 0 ? Math.round((completedCount / subtasks.length) * 100) : 0;

    return (
        <div className="pt-6 border-t border-white/[0.08]">
            <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                    <CheckSquare size={16} className="text-[#38BDF8]" />
                    <h3 className="font-extrabold text-sm text-slate-200">Subtasks</h3>
                </div>
                <span className="text-xs font-bold text-slate-400">{completedCount} of {subtasks.length} ({progressPercent}%)</span>
            </div>

            {subtasks.length > 0 && (
                <div className="w-full h-1.5 bg-white/[0.06] rounded-full overflow-hidden mb-4">
                    <div className="h-full bg-gradient-to-r from-[#1E5A7A] to-[#38BDF8] rounded-full transition-all duration-500" style={{ width: `${progressPercent}%` }} />
                </div>
            )}

            <div className="space-y-2 mb-4">
                {subtasks.map((sub) => {
                    const isDone = sub.status === 'Done';
                    return (
                        <div key={sub.id} className="flex items-center justify-between p-2.5 bg-[#131C2E]/70 hover:bg-[#131C2E] rounded-xl border border-white/[0.07] transition-colors group">
                            <div className="flex items-center gap-2.5 flex-1 min-w-0">
                                <button
                                    type="button"
                                    onClick={() => onUpdateSubtask(sub.id, isDone ? 'To Do' : 'Done')}
                                    className="text-slate-500 hover:text-[#38BDF8] transition-colors shrink-0 cursor-pointer"
                                >
                                    {isDone ? <CheckCircle2 size={16} className="text-emerald-400" /> : <Circle size={16} />}
                                </button>

                                {sub.is_milestone && <Flag size={13} className="text-[#F43F5E] shrink-0" />}

                                <input
                                    type="text"
                                    defaultValue={sub.title}
                                    onBlur={(e) => {
                                        if (e.target.value !== sub.title) {
                                            handleRenameSubtask(sub.id, e.target.value);
                                        }
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') e.currentTarget.blur();
                                    }}
                                    className={`w-full bg-transparent border-none focus:ring-0 p-0 text-sm font-bold truncate outline-none ${
                                        isDone ? 'line-through text-slate-500' : 'text-slate-200 focus:text-[#38BDF8]'
                                    }`}
                                />
                            </div>

                            <div className="flex items-center gap-1 shrink-0 ml-2">
                                {onSelectSubtask && (
                                    <button
                                        type="button"
                                        onClick={() => onSelectSubtask(sub)}
                                        className="p-1.5 text-slate-400 hover:text-[#38BDF8] hover:bg-[#1E5A7A]/20 rounded-lg transition-all cursor-pointer"
                                        title="Subtask Properties & Details"
                                    >
                                        <SlidersHorizontal size={14} />
                                    </button>
                                )}

                                <button
                                    type="button"
                                    onClick={() => handleDeleteSubtask(sub.id)}
                                    disabled={deletingId === sub.id}
                                    className="opacity-0 group-hover:opacity-100 p-1.5 text-slate-500 hover:text-[#F43F5E] hover:bg-[#B03052]/15 rounded-lg transition-all cursor-pointer"
                                    title="Delete subtask"
                                >
                                    {deletingId === sub.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>

            <form onSubmit={handleCreateSubtask} className="flex items-center gap-2">
                <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Add a subtask..."
                    className="flex-1 px-3.5 py-2.5 bg-[#0B0F1A] border border-white/[0.1] rounded-xl text-xs font-bold text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#38BDF8] transition-all"
                />
                <button
                    type="submit"
                    disabled={!title.trim() || isCreating}
                    className="p-2.5 bg-[#1E5A7A] hover:bg-[#2A6B8F] disabled:bg-white/[0.06] disabled:text-slate-500 text-white rounded-xl transition-colors cursor-pointer"
                >
                    {isCreating ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                </button>
            </form>
        </div>
    );
}