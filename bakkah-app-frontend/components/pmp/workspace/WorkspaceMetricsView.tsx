'use client';

import React, { useMemo } from 'react';
import { Loader2, TrendingUp, Target, AlertTriangle, CheckCircle2, Activity, Clock, CalendarRange, LayoutDashboard, Folder } from 'lucide-react';

export default function WorkspaceMetricsView({ data, isLoading }: { data: any[], isLoading: boolean }) {

    // 🌟 1. استخراج كل المشاريع 🌟
    const allProjects = useMemo(() => {
        if (!data) return [];
        return data.flatMap(folder => folder.projects || []);
    }, [data]);

    // 🌟 2. استخراج كل المهام الرئيسية 🌟
    const mainTasks = useMemo(() => {
        if (!data) return [];
        return data.flatMap(folder =>
            (folder.projects || []).flatMap((p: any) => p.tasks || [])
        ).filter((t: any) => !t.parent_task_id);
    }, [data]);

    if (isLoading) {
        return <div className="flex justify-center p-10"><Loader2 className="w-8 h-8 text-[#1E5A7A] animate-spin" /></div>;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const nextWeek = new Date(today);
    nextWeek.setDate(today.getDate() + 7);

    // --- إحصائيات المشاريع ---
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

    // --- إحصائيات المهام ---
    const totalTasks = mainTasks.length;
    const doneTasks = mainTasks.filter(t => t.status === 'Done').length;
    const inProgressTasks = mainTasks.filter(t => t.status === 'In Progress').length;
    const todoTasks = mainTasks.filter(t => (!t.status || t.status === 'To Do')).length;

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

            {/* 🌟 القسم الأول: KPIs للمشاريع 🌟 */}
            <section>
                <h2 className="text-lg font-black text-[#1F2937] mb-4 flex items-center gap-2">
                    <LayoutDashboard className="text-[#1E5A7A]" size={20} /> Project Metrics
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex items-center justify-between hover:shadow-md transition-shadow">
                        <div>
                            <p className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-1">Total Projects</p>
                            <h3 className="text-4xl font-black text-[#1F2937]">{totalProjects}</h3>
                        </div>
                        <div className="w-14 h-14 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-500">
                            <Folder size={28} strokeWidth={2.5} />
                        </div>
                    </div>
                    <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex items-center justify-between hover:shadow-md transition-shadow">
                        <div>
                            <p className="text-sm font-bold text-green-600 uppercase tracking-wider mb-1">Completed</p>
                            <h3 className="text-4xl font-black text-[#1F2937]">{doneProjects}</h3>
                        </div>
                        <div className="w-14 h-14 rounded-2xl bg-green-50 flex items-center justify-center text-green-600">
                            <CheckCircle2 size={28} strokeWidth={2.5} />
                        </div>
                    </div>
                    <div className="bg-gradient-to-br from-indigo-600 to-blue-700 p-6 rounded-3xl shadow-md flex items-center justify-between transform hover:-translate-y-1 transition-transform">
                        <div>
                            <p className="text-sm font-bold text-white/80 uppercase tracking-wider mb-1">Completion Rate</p>
                            <h3 className="text-4xl font-black text-white">{projectCompletionRate}%</h3>
                        </div>
                        <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center text-white backdrop-blur-sm">
                            <TrendingUp size={28} strokeWidth={2.5} />
                        </div>
                    </div>
                </div>
            </section>

            {/* 🌟 القسم الثاني: KPIs للمهام 🌟 */}
            <section>
                <h2 className="text-lg font-black text-[#1F2937] mb-4 flex items-center gap-2">
                    <Target className="text-[#1E5A7A]" size={20} /> Task Metrics
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex items-center justify-between hover:shadow-md transition-shadow">
                        <div>
                            <p className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-1">Total Tasks</p>
                            <h3 className="text-4xl font-black text-[#1F2937]">{totalTasks}</h3>
                        </div>
                        <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center text-gray-400">
                            <Target size={28} strokeWidth={2.5} />
                        </div>
                    </div>
                    <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex items-center justify-between hover:shadow-md transition-shadow">
                        <div>
                            <p className="text-sm font-bold text-green-600 uppercase tracking-wider mb-1">Completed</p>
                            <h3 className="text-4xl font-black text-[#1F2937]">{doneTasks}</h3>
                        </div>
                        <div className="w-14 h-14 rounded-2xl bg-green-50 flex items-center justify-center text-green-600">
                            <CheckCircle2 size={28} strokeWidth={2.5} />
                        </div>
                    </div>
                    <div className="bg-gradient-to-br from-[#1E5A7A] to-[#2A6B8F] p-6 rounded-3xl shadow-md flex items-center justify-between transform hover:-translate-y-1 transition-transform">
                        <div>
                            <p className="text-sm font-bold text-white/80 uppercase tracking-wider mb-1">Completion Rate</p>
                            <h3 className="text-4xl font-black text-white">{taskCompletionRate}%</h3>
                        </div>
                        <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center text-white backdrop-blur-sm">
                            <TrendingUp size={28} strokeWidth={2.5} />
                        </div>
                    </div>
                </div>
            </section>

            {/* 🌟 القسم الثالث: توزيع الحالات 🌟 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* حالات المشاريع */}
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                    <div className="flex items-center gap-3 mb-6">
                        <Activity className="text-indigo-600" size={20} />
                        <h3 className="font-extrabold text-[#1F2937] text-lg">Project Statuses</h3>
                    </div>
                    <div className="space-y-4">
                        <div>
                            <div className="flex justify-between text-sm font-bold mb-2">
                                <span className="text-gray-600">Done</span>
                                <span className="text-green-600">{doneProjects}</span>
                            </div>
                            <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                                <div className="h-full bg-green-500 rounded-full transition-all" style={{ width: `${totalProjects ? (doneProjects / totalProjects) * 100 : 0}%` }}></div>
                            </div>
                        </div>
                        <div>
                            <div className="flex justify-between text-sm font-bold mb-2">
                                <span className="text-gray-600">In Progress</span>
                                <span className="text-blue-600">{inProgressProjects}</span>
                            </div>
                            <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                                <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${totalProjects ? (inProgressProjects / totalProjects) * 100 : 0}%` }}></div>
                            </div>
                        </div>
                        <div>
                            <div className="flex justify-between text-sm font-bold mb-2">
                                <span className="text-gray-600">Planning</span>
                                <span className="text-purple-500">{planningProjects}</span>
                            </div>
                            <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                                <div className="h-full bg-purple-400 rounded-full transition-all" style={{ width: `${totalProjects ? (planningProjects / totalProjects) * 100 : 0}%` }}></div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* حالات المهام */}
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                    <div className="flex items-center gap-3 mb-6">
                        <Activity className="text-[#1E5A7A]" size={20} />
                        <h3 className="font-extrabold text-[#1F2937] text-lg">Task Statuses</h3>
                    </div>
                    <div className="space-y-4">
                        <div>
                            <div className="flex justify-between text-sm font-bold mb-2">
                                <span className="text-gray-600">Done</span>
                                <span className="text-green-600">{doneTasks}</span>
                            </div>
                            <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                                <div className="h-full bg-green-500 rounded-full transition-all" style={{ width: `${totalTasks ? (doneTasks / totalTasks) * 100 : 0}%` }}></div>
                            </div>
                        </div>
                        <div>
                            <div className="flex justify-between text-sm font-bold mb-2">
                                <span className="text-gray-600">In Progress</span>
                                <span className="text-blue-600">{inProgressTasks}</span>
                            </div>
                            <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                                <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${totalTasks ? (inProgressTasks / totalTasks) * 100 : 0}%` }}></div>
                            </div>
                        </div>
                        <div>
                            <div className="flex justify-between text-sm font-bold mb-2">
                                <span className="text-gray-600">To Do</span>
                                <span className="text-gray-400">{todoTasks}</span>
                            </div>
                            <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                                <div className="h-full bg-gray-300 rounded-full transition-all" style={{ width: `${totalTasks ? (todoTasks / totalTasks) * 100 : 0}%` }}></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* 🌟 القسم الرابع: المخاطر (الأولويات والوقت) 🌟 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                {/* مخاطر الأولويات (للمهام) */}
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                    <div className="flex items-center gap-3 mb-6">
                        <AlertTriangle className="text-[#B03052]" size={20} />
                        <h3 className="font-extrabold text-[#1F2937] text-lg">Task Priority Risks</h3>
                    </div>
                    <div className="flex flex-col h-full justify-center gap-4 -mt-4">
                        <div className="flex items-center justify-between p-4 bg-red-50/50 rounded-2xl border border-red-100">
                            <span className="font-bold text-red-600 flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-red-600"></span> High</span>
                            <span className="font-black text-xl text-red-700">{highPriority}</span>
                        </div>
                        <div className="flex items-center justify-between p-4 bg-orange-50/50 rounded-2xl border border-orange-100">
                            <span className="font-bold text-orange-600 flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-orange-600"></span> Medium</span>
                            <span className="font-black text-xl text-orange-700">{mediumPriority}</span>
                        </div>
                        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border border-gray-100">
                            <span className="font-bold text-gray-500 flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-gray-400"></span> Low</span>
                            <span className="font-black text-xl text-gray-600">{lowPriority}</span>
                        </div>
                    </div>
                </div>

                {/* مخاطر الوقت (مدمجة للمشاريع والمهام) */}
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex flex-col">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-3">
                            <Clock className="text-orange-500" size={20} />
                            <h3 className="font-extrabold text-[#1F2937] text-lg">Schedule Risks</h3>
                        </div>
                        <span className="px-3 py-1 bg-orange-50 text-orange-600 text-[10px] font-black rounded-lg uppercase tracking-wider">Timeline</span>
                    </div>

                    <div className="flex flex-col gap-4 flex-1">
                        <div className="p-5 border border-red-100 rounded-2xl bg-red-50/30 flex flex-col hover:bg-red-50 transition-colors">
                            <div className="flex items-center justify-between mb-3">
                                <p className="text-sm font-bold text-red-500 flex items-center gap-2">
                                    <AlertTriangle size={16} /> Overdue
                                </p>
                                <h4 className={`text-2xl font-black ${overdueProjects + overdueTasks > 0 ? 'text-red-600' : 'text-gray-400'}`}>{overdueProjects + overdueTasks}</h4>
                            </div>
                            <div className="flex gap-4 text-xs font-bold text-red-700/70 border-t border-red-100 pt-3">
                                <span>{overdueProjects} Projects</span>
                                <span>{overdueTasks} Tasks</span>
                            </div>
                        </div>

                        <div className="p-5 border border-orange-100 rounded-2xl bg-orange-50/30 flex flex-col hover:bg-orange-50 transition-colors">
                            <div className="flex items-center justify-between mb-3">
                                <p className="text-sm font-bold text-orange-500 flex items-center gap-2">
                                    <CalendarRange size={16} /> Upcoming Deadlines
                                </p>
                                <h4 className={`text-2xl font-black ${upcomingProjects + upcomingTasks > 0 ? 'text-orange-600' : 'text-gray-400'}`}>{upcomingProjects + upcomingTasks}</h4>
                            </div>
                            <div className="flex gap-4 text-xs font-bold text-orange-700/70 border-t border-orange-100 pt-3">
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