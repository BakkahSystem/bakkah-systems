'use client';

import React, { useState } from 'react';
import { CheckCircle2, Loader2, Circle, AlertCircle, ArrowUpCircle, ChevronRight, ChevronDown, CornerDownRight, Trash2 } from 'lucide-react';

export const getStatusUI = (status: string) => {
    switch (status) {
        case 'Done':
            return (
                <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 w-fit transition-colors">
                    <CheckCircle2 size={13} /> {status}
                </span>
            );
        case 'In Progress':
            return (
                <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#1E5A7A]/30 text-[#38BDF8] border border-[#38BDF8]/30 w-fit transition-colors">
                    <Loader2 size={13} className="animate-spin" /> {status}
                </span>
            );
        case 'To Do':
            return (
                <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-500/15 text-slate-300 border border-slate-500/25 w-fit transition-colors">
                    <Circle size={13} /> {status}
                </span>
            );
        default:
            return (
                <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-purple-500/15 text-purple-300 border border-purple-500/25 w-fit transition-colors">
                    <Circle size={13} /> {status}
                </span>
            );
    }
};

export const getPriorityUI = (priority: string) => {
    switch (priority) {
        case 'High':
            return (
                <span className="flex items-center gap-1 text-xs font-bold text-[#F43F5E] bg-[#B03052]/20 px-2.5 py-1 rounded-lg border border-[#B03052]/30 w-fit">
                    <AlertCircle size={13} /> High
                </span>
            );
        case 'Low':
            return (
                <span className="flex items-center gap-1 text-xs font-bold text-slate-400 bg-white/[0.05] px-2.5 py-1 rounded-lg border border-white/[0.08] w-fit">
                    <ArrowUpCircle size={13} className="rotate-180" /> Low
                </span>
            );
        default:
            return (
                <span className="flex items-center gap-1 text-xs font-bold text-amber-400 bg-amber-500/15 px-2.5 py-1 rounded-lg border border-amber-500/25 w-fit">
                    <ArrowUpCircle size={13} /> Medium
                </span>
            );
    }
};

const TaskRow = React.memo(function TaskRow({
    task,
    durationDays = 0,
    isSubtask = false,
    hasSubtasks = false,
    isExpanded = false,
    onToggleExpand,
    onUpdate,
    onDelete,
    onClick,
    statuses,
    members = [],
    teams = [],
    isProjectView = false
}: any) {
    const [isStatusOpen, setIsStatusOpen] = useState(false);
    const [isPriorityOpen, setIsPriorityOpen] = useState(false);

    const zIndex = isStatusOpen || isPriorityOpen ? 50 : 1;

    const assignee = members.find((m: any) => m.user_id === task.assignee_id);
    const team = teams.find((t: any) => t.id === task.team_id);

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
        <div
            className={`grid grid-cols-12 gap-4 px-6 py-3.5 items-center hover:bg-white/[0.04] transition-colors group relative border-b border-white/[0.06] ${isSubtask ? 'bg-white/[0.02]' : 'bg-transparent'
                }`}
            style={{ zIndex }}
        >
            <div className={`col-span-4 flex items-center gap-2 pr-3 min-w-0 ${isProjectView ? (isSubtask ? 'pl-8' : 'pl-2') : 'pl-12'}`}>
                {!isSubtask && hasSubtasks && (
                    <button
                        type="button"
                        onClick={onToggleExpand}
                        className="text-slate-500 hover:text-[#38BDF8] transition-colors p-1 rounded-md hover:bg-[#1E5A7A]/20 cursor-pointer shrink-0"
                    >
                        {isExpanded ? <ChevronDown size={14} strokeWidth={2.5} /> : <ChevronRight size={14} strokeWidth={2.5} />}
                    </button>
                )}
                {!isSubtask && !hasSubtasks && <div className="w-6 shrink-0" />}
                {isSubtask && <CornerDownRight size={14} className="text-slate-600 mr-1 shrink-0" />}
                <span
                    onClick={onClick}
                    className={`font-bold text-sm truncate cursor-pointer transition-colors ${isSubtask ? 'text-slate-400 hover:text-[#38BDF8]' : 'text-slate-200 hover:text-[#38BDF8]'
                        }`}
                >
                    {task.title}
                </span>
            </div>

            <div className="col-span-2 flex items-center">
                {task.team_id && team ? (
                    <div className="w-7 h-7 rounded-md bg-[#1E5A7A]/30 text-[#38BDF8] flex items-center justify-center text-[10px] font-black border border-[#38BDF8]/30" title={team.name}>
                        {getInitials(team.name)}
                    </div>
                ) : task.assignee_id && assignee ? (
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black border ${getColor(assignee.user_id)}`} title={assignee.name}>
                        {getInitials(assignee.name)}
                    </div>
                ) : (
                    <div className="w-7 h-7 rounded-full border border-dashed border-slate-600 text-slate-500 flex items-center justify-center bg-white/[0.02] text-[10px] font-black" title="Unassigned">
                        --
                    </div>
                )}
            </div>

            <div className="col-span-2 relative">
                <div onClick={() => setIsStatusOpen(!isStatusOpen)} className="cursor-pointer w-fit hover:opacity-85 transition-opacity">
                    {getStatusUI(task.status)}
                </div>
                {isStatusOpen && (
                    <>
                        <div className="fixed inset-0 z-30" onClick={() => setIsStatusOpen(false)} />
                        <div className="absolute top-full left-0 mt-2 w-44 bg-[#151F33] border border-white/[0.1] rounded-xl shadow-2xl shadow-black/70 z-50 py-1.5 animate-fade-in-up">
                            {statuses.map((s: string) => (
                                <div key={s} onClick={() => { onUpdate(task.id, 'status', s); setIsStatusOpen(false); }} className="px-3 py-2 cursor-pointer hover:bg-white/[0.06] flex items-center transition-colors">
                                    {getStatusUI(s)}
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </div>

            <div className="col-span-2 relative">
                <div onClick={() => setIsPriorityOpen(!isPriorityOpen)} className="cursor-pointer w-fit hover:opacity-85 transition-opacity">
                    {getPriorityUI(task.priority)}
                </div>
                {isPriorityOpen && (
                    <>
                        <div className="fixed inset-0 z-30" onClick={() => setIsPriorityOpen(false)} />
                        <div className="absolute top-full left-0 mt-2 w-36 bg-[#151F33] border border-white/[0.1] rounded-xl shadow-2xl shadow-black/70 z-50 py-1.5 animate-fade-in-up">
                            {['Low', 'Medium', 'High'].map(p => (
                                <div key={p} onClick={() => { onUpdate(task.id, 'priority', p); setIsPriorityOpen(false); }} className="px-3 py-2 cursor-pointer hover:bg-white/[0.06] flex items-center transition-colors">
                                    {getPriorityUI(p)}
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </div>

            <div className="col-span-2 flex items-center justify-between gap-4 text-[11px] font-medium text-slate-400">
                <span className="whitespace-nowrap">
                    {task.created_at ? new Date(task.created_at).toLocaleDateString('en-GB') : '--'}
                </span>

                <div className="flex items-center gap-3 shrink-0">
                    <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-extrabold whitespace-nowrap border ${isSubtask
                                ? 'text-slate-300 bg-white/[0.05] border-white/[0.08]'
                                : 'text-[#38BDF8] bg-[#38BDF8]/10 border-[#38BDF8]/20'
                            }`}
                        title="Duration in days"
                    >
                        {durationDays}d
                    </span>

                    {onDelete && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onDelete(task);
                            }}
                            className="opacity-70 group-hover:opacity-100 p-1.5 text-slate-400 hover:text-[#F43F5E] hover:bg-[#B03052]/15 rounded-lg transition-all shrink-0 cursor-pointer"
                            title={isSubtask ? 'Delete subtask' : 'Delete task'}
                        >
                            <Trash2 size={14} />
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}, (prev, next) => {
    return (
        prev.task === next.task &&
        prev.durationDays === next.durationDays &&
        prev.isExpanded === next.isExpanded &&
        prev.hasSubtasks === next.hasSubtasks &&
        prev.members === next.members &&
        prev.teams === next.teams &&
        prev.statuses === next.statuses &&
        prev.onDelete === next.onDelete
    );
});

export default TaskRow;