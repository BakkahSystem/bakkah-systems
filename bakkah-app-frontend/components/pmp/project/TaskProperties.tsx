'use client';

import React, { useState } from 'react';
import { Link, ChevronDown, Flag, Calendar, AlertTriangle, Info } from 'lucide-react';
import { getStatusUI, getPriorityUI } from './TableView';
import AssigneeSelect from './AssigneeSelect';
import { Task } from '@/types/pmp.types';
import DatePicker from '@/components/ui/DatePicker';

interface Props {
    task: Task;
    allTasks: Task[];
    statuses: string[];
    onUpdate: (taskId: string, field: string, value: any) => Promise<void>;
    projectStartDate?: string;
    projectDueDate?: string;
}

export default function TaskProperties({ task, allTasks, statuses, onUpdate, projectStartDate, projectDueDate }: Props) {
    const [isStatusOpen, setIsStatusOpen] = useState(false);
    const [isPriorityOpen, setIsPriorityOpen] = useState(false);
    const [isDependencyOpen, setIsDependencyOpen] = useState(false);

    const formatHTMLDate = (dateString?: string | null) => {
        if (!dateString) return undefined;
        return new Date(dateString).toISOString().split('T')[0];
    };

    const minDate = formatHTMLDate(projectStartDate);
    const maxDate = formatHTMLDate(projectDueDate);
    const startDateValue = formatHTMLDate(task.start_date) || '';
    const dueDateValue = formatHTMLDate(task.due_date) || '';

    const dependencyOptions = allTasks.filter((t) => {
        if (!t.parent_task_id) return false; // السابتاسكس فقط
        if (t.id === task.id) return false; // استبعاد السابتاسك الحالي
        if (t.depends_on_task_id === task.id) return false; // منع الاعتماد العكسي المباشر
        return true;
    });

    return (
        <div className="bg-[#131C2E]/70 p-5 rounded-2xl border border-white/[0.08] space-y-4">
            {/* Status Dropdown */}
            <div className="grid grid-cols-3 items-center gap-4 relative z-40">
                <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">Status</span>
                <div className="col-span-2 relative">
                    <div onClick={() => setIsStatusOpen(!isStatusOpen)} className="cursor-pointer w-fit hover:opacity-85 transition-opacity">
                        {getStatusUI(task.status)}
                    </div>
                    {isStatusOpen && (
                        <>
                            <div className="fixed inset-0 z-30" onClick={() => setIsStatusOpen(false)} />
                            <div className="absolute top-full left-0 mt-2 w-48 bg-[#151F33] border border-white/[0.1] rounded-xl shadow-2xl shadow-black/70 z-50 py-2 animate-fade-in-up">
                                {statuses.map(s => (
                                    <div
                                        key={s}
                                        onClick={() => { onUpdate(task.id, 'status', s); setIsStatusOpen(false); }}
                                        className="px-4 py-2 cursor-pointer hover:bg-white/[0.06] flex items-center transition-colors"
                                    >
                                        {getStatusUI(s)}
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* Priority Dropdown */}
            <div className="grid grid-cols-3 items-center gap-4 relative z-30">
                <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">Priority</span>
                <div className="col-span-2 relative">
                    <div onClick={() => setIsPriorityOpen(!isPriorityOpen)} className="cursor-pointer w-fit hover:opacity-85 transition-opacity">
                        {getPriorityUI(task.priority)}
                    </div>
                    {isPriorityOpen && (
                        <>
                            <div className="fixed inset-0 z-30" onClick={() => setIsPriorityOpen(false)} />
                            <div className="absolute top-full left-0 mt-2 w-40 bg-[#151F33] border border-white/[0.1] rounded-xl shadow-2xl shadow-black/70 z-50 py-2 animate-fade-in-up">
                                {['Low', 'Medium', 'High'].map(p => (
                                    <div
                                        key={p}
                                        onClick={() => { onUpdate(task.id, 'priority', p); setIsPriorityOpen(false); }}
                                        className="px-4 py-2 cursor-pointer hover:bg-white/[0.06] flex items-center transition-colors"
                                    >
                                        {getPriorityUI(p)}
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* Dependency (Blocked By) */}
            <div className="pt-2 border-t border-white/[0.06] relative">
                <label className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                    <Link size={13} className="text-[#38BDF8]" /> Depends On (Blocked By)
                </label>
                <div
                    onClick={() => setIsDependencyOpen(!isDependencyOpen)}
                    className="flex items-center justify-between w-full px-3.5 py-2.5 bg-[#0B0F1A] border border-white/[0.1] rounded-xl text-xs font-bold text-slate-200 hover:border-[#38BDF8]/50 cursor-pointer transition-all"
                >
                    <span className="truncate">
                        {task.depends_on_task_id
                            ? allTasks.find(t => t.id === task.depends_on_task_id)?.title || 'Unknown Task'
                            : 'None (Can start anytime)'}
                    </span>
                    <ChevronDown size={15} className={`text-slate-400 transition-transform ${isDependencyOpen ? 'rotate-180' : ''}`} />
                </div>
                {isDependencyOpen && (
                    <>
                        <div className="fixed inset-0 z-30" onClick={() => setIsDependencyOpen(false)} />
                        <div className="absolute top-full left-0 mt-2 w-full bg-[#151F33] border border-white/[0.1] rounded-xl shadow-2xl shadow-black/70 z-50 py-1.5 max-h-60 overflow-y-auto animate-fade-in-up">
                            <div
                                onClick={() => { onUpdate(task.id, 'depends_on_task_id', null); setIsDependencyOpen(false); }}
                                className={`px-4 py-2.5 cursor-pointer hover:bg-white/[0.06] transition-colors flex items-center gap-2 text-xs font-bold border-b border-white/[0.06] ${!task.depends_on_task_id ? 'text-[#38BDF8] bg-[#1E5A7A]/20' : 'text-slate-400'}`}
                            >
                                None (Can start anytime)
                            </div>
                            {dependencyOptions.map((sub) => {
                                const parentTitle = allTasks.find((p) => p.id === sub.parent_task_id)?.title;
                                const dueLabel = sub.due_date
                                    ? new Date(String(sub.due_date)).toLocaleDateString('en-GB', {
                                        day: '2-digit',
                                        month: 'short',
                                    })
                                    : null;

                                return (
                                    <div
                                        key={sub.id}
                                        onClick={() => {
                                            onUpdate(task.id, 'depends_on_task_id', sub.id);
                                            setIsDependencyOpen(false);
                                        }}
                                        className={`px-4 py-2.5 cursor-pointer hover:bg-white/[0.06] transition-colors flex items-center justify-between text-xs font-bold ${task.depends_on_task_id === sub.id
                                                ? 'text-[#38BDF8] bg-[#1E5A7A]/20'
                                                : 'text-slate-200'
                                            }`}
                                    >
                                        <div className="flex flex-col min-w-0 pr-3">
                                            <span className="truncate">{sub.title}</span>
                                            <span className="text-[10px] text-slate-500 font-semibold truncate">
                                                {[parentTitle, dueLabel ? `Due ${dueLabel}` : null].filter(Boolean).join(' • ')}
                                            </span>
                                        </div>
                                        <span
                                            className={`text-[10px] px-2 py-0.5 rounded-md border whitespace-nowrap uppercase tracking-wider shrink-0 ${sub.status === 'Done'
                                                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
                                                    : sub.status === 'In Progress'
                                                        ? 'bg-[#1E5A7A]/30 text-[#38BDF8] border-[#38BDF8]/30'
                                                        : 'bg-white/[0.05] text-slate-400 border-white/[0.1]'
                                                }`}
                                        >
                                            {sub.status}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </>
                )}
                {task.depends_on_task_id && (
                    <div className="mt-2.5 p-3 bg-amber-500/10 border border-amber-500/25 rounded-xl flex items-start gap-2 animate-fade-in-up">
                        <AlertTriangle size={15} className="text-amber-400 shrink-0 mt-0.5" />
                        <p className="text-[11px] font-bold text-amber-300 leading-relaxed">
                            This task is blocked. It cannot be started or moved in the timeline before its dependency is completed.
                        </p>
                    </div>
                )}
            </div>

            {/* Milestone Toggle */}
            <div className="flex items-center justify-between p-3.5 bg-[#0B0F1A] border border-white/[0.08] rounded-xl">
                <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${task.is_milestone
                        ? 'bg-[#B03052] text-white shadow-[0_0_12px_rgba(176,48,82,0.5)]'
                        : 'bg-white/[0.04] text-slate-500 border border-white/[0.08]'
                        }`}>
                        <Flag size={16} className={task.is_milestone ? 'fill-current' : ''} />
                    </div>
                    <div>
                        <h4 className="text-xs font-bold text-slate-200">Mark as Milestone</h4>
                        <p className="text-[10px] font-medium text-slate-500 mt-0.5">Zero-duration task for major events</p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => onUpdate(task.id, 'is_milestone', !task.is_milestone)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none cursor-pointer ${task.is_milestone ? 'bg-[#B03052]' : 'bg-slate-700'}`}
                >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${task.is_milestone ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
            </div>

            {/* Assignee */}
            <div className="grid grid-cols-3 items-center gap-4 pt-3 border-t border-white/[0.06] relative z-20">
                <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">Assignee</span>
                <div className="col-span-2">
                    <AssigneeSelect
                        taskId={task.id}
                        projectId={task.project_id}
                        currentAssigneeId={task.assignee_id}
                        currentTeamId={task.team_id}
                        onUpdate={onUpdate}
                    />
                </div>
            </div>

            {/* Dates Section */}
            <div className="pt-3 border-t border-white/[0.06] space-y-3">
                {(projectStartDate || projectDueDate) && (
                    <div className="p-3 bg-[#1E5A7A]/15 border border-[#38BDF8]/20 rounded-xl flex items-start gap-2">
                        <Info size={15} className="text-[#38BDF8] shrink-0 mt-0.5" />
                        <p className="text-[11px] font-bold text-sky-200 leading-relaxed">
                            Task dates must fall within the project timeline ({minDate || 'No Start'} to {maxDate || 'No End'}).
                        </p>
                    </div>
                )}

                {task.is_milestone ? (
                    <div className="flex items-center justify-between gap-3 p-3 bg-[#B03052]/15 border border-[#B03052]/30 rounded-xl">
                        <label className="flex items-center gap-2 text-[11px] font-extrabold text-[#F43F5E] uppercase tracking-wider shrink-0">
                            <Calendar size={15} /> Milestone Date
                        </label>
                        <DatePicker
                            value={dueDateValue}
                            onChange={(val) => onUpdate(task.id, 'due_date', val || null)}
                            minDate={minDate}
                            maxDate={maxDate}
                            placeholder="Select milestone date"
                            className="w-44"
                        />
                    </div>
                ) : (
                    <>
                        <div className="flex items-center justify-between gap-3">
                            <label className="flex items-center gap-2 text-[11px] font-extrabold text-slate-400 uppercase tracking-wider shrink-0">
                                <Calendar size={15} className="text-[#38BDF8]" /> Start
                            </label>
                            <DatePicker
                                value={startDateValue}
                                onChange={(val) => onUpdate(task.id, 'start_date', val || null)}
                                minDate={minDate}
                                maxDate={dueDateValue || maxDate}
                                placeholder="Select start date"
                                className="w-44"
                            />
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <label className="flex items-center gap-2 text-[11px] font-extrabold text-slate-400 uppercase tracking-wider shrink-0">
                                <Calendar size={15} className="text-[#38BDF8]" /> Due
                            </label>
                            <DatePicker
                                value={dueDateValue}
                                onChange={(val) => onUpdate(task.id, 'due_date', val || null)}
                                minDate={startDateValue || minDate}
                                maxDate={maxDate}
                                placeholder="Select due date"
                                className="w-44"
                            />
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}