'use client';

import React, { useState } from 'react';
import { Loader2, Plus, CornerDownRight } from 'lucide-react';
import { Task } from '@/types/pmp.types';
import { useProjectAssignees } from '@/hooks/pmp/useProjectAssignees';
import TaskRow, { getStatusUI, getPriorityUI } from '@/components/pmp/shared/TaskRow';
import { TableSkeleton } from '@/components/pmp/shared/PmpSkeleton';

export { getStatusUI, getPriorityUI };

export default function TableView({ tasks, allTasks = [], isLoading, onUpdate, onCreate, onCreateSubtask, isCreating, onTaskClick, statuses }: any) {
    const [newTaskTitle, setNewTaskTitle] = useState('');
    const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
    const [newSubtaskTitles, setNewSubtaskTitles] = useState<Record<string, string>>({});

    const { members, teams } = useProjectAssignees(tasks?.[0]?.project_id);

    const toggleRow = (taskId: string) => setExpandedRows(prev => ({ ...prev, [taskId]: !prev[taskId] }));

    return (
        <div className="bg-[#111827] rounded-3xl border border-white/[0.08] shadow-xl animate-fade-in-up pb-2 overflow-visible">
            <div className="grid grid-cols-12 gap-4 px-6 py-4 border-b border-white/[0.08] bg-[#131C2E] text-[11px] font-extrabold text-slate-400 uppercase tracking-widest rounded-t-3xl">
                <div className="col-span-5 md:col-span-5">Task Name</div>
                <div className="col-span-2 md:col-span-2">Assignee</div>
                <div className="col-span-3 md:col-span-2">Status</div>
                <div className="col-span-2 md:col-span-2">Priority</div>
                <div className="hidden md:block col-span-1">Added On</div>
            </div>

            {isLoading ? (
                <TableSkeleton />
            ) : (
                <div className="flex flex-col">
                    {tasks.map((task: Task) => {
                        const subtasks = allTasks.filter((t: Task) => t.parent_task_id === task.id);
                        return (
                            <React.Fragment key={task.id}>
                                <TaskRow
                                    task={task}
                                    hasSubtasks={subtasks.length > 0}
                                    isExpanded={expandedRows[task.id]}
                                    onToggleExpand={() => toggleRow(task.id)}
                                    onUpdate={onUpdate}
                                    onClick={() => onTaskClick(task)}
                                    statuses={statuses}
                                    members={members}
                                    teams={teams}
                                    isProjectView={true}
                                />

                                {expandedRows[task.id] && (
                                    <div className="bg-[#0B0F1A]/50 animate-fade-in-up border-b border-white/[0.06]">
                                        {subtasks.map((subtask: Task) => (
                                            <TaskRow
                                                key={subtask.id}
                                                task={subtask}
                                                isSubtask={true}
                                                onUpdate={onUpdate}
                                                onClick={() => onTaskClick(subtask)}
                                                statuses={statuses}
                                                members={members}
                                                teams={teams}
                                                isProjectView={true}
                                            />
                                        ))}
                                        <form
                                            onSubmit={(e) => {
                                                e.preventDefault();
                                                if (newSubtaskTitles[task.id] && onCreateSubtask) {
                                                    onCreateSubtask(task.id, newSubtaskTitles[task.id]);
                                                    setNewSubtaskTitles({ ...newSubtaskTitles, [task.id]: '' });
                                                }
                                            }}
                                            className="grid grid-cols-12 gap-4 px-6 py-2.5 items-center group"
                                        >
                                            <div className="col-span-12 flex items-center gap-2 pl-[32px]">
                                                <CornerDownRight size={14} className="text-[#38BDF8]/60 shrink-0" />
                                                <input
                                                    type="text"
                                                    value={newSubtaskTitles[task.id] || ''}
                                                    onChange={e => setNewSubtaskTitles({ ...newSubtaskTitles, [task.id]: e.target.value })}
                                                    placeholder="Add subtask... (Press Enter)"
                                                    className="text-xs font-bold text-[#38BDF8] bg-transparent border-none outline-none focus:ring-0 w-full placeholder-slate-600"
                                                />
                                            </div>
                                        </form>
                                    </div>
                                )}
                            </React.Fragment>
                        );
                    })}

                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            if (newTaskTitle.trim()) {
                                onCreate(newTaskTitle);
                                setNewTaskTitle('');
                            }
                        }}
                        className="grid grid-cols-12 gap-4 px-6 py-4 items-center hover:bg-white/[0.03] transition-colors group mt-1 rounded-b-3xl"
                    >
                        <div className="col-span-12 flex items-center gap-3 pl-2">
                            {isCreating ? <Loader2 className="w-4 h-4 text-[#38BDF8] animate-spin shrink-0" /> : <Plus className="w-4 h-4 text-slate-500 group-focus-within:text-[#38BDF8] shrink-0" />}
                            <input
                                type="text"
                                value={newTaskTitle}
                                onChange={(e) => setNewTaskTitle(e.target.value)}
                                placeholder="Add new main task... (Press Enter)"
                                className="w-full bg-transparent border-none text-sm font-bold text-slate-200 focus:outline-none focus:ring-0 placeholder-slate-500"
                                disabled={isCreating}
                            />
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}