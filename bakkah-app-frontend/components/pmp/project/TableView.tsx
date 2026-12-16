'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Loader2, Plus, CornerDownRight, Trash2, FileSpreadsheet, CalendarDays } from 'lucide-react';
import { Task } from '@/types/pmp.types';
import { useProjectAssignees } from '@/hooks/pmp/useProjectAssignees';
import TaskRow, { getStatusUI, getPriorityUI } from '@/components/pmp/shared/TaskRow';
import { TableSkeleton } from '@/components/pmp/shared/PmpSkeleton';
import ConfirmModal from '@/components/ui/ConfirmModal';
import ExcelImportModal from '@/components/pmp/excel-import/ExcelImportModal';

export { getStatusUI, getPriorityUI };

const sortByCreatedAsc = (a: Task, b: Task) => {
    const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
    const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
    return aTime - bTime;
};

function getDurationDays(task: Task, subtasks: Task[] = []): number {
    if (task.is_milestone) return 0;

    if (task.start_date && task.due_date) {
        const start = new Date(task.start_date);
        const end = new Date(task.due_date);
        if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
            start.setHours(0, 0, 0, 0);
            end.setHours(0, 0, 0, 0);
            return Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);
        }
    }

    const hrs = Number((task as any).estimated_hours);
    if (!Number.isNaN(hrs) && hrs > 0) {
        return Number((hrs / 8).toFixed(1));
    }

    if (subtasks.length > 0) {
        const subDays = subtasks.reduce((sum, s) => sum + getDurationDays(s, []), 0);
        if (subDays > 0) return Number(subDays.toFixed(1));
    }

    return 1;
}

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
    statuses,
    onRefresh,
    projectId: propProjectId,
}: any) {
    const [newTaskTitle, setNewTaskTitle] = useState('');
    const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
    const [isExpandedLoaded, setIsExpandedLoaded] = useState(false);
    const [newSubtaskTitles, setNewSubtaskTitles] = useState<Record<string, string>>({});
    const [itemToDelete, setItemToDelete] = useState<{ item: Task; isSubtask: boolean } | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);

    const projectId =
        propProjectId || tasks?.[0]?.project_id || allTasks?.[0]?.project_id;
    const storageKey = projectId
        ? `pmp_project_table_expanded_${projectId}`
        : 'pmp_project_table_expanded_default';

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

    const totalProjectDays = useMemo(() => {
        const list = Array.isArray(allTasks) && allTasks.length > 0 ? allTasks : sortedTasks;
        const mains = list.filter((t: Task) => !t.parent_task_id);
        return Number(
            mains
                .reduce((acc: number, m: Task) => {
                    const subs = list.filter((s: Task) => s.parent_task_id === m.id);
                    return acc + getDurationDays(m, subs);
                }, 0)
                .toFixed(1)
        );
    }, [allTasks, sortedTasks]);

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
            <div className="bg-[#111827] rounded-3xl border border-white/[0.08] shadow-xl animate-fade-in-up pb-2 overflow-x-auto">
                <div className="min-w-[860px]">
                    {/* Table Header */}
                    <div className="grid grid-cols-12 gap-4 px-6 py-4 border-b border-white/[0.08] bg-[#131C2E] text-[11px] font-extrabold text-slate-400 uppercase tracking-widest rounded-t-3xl items-center">
                        <div className="col-span-4">Task Name</div>
                        <div className="col-span-2">Assignee</div>
                        <div className="col-span-2">Status</div>
                        <div className="col-span-2">Priority</div>
                        <div className="col-span-2 flex items-center justify-between gap-4 pr-11 whitespace-nowrap">
                            <span>Added On</span>
                            <span>Duration</span>
                        </div>
                    </div>

                    {isLoading || !isExpandedLoaded ? (
                        <TableSkeleton />
                    ) : (
                        <div className="flex flex-col">
                            {sortedTasks.map((task: Task) => {
                                const subtasks = allTasks
                                    .filter((t: Task) => t.parent_task_id === task.id)
                                    .sort(sortByCreatedAsc);
                                const taskDays = getDurationDays(task, subtasks);

                                return (
                                    <React.Fragment key={task.id}>
                                        <TaskRow
                                            task={task}
                                            durationDays={taskDays}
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
                                                {subtasks.map((subtask: Task) => {
                                                    const subDays = getDurationDays(subtask, []);
                                                    return (
                                                        <TaskRow
                                                            key={subtask.id}
                                                            task={subtask}
                                                            durationDays={subDays}
                                                            isSubtask={true}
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
                                                    );
                                                })}
                                                <form
                                                    onSubmit={(e) => {
                                                        e.preventDefault();
                                                        if (newSubtaskTitles[task.id]?.trim() && onCreateSubtask) {
                                                            onCreateSubtask(task.id, newSubtaskTitles[task.id].trim());
                                                            setNewSubtaskTitles({ ...newSubtaskTitles, [task.id]: '' });
                                                        }
                                                    }}
                                                    className="flex items-center px-6 py-2.5 group"
                                                >
                                                    <div className="flex-1 flex items-center gap-2 pl-[32px]">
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

                            {/* Footer: Add New Task + Total Duration + Import Excel */}
                            <div className="flex items-center justify-between gap-4 px-6 py-4 hover:bg-white/[0.03] transition-colors group mt-1 rounded-b-3xl">
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        if (newTaskTitle.trim()) {
                                            onCreate(newTaskTitle.trim());
                                            setNewTaskTitle('');
                                        }
                                    }}
                                    className="flex-1 min-w-0 flex items-center gap-3 pl-2"
                                >
                                    {isCreating ? (
                                        <Loader2 className="w-4 h-4 text-[#38BDF8] animate-spin shrink-0" />
                                    ) : (
                                        <Plus className="w-4 h-4 text-slate-500 group-focus-within:text-[#38BDF8] shrink-0" />
                                    )}
                                    <input
                                        type="text"
                                        value={newTaskTitle}
                                        onChange={(e) => setNewTaskTitle(e.target.value)}
                                        placeholder="Add new main task... (Press Enter)"
                                        className="w-full bg-transparent border-none text-sm font-bold text-slate-200 focus:outline-none focus:ring-0 placeholder-slate-500"
                                        disabled={isCreating}
                                    />
                                </form>

                                <div className="flex items-center gap-4 shrink-0">
                                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-400 whitespace-nowrap">
                                        <CalendarDays size={13} className="text-[#38BDF8]" />
                                        Total: <span className="text-slate-200">{totalProjectDays}d</span>
                                    </span>

                                    <button
                                        type="button"
                                        onClick={() => setIsImportModalOpen(true)}
                                        disabled={!projectId}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#38BDF8] bg-[#38BDF8]/10 hover:bg-[#38BDF8]/20 border border-[#38BDF8]/25 transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
                                        title="Import tasks from Excel or CSV"
                                    >
                                        <FileSpreadsheet size={14} />
                                        <span>Import Excel</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <ExcelImportModal
                isOpen={isImportModalOpen}
                onClose={() => setIsImportModalOpen(false)}
                projectId={projectId}
                onImported={onRefresh}
            />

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