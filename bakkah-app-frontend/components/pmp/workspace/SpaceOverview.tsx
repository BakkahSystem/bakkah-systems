// components/pmp/workspace/SpaceOverview.tsx
import React from 'react';
import { Folder, LayoutDashboard, CheckCircle2, Circle, AlertCircle, Loader2 } from 'lucide-react';

export default function SpaceOverview({ data, space }: { data: any[], space: any }) {
    if (!data) return null;

    let totalFolders = data.length;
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
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 bg-blue-50 text-[#1E5A7A] rounded-xl"><Folder size={20} strokeWidth={2.5} /></div>
                        <h3 className="text-xs font-black text-gray-500 uppercase tracking-wider">Total Folders</h3>
                    </div>
                    <p className="text-4xl font-black text-[#1F2937]">{totalFolders}</p>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl"><LayoutDashboard size={20} strokeWidth={2.5} /></div>
                        <h3 className="text-xs font-black text-gray-500 uppercase tracking-wider">Total Projects</h3>
                    </div>
                    <p className="text-4xl font-black text-[#1F2937]">{totalProjects}</p>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 bg-green-50 text-green-600 rounded-xl"><CheckCircle2 size={20} strokeWidth={2.5} /></div>
                        <h3 className="text-xs font-black text-gray-500 uppercase tracking-wider">Completion</h3>
                    </div>
                    <p className="text-4xl font-black text-[#1F2937]">{completionRate}%</p>
                    <p className="text-xs font-bold text-gray-400 mt-2">{completedTasks} of {totalTasks} tasks done</p>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-red-100 flex flex-col relative overflow-hidden">
                    <div className="absolute -right-4 -top-4 w-24 h-24 bg-red-50 rounded-full blur-2xl z-0"></div>
                    <div className="relative z-10">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-2.5 bg-red-100 text-red-600 rounded-xl"><AlertCircle size={20} strokeWidth={2.5} /></div>
                            <h3 className="text-xs font-black text-red-500 uppercase tracking-wider">Overdue Tasks</h3>
                        </div>
                        <p className="text-4xl font-black text-red-600">{overdueTasks}</p>
                    </div>
                </div>
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <h3 className="text-sm font-black text-[#1F2937] uppercase tracking-wider mb-6">Tasks by Status (Across Workspace)</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-4 rounded-xl border border-gray-100 bg-gray-50 flex items-center justify-between">
                        <div className="flex items-center gap-2 text-gray-600 font-bold text-sm"><Circle size={16} /> To Do</div>
                        <span className="text-xl font-black text-[#1F2937]">{todoTasks}</span>
                    </div>
                    <div className="p-4 rounded-xl border border-blue-100 bg-blue-50/50 flex items-center justify-between">
                        <div className="flex items-center gap-2 text-blue-600 font-bold text-sm"><Loader2 size={16} /> In Progress</div>
                        <span className="text-xl font-black text-blue-700">{inProgressTasks}</span>
                    </div>
                    <div className="p-4 rounded-xl border border-green-100 bg-green-50/50 flex items-center justify-between">
                        <div className="flex items-center gap-2 text-green-600 font-bold text-sm"><CheckCircle2 size={16} /> Done</div>
                        <span className="text-xl font-black text-green-700">{completedTasks}</span>
                    </div>
                </div>
            </div>
        </div>
    );
}