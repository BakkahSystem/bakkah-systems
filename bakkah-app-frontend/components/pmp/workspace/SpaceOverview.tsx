// components/pmp/workspace/SpaceOverview.tsx
import React from 'react';
import { Folder, LayoutDashboard, CheckCircle2, Circle, AlertCircle, Loader2 } from 'lucide-react';

export default function SpaceOverview({ data, space }: { data: any[]; space: any }) {
    if (!data) return null;

    const totalFolders = data.length;
    let totalProjects = 0;
    let totalTasks = 0;
    let completedTasks = 0;
    let inProgressTasks = 0;
    let todoTasks = 0;
    let overdueTasks = 0;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    data.forEach(folder => {
        if (folder.projects) {
            totalProjects += folder.projects.length;
            folder.projects.forEach((project: any) => {
                if (project.tasks) {
                    const mainTasks = project.tasks.filter((t: any) => !t.parent_task_id);
                    totalTasks += mainTasks.length;

                    mainTasks.forEach((task: any) => {
                        if (task.status === 'Done') completedTasks++;
                        else if (task.status === 'In Progress') inProgressTasks++;
                        else todoTasks++;

                        if (task.due_date && task.status !== 'Done') {
                            const dueDate = new Date(task.due_date);
                            if (dueDate < today) overdueTasks++;
                        }
                    });
                }
            });
        }
    });

    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    return (
        <div className="space-y-6 animate-fade-in-up">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="bg-[#111827] p-6 rounded-2xl border border-white/[0.08] flex flex-col shadow-lg">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 bg-[#1E5A7A]/25 border border-[#38BDF8]/20 text-[#38BDF8] rounded-xl">
                            <Folder size={19} strokeWidth={2.5} />
                        </div>
                        <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Total Folders</h3>
                    </div>
                    <p className="text-4xl font-black text-slate-100">{totalFolders}</p>
                </div>

                <div className="bg-[#111827] p-6 rounded-2xl border border-white/[0.08] flex flex-col shadow-lg">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 bg-indigo-500/15 border border-indigo-500/25 text-indigo-400 rounded-xl">
                            <LayoutDashboard size={19} strokeWidth={2.5} />
                        </div>
                        <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Total Projects</h3>
                    </div>
                    <p className="text-4xl font-black text-slate-100">{totalProjects}</p>
                </div>

                <div className="bg-[#111827] p-6 rounded-2xl border border-white/[0.08] flex flex-col shadow-lg">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 bg-emerald-500/15 border border-emerald-500/25 text-emerald-400 rounded-xl">
                            <CheckCircle2 size={19} strokeWidth={2.5} />
                        </div>
                        <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Completion</h3>
                    </div>
                    <p className="text-4xl font-black text-slate-100">{completionRate}%</p>
                    <p className="text-xs font-bold text-slate-500 mt-2">{completedTasks} of {totalTasks} tasks done</p>
                </div>

                <div className="bg-[#111827] p-6 rounded-2xl border border-[#B03052]/30 flex flex-col relative overflow-hidden shadow-lg">
                    <div className="absolute -right-4 -top-4 w-24 h-24 bg-[#B03052]/20 rounded-full blur-2xl z-0" />
                    <div className="relative z-10">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-2.5 bg-[#B03052]/20 border border-[#B03052]/30 text-[#F43F5E] rounded-xl">
                                <AlertCircle size={19} strokeWidth={2.5} />
                            </div>
                            <h3 className="text-[11px] font-black text-[#F43F5E] uppercase tracking-widest">Overdue Tasks</h3>
                        </div>
                        <p className="text-4xl font-black text-[#F43F5E]">{overdueTasks}</p>
                    </div>
                </div>
            </div>

            <div className="bg-[#111827] p-6 rounded-2xl border border-white/[0.08] shadow-lg">
                <h3 className="text-xs font-black text-slate-300 uppercase tracking-widest mb-5">
                    Tasks by Status (Across Workspace)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-4 rounded-xl border border-white/[0.07] bg-white/[0.03] flex items-center justify-between">
                        <div className="flex items-center gap-2 text-slate-300 font-bold text-sm"><Circle size={16} /> To Do</div>
                        <span className="text-xl font-black text-slate-100">{todoTasks}</span>
                    </div>
                    <div className="p-4 rounded-xl border border-[#38BDF8]/25 bg-[#1E5A7A]/15 flex items-center justify-between">
                        <div className="flex items-center gap-2 text-[#38BDF8] font-bold text-sm"><Loader2 size={16} /> In Progress</div>
                        <span className="text-xl font-black text-[#38BDF8]">{inProgressTasks}</span>
                    </div>
                    <div className="p-4 rounded-xl border border-emerald-500/25 bg-emerald-500/10 flex items-center justify-between">
                        <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm"><CheckCircle2 size={16} /> Done</div>
                        <span className="text-xl font-black text-emerald-400">{completedTasks}</span>
                    </div>
                </div>
            </div>
        </div>
    );
}