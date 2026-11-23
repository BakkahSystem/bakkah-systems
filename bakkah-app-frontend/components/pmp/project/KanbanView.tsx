'use client';

import React, { useState } from 'react';
import { Plus, LayoutList, Trash2 } from 'lucide-react';
import { getPriorityUI } from './TableView';
import { Task } from '@/types/pmp.types';
import { useProjectAssignees } from '@/hooks/pmp/useProjectAssignees';
import { KanbanSkeleton } from '@/components/pmp/shared/PmpSkeleton';

interface KanbanProps {
    tasks: Task[];
    allTasks: Task[];
    isLoading: boolean;
    onUpdate: (taskId: string, field: string, value: any) => void;
    onTaskClick: (task: Task) => void;
    statuses: string[];
    onAddStatus: (status: string) => void;
    onDeleteStatus?: (status: string) => void;
}

export default function KanbanView({ tasks, allTasks = [], isLoading, onUpdate, onTaskClick, statuses, onAddStatus, onDeleteStatus }: KanbanProps) {
    const [isAddingColumn, setIsAddingColumn] = useState(false);
    const [newColumnName, setNewColumnName] = useState('');

    const { members, teams } = useProjectAssignees(tasks?.[0]?.project_id);

    const baseStatuses = ['To Do', 'In Progress', 'Done'];

    if (isLoading) return <KanbanSkeleton />;

    const handleDragStart = (e: React.DragEvent, taskId: string) => e.dataTransfer.setData('taskId', taskId);
    const handleDragOver = (e: React.DragEvent) => e.preventDefault();
    const handleDrop = (e: React.DragEvent, newStatus: string) => {
        e.preventDefault();
        const taskId = e.dataTransfer.getData('taskId');
        if (taskId) {
            const task = tasks.find((t) => t.id === taskId);
            if (task && task.status !== newStatus) onUpdate(taskId, 'status', newStatus);
        }
    };

    const handleSaveNewColumn = () => {
        if (newColumnName.trim()) {
            onAddStatus(newColumnName.trim());
            setNewColumnName('');
            setIsAddingColumn(false);
        }
    };

    const getInitials = (name: string) => name?.substring(0, 2).toUpperCase() || 'UN';
    const getColor = (id: string) => {
        const colors = [
            'bg-purple-500/25 text-purple-300 border-purple-400/30',
            'bg-sky-500/25 text-sky-300 border-sky-400/30',
            'bg-emerald-500/25 text-emerald-300 border-emerald-400/30',
            'bg-amber-500/25 text-amber-300 border-amber-400/30',
            'bg-rose-500/25 text-rose-300 border-rose-400/30'
        ];
        return colors[(id?.charCodeAt(0) || 0) % colors.length];
    };

    return (
        <div className="flex gap-5 overflow-x-auto pb-4 hide-scrollbar min-h-[500px] animate-fade-in-up items-start">
            {statuses.map((column: string) => {
                const columnTasks = tasks.filter((t) => t.status === column);
                const isCustomColumn = !baseStatuses.includes(column);

                return (
                    <div
                        key={column}
                        className="flex-1 min-w-[310px] bg-[#0E1422] rounded-3xl p-4 border border-white/[0.07] flex flex-col transition-colors hover:border-white/[0.12] group/column"
                        onDragOver={handleDragOver}
                        onDrop={(e) => handleDrop(e, column)}
                    >
                        <div className="flex items-center justify-between mb-4 px-2">
                            <h3 className="font-black text-slate-200 text-xs uppercase tracking-widest">{column}</h3>
                            <div className="flex items-center gap-2">
                                {isCustomColumn && columnTasks.length === 0 && onDeleteStatus && (
                                    <button
                                        onClick={() => onDeleteStatus(column)}
                                        className="opacity-0 group-hover/column:opacity-100 p-1.5 text-slate-500 hover:text-[#F43F5E] hover:bg-[#B03052]/15 rounded-lg transition-all"
                                        title="Delete Section"
                                    >
                                        <Trash2 size={14} strokeWidth={2.5} />
                                    </button>
                                )}
                                <span className="bg-white/[0.06] text-slate-300 text-xs font-bold px-2.5 py-0.5 rounded-full border border-white/[0.08]">
                                    {columnTasks.length}
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-col gap-3 flex-1">
                            {columnTasks.map((task) => {
                                const assignee = members.find((m: any) => m.user_id === task.assignee_id);
                                const team = teams.find((t: any) => t.id === task.team_id);

                                const subtasks = allTasks.filter(t => t.parent_task_id === task.id);
                                const completedSubtasks = subtasks.filter(t => t.status === 'Done').length;
                                const progressPercent = subtasks.length > 0 ? Math.round((completedSubtasks / subtasks.length) * 100) : 0;

                                return (
                                    <div
                                        key={task.id}
                                        draggable
                                        onDragStart={(e) => handleDragStart(e, task.id)}
                                        onClick={() => onTaskClick(task)}
                                        className="bg-[#131C2E] p-4 rounded-2xl border border-white/[0.08] hover:border-[#38BDF8]/40 hover:bg-[#172238] transition-all cursor-grab active:cursor-grabbing group shadow-md"
                                    >
                                        <h4 className="font-bold text-sm text-slate-100 group-hover:text-[#38BDF8] transition-colors mb-3 line-clamp-2 leading-relaxed">
                                            {task.title}
                                        </h4>

                                        {subtasks.length > 0 && (
                                            <div className="mb-3.5">
                                                <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 mb-1.5">
                                                    <span className="flex items-center gap-1"><LayoutList size={12} /> {completedSubtasks}/{subtasks.length} Subtasks</span>
                                                    <span className="text-[#38BDF8]">{progressPercent}%</span>
                                                </div>
                                                <div className="w-full h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                                                    <div className="h-full bg-gradient-to-r from-[#1E5A7A] to-[#38BDF8] rounded-full transition-all duration-500" style={{ width: `${progressPercent}%` }} />
                                                </div>
                                            </div>
                                        )}

                                        <div className="flex items-center justify-between pt-3 border-t border-white/[0.06]">
                                            <div className="flex items-center gap-2">
                                                {getPriorityUI(task.priority)}

                                                {task.team_id && team ? (
                                                    <div className="w-7 h-7 rounded-md bg-[#1E5A7A]/30 text-[#38BDF8] flex items-center justify-center text-[10px] font-black border border-[#38BDF8]/30" title={team.name}>
                                                        {getInitials(team.name)}
                                                    </div>
                                                ) : task.assignee_id && assignee ? (
                                                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black border ${getColor(assignee.user_id)}`} title={assignee.name}>
                                                        {getInitials(assignee.name)}
                                                    </div>
                                                ) : null}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                            {columnTasks.length === 0 && (
                                <div className="flex-1 border-2 border-dashed border-white/[0.08] rounded-2xl flex items-center justify-center p-6 text-slate-500 text-xs font-bold bg-white/[0.01]">
                                    Drop tasks here
                                </div>
                            )}
                        </div>
                    </div>
                );
            })}

            {isAddingColumn ? (
                <div className="min-w-[310px] bg-[#131C2E] rounded-3xl p-5 border border-[#38BDF8]/40 shadow-xl flex flex-col justify-center animate-fade-in-up">
                    <input
                        autoFocus
                        value={newColumnName}
                        onChange={(e) => setNewColumnName(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') handleSaveNewColumn(); }}
                        className="w-full bg-[#0B0F1A] border border-white/[0.1] rounded-xl px-4 py-3 text-sm font-bold text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#38BDF8] mb-3"
                        placeholder="Status name (e.g. Testing)"
                    />
                    <div className="flex gap-2">
                        <button onClick={handleSaveNewColumn} className="flex-1 bg-[#1E5A7A] hover:bg-[#2A6B8F] text-white text-xs font-bold py-2.5 rounded-xl transition-colors">Save</button>
                        <button onClick={() => setIsAddingColumn(false)} className="flex-1 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-slate-300 text-xs font-bold py-2.5 rounded-xl transition-colors">Cancel</button>
                    </div>
                </div>
            ) : (
                <div
                    onClick={() => setIsAddingColumn(true)}
                    className="min-w-[310px] bg-[#0E1422]/60 hover:bg-[#131C2E] rounded-3xl p-5 border-2 border-dashed border-white/[0.1] flex flex-col items-center justify-center cursor-pointer transition-all hover:border-[#38BDF8]/40 group min-h-[150px]"
                >
                    <div className="w-10 h-10 rounded-full bg-white/[0.05] border border-white/[0.1] flex items-center justify-center text-slate-400 group-hover:text-[#38BDF8] group-hover:bg-[#1E5A7A]/25 transition-all mb-2">
                        <Plus size={20} strokeWidth={2.5} />
                    </div>
                    <span className="text-sm font-bold text-slate-400 group-hover:text-[#38BDF8] transition-colors">Add Section</span>
                </div>
            )}
        </div>
    );
}