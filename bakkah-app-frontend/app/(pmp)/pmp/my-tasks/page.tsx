'use client';

import React from 'react';
import { CheckCircle2, Circle, Clock, Briefcase } from 'lucide-react';
import { useMyTasks } from '@/hooks/pmp/useMyTasks';
import { getStatusUI, getPriorityUI } from '@/components/pmp/project/TableView';
import TaskDetailsSidebar from '@/components/pmp/project/TaskDetailsSidebar';
import { TableSkeleton } from '@/components/pmp/shared/PmpSkeleton';

export default function MyTasksPage() {
    const m = useMyTasks();

    if (m.isLoading) {
        return (
            <div className="max-w-6xl mx-auto pb-8">
                <TableSkeleton />
            </div>
        );
    }

    return (
        <div className="max-w-6xl mx-auto animate-fade-in-up pb-8">
            <div className="mb-8">
                <h1 className="text-3xl font-black text-slate-100 mb-2 flex items-center gap-3">
                    <CheckCircle2 className="text-[#38BDF8]" size={30} />
                    My Tasks
                </h1>
                <p className="text-slate-400 font-medium text-sm">
                    Manage all your assigned tasks across all projects and teams in one place.
                </p>
            </div>

            {m.tasks.length === 0 ? (
                <div className="bg-[#111827] rounded-3xl p-12 text-center border border-white/[0.08] shadow-xl">
                    <div className="w-20 h-20 bg-emerald-500/15 border border-emerald-500/25 text-emerald-400 rounded-full flex items-center justify-center mx-auto mb-4">
                        <CheckCircle2 size={38} />
                    </div>
                    <h3 className="text-xl font-bold text-slate-100 mb-2">You're all caught up!</h3>
                    <p className="text-slate-400 font-medium text-sm">No tasks assigned to you or your teams right now.</p>
                </div>
            ) : (
                <div className="flex flex-col gap-6">
                    {Object.entries(m.groupedTasks).map(([status, statusTasks]) => {
                        if (statusTasks.length === 0) return null;

                        return (
                            <div key={status} className="bg-[#111827] rounded-3xl shadow-xl border border-white/[0.08] overflow-hidden">
                                <div className="px-6 py-4 border-b border-white/[0.08] bg-[#131C2E] flex items-center justify-between">
                                    <h2 className="text-xs font-black text-slate-300 uppercase tracking-widest flex items-center gap-2">
                                        {status === 'In Progress' ? <Clock size={15} className="text-[#38BDF8]" /> :
                                            status === 'Done' ? <CheckCircle2 size={15} className="text-emerald-400" /> :
                                                <Circle size={15} className="text-slate-400" />}
                                        {status}
                                    </h2>
                                    <span className="bg-white/[0.06] text-slate-300 text-xs font-bold px-3 py-0.5 rounded-full border border-white/[0.08]">
                                        {statusTasks.length}
                                    </span>
                                </div>

                                <div className="flex flex-col">
                                    {statusTasks.map((task: any) => (
                                        <div
                                            key={task.id}
                                            onClick={() => m.setSelectedTask(task)}
                                            className="grid grid-cols-12 gap-4 px-6 py-4 items-center hover:bg-white/[0.04] transition-colors border-b border-white/[0.05] last:border-0 group cursor-pointer"
                                        >
                                            <div className="col-span-12 md:col-span-5 flex flex-col gap-1 pr-4">
                                                <span className="font-bold text-sm text-slate-200 group-hover:text-[#38BDF8] transition-colors line-clamp-1">
                                                    {task.title}
                                                </span>
                                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                                                    <Briefcase size={10} />
                                                    {task.projects?.name || 'Unknown Project'}
                                                </span>
                                            </div>

                                            <div className="col-span-4 md:col-span-3">
                                                {getStatusUI(task.status)}
                                            </div>

                                            <div className="col-span-4 md:col-span-2">
                                                {getPriorityUI(task.priority)}
                                            </div>

                                            <div className="col-span-4 md:col-span-2 text-xs font-medium flex items-center justify-end md:justify-start gap-1">
                                                {task.team_id ? (
                                                    <span className="bg-[#1E5A7A]/30 text-[#38BDF8] border border-[#38BDF8]/25 px-2.5 py-1 rounded-lg text-[10px] font-bold">
                                                        Team Task
                                                    </span>
                                                ) : (
                                                    <span className="bg-purple-500/15 text-purple-300 border border-purple-500/25 px-2.5 py-1 rounded-lg text-[10px] font-bold">
                                                        Direct Task
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {m.selectedTask && (
                <TaskDetailsSidebar
                    task={m.selectedTask}
                    isOpen={!!m.selectedTask}
                    onClose={() => m.setSelectedTask(null)}
                    onUpdate={m.handleUpdateTask}
                    onDelete={m.handleDeleteTask}
                    statuses={['To Do', 'In Progress', 'Done']}
                    allTasks={m.tasks}
                    refreshTasks={m.fetchMyTasks}
                />
            )}
        </div>
    );
}