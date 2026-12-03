'use client';

import React, { useMemo } from 'react';
import { TrendingUp, Target, AlertTriangle, CheckCircle2, Activity, Clock, CalendarRange, LayoutDashboard, Folder, ListChecks } from 'lucide-react';
import { DashboardSkeleton } from '@/components/pmp/shared/PmpSkeleton';

export default function WorkspaceMetricsView({ data, isLoading }: { data: any[]; isLoading: boolean }) {
    const allProjects = useMemo(() => {
        if (!data) return [];
        return data.flatMap(folder => folder.projects || []);
    }, [data]);

    const mainTasks = useMemo(() => {
        if (!data) return [];
        return data.flatMap(folder =>
            (folder.projects || []).flatMap((p: any) => p.tasks || [])
        ).filter((t: any) => !t.parent_task_id);
    }, [data]);

    const allSubtasks = useMemo(() => {
        if (!data) return [];
        return data.flatMap(folder =>
            (folder.projects || []).flatMap((p: any) => p.tasks || [])
        ).filter((t: any) => Boolean(t.parent_task_id));
    }, [data]);

    if (isLoading) {
        return <DashboardSkeleton />;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const nextWeek = new Date(today);
    nextWeek.setDate(today.getDate() + 7);

    const totalProjects = allProjects.length;
    const doneProjects = allProjects.filter(p => p.status === 'Done').length;
    const inProgressProjects = allProjects.filter(p => p.status === 'In Progress').length;
    const planningProjects = allProjects.filter(p => p.status === 'Planning' || !p.status).length;
    const projectCompletionRate = totalProjects > 0 ? Math.round((doneProjects / totalProjects) * 100) : 0;

    const overdueProjects = allProjects.filter(p => {
        if (p.status === 'Done' || !p.due_date) return false;
        const dueDate = new Date(p.due_date);
        dueDate.setHours(0, 0, 0, 0);
        return dueDate < today;
    }).length;

    const upcomingProjects = allProjects.filter(p => {
        if (p.status === 'Done' || !p.due_date) return false;
        const dueDate = new Date(p.due_date);
        dueDate.setHours(0, 0, 0, 0);
        return dueDate >= today && dueDate <= nextWeek;
    }).length;

    const totalTasks = mainTasks.length;
    const doneTasks = mainTasks.filter(t => t.status === 'Done').length;
    const inProgressTasks = mainTasks.filter(t => t.status === 'In Progress').length;
    const todoTasks = mainTasks.filter(t => (!t.status || t.status === 'To Do')).length;

    const totalSubtasks = allSubtasks.length;
    const doneSubtasks = allSubtasks.filter((s: any) => s.status === 'Done').length;
    const subtaskCompletionRate = totalSubtasks > 0 ? Math.round((doneSubtasks / totalSubtasks) * 100) : 0;

    const highPriority = mainTasks.filter(t => t.priority === 'High').length;
    const mediumPriority = mainTasks.filter(t => t.priority === 'Medium').length;
    const lowPriority = mainTasks.filter(t => (!t.priority || t.priority === 'Low')).length;

    const taskCompletionRate = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

    const overdueTasks = mainTasks.filter(t => {
        if (t.status === 'Done' || !t.due_date) return false;
        const dueDate = new Date(t.due_date);
        dueDate.setHours(0, 0, 0, 0);
        return dueDate < today;
    }).length;

    const upcomingTasks = mainTasks.filter(t => {
        if (t.status === 'Done' || !t.due_date) return false;
        const dueDate = new Date(t.due_date);
        dueDate.setHours(0, 0, 0, 0);
        return dueDate >= today && dueDate <= nextWeek;
    }).length;

    return (
        <div className="space-y-8 animate-fade-in-up pb-6">
            {/* Project KPIs */}
            <section>
                <h2 className="text-base font-black text-slate-200 mb-4 flex items-center gap-2">
                    <LayoutDashboard className="text-[#38BDF8]" size={18} /> Project Metrics
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-[#111827] p-6 rounded-3xl border border-white/[0.08] flex items-center justify-between shadow-lg">
                        <div>
                            <p className="text-xs font-extrabold text-slate-400 uppercase tracking-widest mb-1">Total Projects</p>
                            <h3 className="text-4xl font-black text-slate-100">{totalProjects}</h3>
                        </div>
                        <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center text-indigo-400">
                            <Folder size={26} strokeWidth={2.5} />
                        </div>
                    </div>
                    <div className="bg-[#111827] p-6 rounded-3xl border border-white/[0.08] flex items-center justify-between shadow-lg">
                        <div>
                            <p className="text-xs font-extrabold text-emerald-400 uppercase tracking-widest mb-1">Completed</p>
                            <h3 className="text-4xl font-black text-slate-100">{doneProjects}</h3>
                        </div>
                        <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
                            <CheckCircle2 size={26} strokeWidth={2.5} />
                        </div>
                    </div>
                    <div className="bg-gradient-to-br from-indigo-600/90 to-[#1E5A7A] p-6 rounded-3xl border border-indigo-400/30 shadow-lg flex items-center justify-between">
                        <div>
                            <p className="text-xs font-extrabold text-indigo-100 uppercase tracking-widest mb-1">Completion Rate</p>
                            <h3 className="text-4xl font-black text-white">{projectCompletionRate}%</h3>
                        </div>
                        <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center text-white">
                            <TrendingUp size={26} strokeWidth={2.5} />
                        </div>
                    </div>
                </div>
            </section>

            {/* Task KPIs */}
            <section>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <h2 className="text-base font-black text-slate-200 flex items-center gap-2">
                        <Target className="text-[#38BDF8]" size={18} /> Task Metrics
                    </h2>
                    <div className="flex items-center gap-3 text-xs font-bold text-slate-400 bg-[#111827] px-3.5 py-1.5 rounded-xl border border-white/[0.08]">
                        <span className="flex items-center gap-1.5 text-[#38BDF8]">
                            <ListChecks size={14} /> Subtasks: {doneSubtasks}/{totalSubtasks}
                        </span>
                        <span className="text-slate-600">•</span>
                        <span>{subtaskCompletionRate}% Done</span>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-[#111827] p-6 rounded-3xl border border-white/[0.08] flex items-center justify-between shadow-lg">
                        <div>
                            <p className="text-xs font-extrabold text-slate-400 uppercase tracking-widest mb-1">Total Tasks</p>
                            <h3 className="text-4xl font-black text-slate-100">{totalTasks}</h3>
                        </div>
                        <div className="w-14 h-14 rounded-2xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-slate-300">
                            <Target size={26} strokeWidth={2.5} />
                        </div>
                    </div>
                    <div className="bg-[#111827] p-6 rounded-3xl border border-white/[0.08] flex items-center justify-between shadow-lg">
                        <div>
                            <p className="text-xs font-extrabold text-emerald-400 uppercase tracking-widest mb-1">Completed</p>
                            <h3 className="text-4xl font-black text-slate-100">{doneTasks}</h3>
                        </div>
                        <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
                            <CheckCircle2 size={26} strokeWidth={2.5} />
                        </div>
                    </div>
                    <div className="bg-gradient-to-br from-[#1E5A7A] to-[#12394D] p-6 rounded-3xl border border-[#38BDF8]/30 shadow-lg flex items-center justify-between">
                        <div>
                            <p className="text-xs font-extrabold text-sky-200 uppercase tracking-widest mb-1">Completion Rate</p>
                            <h3 className="text-4xl font-black text-white">{taskCompletionRate}%</h3>
                        </div>
                        <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center text-white">
                            <TrendingUp size={26} strokeWidth={2.5} />
                        </div>
                    </div>
                </div>
            </section>

            {/* Statuses */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-[#111827] p-6 rounded-3xl border border-white/[0.08] shadow-lg">
                    <div className="flex items-center gap-3 mb-6">
                        <Activity className="text-indigo-400" size={20} />
                        <h3 className="font-extrabold text-slate-100 text-lg">Project Statuses</h3>
                    </div>
                    <div className="space-y-4">
                        <div>
                            <div className="flex justify-between text-sm font-bold mb-2"><span className="text-slate-300">Done</span><span className="text-emerald-400">{doneProjects}</span></div>
                            <div className="w-full h-2.5 bg-white/[0.06] rounded-full overflow-hidden"><div className="h-full bg-emerald-500 rounded-full" style={{ width: `${totalProjects ? (doneProjects / totalProjects) * 100 : 0}%` }} /></div>
                        </div>
                        <div>
                            <div className="flex justify-between text-sm font-bold mb-2"><span className="text-slate-300">In Progress</span><span className="text-[#38BDF8]">{inProgressProjects}</span></div>
                            <div className="w-full h-2.5 bg-white/[0.06] rounded-full overflow-hidden"><div className="h-full bg-[#38BDF8] rounded-full" style={{ width: `${totalProjects ? (inProgressProjects / totalProjects) * 100 : 0}%` }} /></div>
                        </div>
                        <div>
                            <div className="flex justify-between text-sm font-bold mb-2"><span className="text-slate-300">Planning</span><span className="text-purple-400">{planningProjects}</span></div>
                            <div className="w-full h-2.5 bg-white/[0.06] rounded-full overflow-hidden"><div className="h-full bg-purple-400 rounded-full" style={{ width: `${totalProjects ? (planningProjects / totalProjects) * 100 : 0}%` }} /></div>
                        </div>
                    </div>
                </div>

                <div className="bg-[#111827] p-6 rounded-3xl border border-white/[0.08] shadow-lg">
                    <div className="flex items-center gap-3 mb-6">
                        <Activity className="text-[#38BDF8]" size={20} />
                        <h3 className="font-extrabold text-slate-100 text-lg">Task Statuses</h3>
                    </div>
                    <div className="space-y-4">
                        <div>
                            <div className="flex justify-between text-sm font-bold mb-2"><span className="text-slate-300">Done</span><span className="text-emerald-400">{doneTasks}</span></div>
                            <div className="w-full h-2.5 bg-white/[0.06] rounded-full overflow-hidden"><div className="h-full bg-emerald-500 rounded-full" style={{ width: `${totalTasks ? (doneTasks / totalTasks) * 100 : 0}%` }} /></div>
                        </div>
                        <div>
                            <div className="flex justify-between text-sm font-bold mb-2"><span className="text-slate-300">In Progress</span><span className="text-[#38BDF8]">{inProgressTasks}</span></div>
                            <div className="w-full h-2.5 bg-white/[0.06] rounded-full overflow-hidden"><div className="h-full bg-[#38BDF8] rounded-full" style={{ width: `${totalTasks ? (inProgressTasks / totalTasks) * 100 : 0}%` }} /></div>
                        </div>
                        <div>
                            <div className="flex justify-between text-sm font-bold mb-2"><span className="text-slate-300">To Do</span><span className="text-slate-400">{todoTasks}</span></div>
                            <div className="w-full h-2.5 bg-white/[0.06] rounded-full overflow-hidden"><div className="h-full bg-slate-500 rounded-full" style={{ width: `${totalTasks ? (todoTasks / totalTasks) * 100 : 0}%` }} /></div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Risks */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-[#111827] p-6 rounded-3xl border border-white/[0.08] shadow-lg">
                    <div className="flex items-center gap-3 mb-6">
                        <AlertTriangle className="text-[#F43F5E]" size={20} />
                        <h3 className="font-extrabold text-slate-100 text-lg">Task Priority Risks</h3>
                    </div>
                    <div className="flex flex-col gap-3.5">
                        <div className="flex items-center justify-between p-4 bg-[#B03052]/15 rounded-2xl border border-[#B03052]/30">
                            <span className="font-bold text-[#F43F5E] flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#F43F5E]" /> High</span>
                            <span className="font-black text-xl text-rose-200">{highPriority}</span>
                        </div>
                        <div className="flex items-center justify-between p-4 bg-amber-500/10 rounded-2xl border border-amber-500/25">
                            <span className="font-bold text-amber-400 flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Medium</span>
                            <span className="font-black text-xl text-amber-200">{mediumPriority}</span>
                        </div>
                        <div className="flex items-center justify-between p-4 bg-white/[0.04] rounded-2xl border border-white/[0.08]">
                            <span className="font-bold text-slate-400 flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-slate-400" /> Low</span>
                            <span className="font-black text-xl text-slate-200">{lowPriority}</span>
                        </div>
                    </div>
                </div>

                <div className="bg-[#111827] p-6 rounded-3xl border border-white/[0.08] shadow-lg flex flex-col">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-3">
                            <Clock className="text-amber-400" size={20} />
                            <h3 className="font-extrabold text-slate-100 text-lg">Schedule Risks</h3>
                        </div>
                        <span className="px-3 py-1 bg-amber-500/15 text-amber-400 border border-amber-500/25 text-[10px] font-black rounded-lg uppercase tracking-wider">Timeline</span>
                    </div>

                    <div className="flex flex-col gap-4 flex-1">
                        <div className="p-5 border border-[#B03052]/30 rounded-2xl bg-[#B03052]/10 flex flex-col">
                            <div className="flex items-center justify-between mb-3">
                                <p className="text-sm font-bold text-[#F43F5E] flex items-center gap-2"><AlertTriangle size={16} /> Overdue</p>
                                <h4 className={`text-2xl font-black ${overdueProjects + overdueTasks > 0 ? 'text-[#F43F5E]' : 'text-slate-500'}`}>{overdueProjects + overdueTasks}</h4>
                            </div>
                            <div className="flex gap-4 text-xs font-bold text-rose-300/75 border-t border-[#B03052]/20 pt-3">
                                <span>{overdueProjects} Projects</span>
                                <span>{overdueTasks} Tasks</span>
                            </div>
                        </div>

                        <div className="p-5 border border-amber-500/25 rounded-2xl bg-amber-500/10 flex flex-col">
                            <div className="flex items-center justify-between mb-3">
                                <p className="text-sm font-bold text-amber-400 flex items-center gap-2"><CalendarRange size={16} /> Upcoming Deadlines</p>
                                <h4 className={`text-2xl font-black ${upcomingProjects + upcomingTasks > 0 ? 'text-amber-400' : 'text-slate-500'}`}>{upcomingProjects + upcomingTasks}</h4>
                            </div>
                            <div className="flex gap-4 text-xs font-bold text-amber-300/75 border-t border-amber-500/20 pt-3">
                                <span>{upcomingProjects} Projects</span>
                                <span>{upcomingTasks} Tasks</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}