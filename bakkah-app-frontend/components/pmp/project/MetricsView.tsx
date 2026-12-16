'use client';

import React from 'react';
import { TrendingUp, Target, AlertTriangle, CheckCircle2, Activity, CalendarDays, CalendarRange, ListChecks } from 'lucide-react';
import { DashboardSkeleton } from '@/components/pmp/shared/PmpSkeleton';

function resolveDays(t: any): number {
    if (t?.is_milestone) return 0;
    if (t?.start_date && t?.due_date) {
        const s = new Date(t.start_date);
        const e = new Date(t.due_date);
        if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime())) {
            s.setHours(0, 0, 0, 0);
            e.setHours(0, 0, 0, 0);
            return Math.max(1, Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1);
        }
    }
    const hrs = Number(t?.estimated_hours);
    if (!Number.isNaN(hrs) && hrs > 0) {
        return Number((hrs / 8).toFixed(1));
    }
    return 1;
}

export default function MetricsView({ tasks = [], allTasks, isLoading }: any) {
    if (isLoading) {
        return <DashboardSkeleton />;
    }

    const sourceList = Array.isArray(allTasks) && allTasks.length > 0 ? allTasks : tasks || [];
    const mainTasks = sourceList.filter((t: any) => !t.parent_task_id);
    const subtasks = sourceList.filter((t: any) => Boolean(t.parent_task_id));

    const totalTasks = mainTasks.length;
    const doneTasks = mainTasks.filter((t: any) => t.status === 'Done').length;
    const inProgressTasks = mainTasks.filter((t: any) => t.status === 'In Progress').length;
    const todoTasks = mainTasks.filter((t: any) => (!t.status || t.status === 'To Do')).length;

    const totalSubtasks = subtasks.length;
    const doneSubtasks = subtasks.filter((s: any) => s.status === 'Done').length;
    const subtaskCompletionRate = totalSubtasks > 0 ? Math.round((doneSubtasks / totalSubtasks) * 100) : 0;

    const totalDurationDays = Number(
        mainTasks
            .reduce((acc: number, m: any) => {
                const subs = subtasks.filter((s: any) => s.parent_task_id === m.id);
                if (subs.length > 0) {
                    const subSum = subs.reduce((sAcc: number, s: any) => sAcc + resolveDays(s), 0);
                    if (subSum > 0) return acc + subSum;
                }
                return acc + resolveDays(m);
            }, 0)
            .toFixed(1)
    );

    const completedDurationDays = Number(
        mainTasks
            .filter((t: any) => t.status === 'Done')
            .reduce((acc: number, m: any) => acc + resolveDays(m), 0)
            .toFixed(1)
    );

    const highPriority = mainTasks.filter((t: any) => t.priority === 'High').length;
    const mediumPriority = mainTasks.filter((t: any) => t.priority === 'Medium').length;
    const lowPriority = mainTasks.filter((t: any) => (!t.priority || t.priority === 'Low')).length;

    const completionRate = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const nextWeek = new Date(today);
    nextWeek.setDate(today.getDate() + 7);

    const overdueTasks = mainTasks.filter((t: any) => {
        if (t.status === 'Done' || !t.due_date) return false;
        const dueDate = new Date(t.due_date);
        dueDate.setHours(0, 0, 0, 0);
        return dueDate < today;
    }).length;

    const upcomingDeadlines = mainTasks.filter((t: any) => {
        if (t.status === 'Done' || !t.due_date) return false;
        const dueDate = new Date(t.due_date);
        dueDate.setHours(0, 0, 0, 0);
        return dueDate >= today && dueDate <= nextWeek;
    }).length;

    return (
        <div className="space-y-6 animate-fade-in-up pb-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="bg-[#111827] p-6 rounded-3xl border border-white/[0.08] flex items-center justify-between hover:border-white/20 transition-all shadow-lg">
                    <div>
                        <p className="text-xs font-extrabold text-slate-400 uppercase tracking-widest mb-1">Total Tasks</p>
                        <h3 className="text-4xl font-black text-slate-100">{totalTasks}</h3>
                    </div>
                    <div className="w-14 h-14 rounded-2xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-slate-300">
                        <Target size={26} strokeWidth={2.5} />
                    </div>
                </div>

                <div className="bg-[#111827] p-6 rounded-3xl border border-white/[0.08] flex items-center justify-between hover:border-emerald-500/30 transition-all shadow-lg">
                    <div>
                        <p className="text-xs font-extrabold text-emerald-400 uppercase tracking-widest mb-1">Completed</p>
                        <h3 className="text-4xl font-black text-slate-100">{doneTasks}</h3>
                    </div>
                    <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
                        <CheckCircle2 size={26} strokeWidth={2.5} />
                    </div>
                </div>

                <div className="bg-[#111827] p-6 rounded-3xl border border-white/[0.08] flex items-center justify-between hover:border-[#38BDF8]/30 transition-all shadow-lg">
                    <div>
                        <p className="text-xs font-extrabold text-[#38BDF8] uppercase tracking-widest mb-1">Total Duration</p>
                        <h3 className="text-3xl font-black text-slate-100">{totalDurationDays}d</h3>
                        <p className="text-[11px] text-slate-400 mt-1">{completedDurationDays}d in Done tasks</p>
                    </div>
                    <div className="w-14 h-14 rounded-2xl bg-[#38BDF8]/15 border border-[#38BDF8]/25 flex items-center justify-center text-[#38BDF8]">
                        <CalendarDays size={26} strokeWidth={2.5} />
                    </div>
                </div>

                <div className="bg-gradient-to-br from-[#1E5A7A] to-[#12394D] p-6 rounded-3xl border border-[#38BDF8]/30 shadow-[0_0_25px_rgba(30,90,122,0.35)] flex items-center justify-between transform hover:-translate-y-0.5 transition-all">
                    <div>
                        <p className="text-xs font-extrabold text-sky-200 uppercase tracking-widest mb-1">Completion Rate</p>
                        <h3 className="text-4xl font-black text-white">{completionRate}%</h3>
                    </div>
                    <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center text-white backdrop-blur-sm">
                        <TrendingUp size={26} strokeWidth={2.5} />
                    </div>
                </div>
            </div>

            {/* Subtasks Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-[#111827] p-6 rounded-3xl border border-white/[0.08] flex items-center justify-between shadow-lg">
                    <div>
                        <p className="text-xs font-extrabold text-slate-400 uppercase tracking-widest mb-1">Total Subtasks</p>
                        <h3 className="text-3xl font-black text-slate-100">{totalSubtasks}</h3>
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-[#1E5A7A]/25 border border-[#38BDF8]/25 flex items-center justify-center text-[#38BDF8]">
                        <ListChecks size={22} strokeWidth={2.5} />
                    </div>
                </div>

                <div className="bg-[#111827] p-6 rounded-3xl border border-white/[0.08] flex items-center justify-between shadow-lg">
                    <div>
                        <p className="text-xs font-extrabold text-emerald-400 uppercase tracking-widest mb-1">Subtasks Done</p>
                        <h3 className="text-3xl font-black text-slate-100">{doneSubtasks}</h3>
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
                        <CheckCircle2 size={22} strokeWidth={2.5} />
                    </div>
                </div>

                <div className="bg-[#111827] p-6 rounded-3xl border border-white/[0.08] flex items-center justify-between shadow-lg">
                    <div>
                        <p className="text-xs font-extrabold text-[#38BDF8] uppercase tracking-widest mb-1">Subtasks Progress</p>
                        <h3 className="text-3xl font-black text-slate-100">{subtaskCompletionRate}%</h3>
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-[#38BDF8]">
                        <Activity size={22} strokeWidth={2.5} />
                    </div>
                </div>
            </div>

            {/* Breakdowns */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-[#111827] p-6 rounded-3xl border border-white/[0.08] shadow-lg">
                    <div className="flex items-center gap-3 mb-6">
                        <Activity className="text-[#38BDF8]" size={20} />
                        <h3 className="font-extrabold text-slate-100 text-lg">Status Distribution</h3>
                    </div>
                    <div className="space-y-5">
                        <div>
                            <div className="flex justify-between text-sm font-bold mb-2">
                                <span className="text-slate-300">Done</span>
                                <span className="text-emerald-400">{doneTasks}</span>
                            </div>
                            <div className="w-full h-2.5 bg-white/[0.06] rounded-full overflow-hidden">
                                <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-1000" style={{ width: `${totalTasks ? (doneTasks / totalTasks) * 100 : 0}%` }} />
                            </div>
                        </div>
                        <div>
                            <div className="flex justify-between text-sm font-bold mb-2">
                                <span className="text-slate-300">In Progress</span>
                                <span className="text-[#38BDF8]">{inProgressTasks}</span>
                            </div>
                            <div className="w-full h-2.5 bg-white/[0.06] rounded-full overflow-hidden">
                                <div className="h-full bg-gradient-to-r from-[#1E5A7A] to-[#38BDF8] rounded-full transition-all duration-1000" style={{ width: `${totalTasks ? (inProgressTasks / totalTasks) * 100 : 0}%` }} />
                            </div>
                        </div>
                        <div>
                            <div className="flex justify-between text-sm font-bold mb-2">
                                <span className="text-slate-300">To Do</span>
                                <span className="text-slate-400">{todoTasks}</span>
                            </div>
                            <div className="w-full h-2.5 bg-white/[0.06] rounded-full overflow-hidden">
                                <div className="h-full bg-slate-500 rounded-full transition-all duration-1000" style={{ width: `${totalTasks ? (todoTasks / totalTasks) * 100 : 0}%` }} />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bg-[#111827] p-6 rounded-3xl border border-white/[0.08] shadow-lg">
                    <div className="flex items-center gap-3 mb-6">
                        <AlertTriangle className="text-[#F43F5E]" size={20} />
                        <h3 className="font-extrabold text-slate-100 text-lg">Priority Risks</h3>
                    </div>
                    <div className="flex flex-col gap-3.5">
                        <div className="flex items-center justify-between p-4 bg-[#B03052]/15 rounded-2xl border border-[#B03052]/30">
                            <span className="font-bold text-[#F43F5E] flex items-center gap-2.5"><span className="w-2.5 h-2.5 rounded-full bg-[#F43F5E]" /> High Priority</span>
                            <span className="font-black text-xl text-rose-200">{highPriority}</span>
                        </div>
                        <div className="flex items-center justify-between p-4 bg-amber-500/10 rounded-2xl border border-amber-500/25">
                            <span className="font-bold text-amber-400 flex items-center gap-2.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Medium Priority</span>
                            <span className="font-black text-xl text-amber-200">{mediumPriority}</span>
                        </div>
                        <div className="flex items-center justify-between p-4 bg-white/[0.04] rounded-2xl border border-white/[0.08]">
                            <span className="font-bold text-slate-400 flex items-center gap-2.5"><span className="w-2.5 h-2.5 rounded-full bg-slate-400" /> Low Priority</span>
                            <span className="font-black text-xl text-slate-200">{lowPriority}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Schedule & Time Risks */}
            <div className="bg-[#111827] p-6 rounded-3xl border border-white/[0.08] shadow-lg">
                <div className="flex items-center justify-between mb-5">
                    <div className="flex items-center gap-3">
                        <CalendarDays className="text-[#38BDF8]" size={20} />
                        <h3 className="font-extrabold text-slate-100 text-lg">Schedule & Time Risks</h3>
                    </div>
                    <span className="px-3 py-1 bg-[#1E5A7A]/30 text-[#38BDF8] border border-[#38BDF8]/30 text-[11px] font-black rounded-lg uppercase tracking-wider">Live</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-5 border border-[#B03052]/30 rounded-2xl bg-[#B03052]/10 flex items-center justify-between hover:bg-[#B03052]/15 transition-colors">
                        <div>
                            <p className="text-sm font-bold text-[#F43F5E] flex items-center gap-2 mb-1">
                                <AlertTriangle size={16} /> Overdue Tasks
                            </p>
                            <p className="text-xs text-slate-400 font-medium">Missed deadlines, requires attention</p>
                        </div>
                        <h4 className={`text-3xl font-black ${overdueTasks > 0 ? 'text-[#F43F5E]' : 'text-slate-500'}`}>{overdueTasks}</h4>
                    </div>
                    <div className="p-5 border border-amber-500/25 rounded-2xl bg-amber-500/10 flex items-center justify-between hover:bg-amber-500/15 transition-colors">
                        <div>
                            <p className="text-sm font-bold text-amber-400 flex items-center gap-2 mb-1">
                                <CalendarRange size={16} /> Upcoming Deadlines
                            </p>
                            <p className="text-xs text-slate-400 font-medium">Due within the next 7 days</p>
                        </div>
                        <h4 className={`text-3xl font-black ${upcomingDeadlines > 0 ? 'text-amber-400' : 'text-slate-500'}`}>{upcomingDeadlines}</h4>
                    </div>
                </div>
            </div>
        </div>
    );
}