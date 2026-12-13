'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Loader2, Plus, CornerDownRight, Trash2 } from 'lucide-react';
import { Task } from '@/types/pmp.types';
import { useProjectAssignees } from '@/hooks/pmp/useProjectAssignees';
import TaskRow, { getStatusUI, getPriorityUI } from '@/components/pmp/shared/TaskRow';
import { TableSkeleton } from '@/components/pmp/shared/PmpSkeleton';
import ConfirmModal from '@/components/ui/ConfirmModal';

export { getStatusUI, getPriorityUI };

const sortByCreatedAsc = (a: Task, b: Task) => {
    const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
    const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
    return aTime - bTime;
};

export default function TableView({
    tasks,
    allTasks = [],
    isLoading,
    onUpdate,
    onDelete,
    onCreate,
    onCreateSubtask,
    isCreating,
    onTaskClick,
    statuses
}: any) {
    const [newTaskTitle, setNewTaskTitle] = useState('');
    const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
    const [isExpandedLoaded, setIsExpandedLoaded] = useState(false);
    const [newSubtaskTitles, setNewSubtaskTitles] = useState<Record<string, string>>({});
    const [itemToDelete, setItemToDelete] = useState<{ item: Task; isSubtask: boolean } | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const projectId = tasks?.[0]?.project_id || allTasks?.[0]?.project_id;
    const storageKey = projectId ? `pmp_project_table_expanded_${projectId}` : 'pmp_project_table_expanded_default';

    const { members, teams } = useProjectAssignees(projectId);

    useEffect(() => {
        try {
            const saved = localStorage.getItem(storageKey);
            if (saved) {
                setExpandedRows(JSON.parse(saved));
            } else {
                setExpandedRows({});
            }
        } catch {
            setExpandedRows({});
        } finally {
            setIsExpandedLoaded(true);
        }
    }, [storageKey]);

    const toggleRow = (taskId: string) => {
        setExpandedRows(prev => {
            const next = { ...prev, [taskId]: !prev[taskId] };
            try {
                localStorage.setItem(storageKey, JSON.stringify(next));
            } catch {
                // ignore storage errors
            }
            return next;
        });
    };

    const sortedTasks = useMemo(() => {
        return [...(tasks || [])].sort(sortByCreatedAsc);
    }, [tasks]);

    const handleConfirmDelete = async () => {
        if (!itemToDelete || !onDelete) return;
        setIsDeleting(true);
        try {
            await onDelete(itemToDelete.item.id);
            setItemToDelete(null);
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <>
            <div className="bg-[#111827] rounded-3xl border border-white/[0.08] shadow-xl animate-fade-in-up pb-2 overflow-visible">
                <div className="grid grid-cols-12 gap-4 px-6 py-4 border-b border-white/[0.08] bg-[#131C2E] text-[11px] font-extrabold text-slate-400 uppercase tracking-widest rounded-t-3xl">
                    <div className="col-span-5 md:col-span-5">Task Name</div>
                    <div className="col-span-2 md:col-span-2">Assignee</div>
                    <div className="col-span-3 md:col-span-2">Status</div>
                    <div className="col-span-2 md:col-span-2">Priority</div>
                    <div className="hidden md:block col-span-1">Added On</div>
                </div>

                {isLoading || !isExpandedLoaded ? (
                    <TableSkeleton />
                ) : (
                    <div className="flex flex-col">
                        {sortedTasks.map((task: Task, taskIdx: number) => {
                            const subtasks = (allTasks || [])
                                .filter((t: Task) => t.parent_task_id === task.id)
                                .sort(sortByCreatedAsc);

                            const rowKey = task.id || `task-${taskIdx}`;

                            return (
                                <React.Fragment key={rowKey}>
                                    <TaskRow
                                        task={task}
                                        hasSubtasks={true}
                                        isExpanded={!!expandedRows[task.id]}
                                        onToggleExpand={() => toggleRow(task.id)}
                                        onUpdate={onUpdate}
                                        onDelete={onDelete ? (t: Task) => setItemToDelete({ item: t, isSubtask: false }) : undefined}
                                        onClick={() => onTaskClick(task)}
                                        statuses={statuses}
                                        members={members}
                                        teams={teams}
                                        isProjectView={true}
                                    />

                                    {expandedRows[task.id] && (
                                        <div className="bg-[#0B0F1A]/50 animate-fade-in-up border-b border-white/[0.06]">
                                            {subtasks.map((subtask: Task, subIdx: number) => (
                                                <TaskRow
                                                    key={subtask.id || `${rowKey}-sub-${subIdx}`}
                                                    task={subtask}
                                                    hasSubtasks={false}
                                                    isExpanded={false}
                                                    onUpdate={onUpdate}
                                                    onDelete={onDelete ? (t: Task) => setItemToDelete({ item: t, isSubtask: true }) : undefined}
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
                                                    if (newSubtaskTitles[task.id]?.trim() && onCreateSubtask) {
                                                        onCreateSubtask(task.id, newSubtaskTitles[task.id].trim());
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
                                    onCreate(newTaskTitle.trim());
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

            <ConfirmModal
                isOpen={!!itemToDelete}
                onClose={() => !isDeleting && setItemToDelete(null)}
                onConfirm={handleConfirmDelete}
                title={itemToDelete?.isSubtask ? 'Delete Subtask?' : 'Delete Task?'}
                description={
                    <>
                        Are you sure you want to delete{' '}
                        <span className="font-bold text-slate-100">{itemToDelete?.item.title}</span>?
                        This action cannot be undone.
                    </>
                }
                confirmText="Yes, Delete"
                variant="danger"
                icon={<Trash2 size={24} strokeWidth={1.75} />}
                isLoading={isDeleting}
            />
        </>
    );
}