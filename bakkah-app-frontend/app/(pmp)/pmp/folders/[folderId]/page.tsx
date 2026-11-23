'use client';

import React from 'react';
import { List, LayoutTemplate, CalendarDays, FolderOpen, Loader2, LineChart } from 'lucide-react';
import { useFolderPage, FolderViewType } from '@/hooks/pmp/useFolderPage';
import TaskDetailsSidebar from '@/components/pmp/project/TaskDetailsSidebar';
import WorkspaceGanttView from '@/components/pmp/workspace/WorkspaceGanttView';
import WorkspaceTableView from '@/components/pmp/workspace/WorkspaceTableView';
import FolderOverview from '@/components/pmp/workspace/FolderOverview';
import WorkspaceCalendarView from '@/components/pmp/workspace/WorkspaceCalendarView';
import WorkspaceKanbanView from '@/components/pmp/workspace/WorkspaceKanbanView';
import WorkspaceMetricsView from '@/components/pmp/workspace/WorkspaceMetricsView';

export default function FolderPage() {
    const f = useFolderPage();

    const tabs: { id: FolderViewType; label: string; icon?: React.ReactNode }[] = [
        { id: 'overview', label: 'Overview' },
        { id: 'table', label: 'Table', icon: <List size={16} strokeWidth={2.5} /> },
        { id: 'kanban', label: 'Kanban', icon: <LayoutTemplate size={16} strokeWidth={2.5} /> },
        { id: 'gantt', label: 'Folder Gantt', icon: <CalendarDays size={16} strokeWidth={2.5} /> },
        { id: 'calendar', label: 'Calendar', icon: <CalendarDays size={16} strokeWidth={2.5} /> },
        { id: 'metrics', label: 'Metrics', icon: <LineChart size={16} strokeWidth={2.5} /> },
    ];

    const renderActiveView = () => {
        switch (f.activeView) {
            case 'overview':
                return <FolderOverview data={f.masterData} folder={f.folder} />;
            case 'table':
                return (
                    <WorkspaceTableView
                        data={f.masterData}
                        isLoading={f.isLoading}
                        onTaskClick={f.setSelectedTask}
                        onUpdateTask={f.handleUpdateTask}
                        onCreateProject={f.handleCreateProject}
                        onCreateTask={f.handleCreateTask}
                        onCreateSubtask={f.handleCreateSubtask}
                    />
                );
            case 'kanban':
                return <WorkspaceKanbanView data={f.masterData} isLoading={f.isLoading} onUpdateProject={f.handleUpdateProject} />;
            case 'gantt':
                return <WorkspaceGanttView data={f.masterData} spaceId={f.folderId} isLoading={f.isLoading} onTaskClick={f.setSelectedTask} />;
            case 'calendar':
                return <WorkspaceCalendarView data={f.masterData} isLoading={f.isLoading} />;
            case 'metrics':
                return <WorkspaceMetricsView data={f.masterData} isLoading={f.isLoading} />;
            default:
                return <div className="bg-[#111827] rounded-3xl p-10 text-center text-slate-400 border border-white/[0.08]">This view is under construction.</div>;
        }
    };

    if (!f.isStateLoaded) {
        return <div className="flex justify-center items-center h-[calc(100vh-140px)]"><Loader2 className="w-10 h-10 text-[#38BDF8] animate-spin" /></div>;
    }

    return (
        <div className="space-y-6 animate-fade-in-up">
            <div className="relative overflow-hidden bg-gradient-to-br from-[#131C2E] via-[#111827] to-[#0E1422] p-7 rounded-3xl border border-white/[0.08] shadow-xl">
                <div className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 bg-[#1E5A7A]/20 blur-[90px] rounded-full" />
                <div className="relative z-10 flex items-center gap-3.5 mb-2">
                    <div className="p-2.5 bg-[#1E5A7A]/25 border border-[#38BDF8]/25 text-[#38BDF8] rounded-xl">
                        <FolderOpen size={22} strokeWidth={2.5} />
                    </div>
                    <h1 className="text-2xl md:text-3xl font-black text-slate-100 tracking-tight">
                        {f.folder ? f.folder.name : 'Loading Folder...'}
                    </h1>
                </div>
                <p className="relative z-10 text-slate-400 font-medium text-sm max-w-2xl leading-relaxed">
                    Manage projects and tasks inside this folder.
                </p>
            </div>

            <div className="flex items-center gap-1.5 border-b border-white/[0.08] pb-px overflow-x-auto hide-scrollbar">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => f.handleViewChange(tab.id)}
                        className={`flex items-center gap-2 px-4 py-3 text-sm font-bold transition-all border-b-2 whitespace-nowrap rounded-t-xl ${
                            f.activeView === tab.id
                                ? 'border-[#38BDF8] text-[#38BDF8] bg-[#1E5A7A]/15'
                                : 'border-transparent text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                        }`}
                    >
                        {tab.icon}
                        {tab.label}
                    </button>
                ))}
            </div>

            <div>{renderActiveView()}</div>

            <TaskDetailsSidebar
                task={f.selectedTask}
                isOpen={!!f.selectedTask}
                onClose={() => f.setSelectedTask(null)}
                onUpdate={f.handleUpdateTask}
                onDelete={f.handleDeleteTask}
                statuses={['To Do', 'In Progress', 'Done']}
                allTasks={f.masterData.flatMap(folder => folder.projects?.flatMap((p: any) => p.tasks || []) || [])}
                refreshTasks={f.fetchData}
                projects={f.masterData.flatMap(folder => folder.projects || [])}
            />
        </div>
    );
}