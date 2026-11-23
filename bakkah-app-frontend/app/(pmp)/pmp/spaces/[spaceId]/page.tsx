'use client';

import React from 'react';
import { List, LayoutTemplate, CalendarDays, Loader2, LineChart, Layers } from 'lucide-react';
import { useSpacePage, SpaceViewType } from '@/hooks/pmp/useSpacePage';
import TaskDetailsSidebar from '@/components/pmp/project/TaskDetailsSidebar';
import WorkspaceGanttView from '@/components/pmp/workspace/WorkspaceGanttView';
import WorkspaceTableView from '@/components/pmp/workspace/WorkspaceTableView';
import SpaceOverview from '@/components/pmp/workspace/SpaceOverview';
import WorkspaceCalendarView from '@/components/pmp/workspace/WorkspaceCalendarView';
import WorkspaceKanbanView from '@/components/pmp/workspace/WorkspaceKanbanView';
import WorkspaceMetricsView from '@/components/pmp/workspace/WorkspaceMetricsView';

export default function SpacePage() {
    const s = useSpacePage();

    const tabs: { id: SpaceViewType; label: string; icon?: React.ReactNode }[] = [
        { id: 'overview', label: 'Overview' },
        { id: 'table', label: 'Table', icon: <List size={16} strokeWidth={2.5} /> },
        { id: 'kanban', label: 'Kanban', icon: <LayoutTemplate size={16} strokeWidth={2.5} /> },
        { id: 'gantt', label: 'Master Gantt', icon: <CalendarDays size={16} strokeWidth={2.5} /> },
        { id: 'calendar', label: 'Calendar', icon: <CalendarDays size={16} strokeWidth={2.5} /> },
        { id: 'metrics', label: 'Metrics', icon: <LineChart size={16} strokeWidth={2.5} /> },
    ];

    const renderActiveView = () => {
        switch (s.activeView) {
            case 'overview':
                return <SpaceOverview data={s.masterData} space={s.space} />;
            case 'table':
                return (
                    <WorkspaceTableView
                        data={s.masterData}
                        isLoading={s.isLoading}
                        onTaskClick={s.setSelectedTask}
                        onUpdateTask={s.handleUpdateTask}
                        onCreateFolder={s.handleCreateFolder}
                        onCreateProject={s.handleCreateProject}
                        onCreateTask={s.handleCreateTask}
                        onCreateSubtask={s.handleCreateSubtask}
                    />
                );
            case 'kanban':
                return <WorkspaceKanbanView data={s.masterData} isLoading={s.isLoading} onUpdateProject={s.handleUpdateProject} />;
            case 'gantt':
                return <WorkspaceGanttView data={s.masterData} spaceId={s.spaceId} isLoading={s.isLoading} onTaskClick={s.setSelectedTask} />;
            case 'calendar':
                return <WorkspaceCalendarView data={s.masterData} isLoading={s.isLoading} />;
            case 'metrics':
                return <WorkspaceMetricsView data={s.masterData} isLoading={s.isLoading} />;
            default:
                return null;
        }
    };

    if (!s.isStateLoaded) {
        return <div className="flex justify-center items-center h-[calc(100vh-140px)]"><Loader2 className="w-10 h-10 text-[#38BDF8] animate-spin" /></div>;
    }

    return (
        <div className="space-y-6">
            <div className="relative overflow-hidden bg-gradient-to-br from-[#131C2E] via-[#111827] to-[#0E1422] p-7 rounded-3xl border border-white/[0.08] shadow-xl animate-fade-in-up">
                <div className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 bg-[#1E5A7A]/20 blur-[90px] rounded-full" />
                <div className="relative z-10 flex items-center gap-3.5 mb-2">
                    <div className="p-2.5 bg-[#1E5A7A]/25 border border-[#38BDF8]/25 text-[#38BDF8] rounded-xl">
                        <Layers size={22} strokeWidth={2.5} />
                    </div>
                    <h1 className="text-2xl md:text-3xl font-black text-slate-100 tracking-tight">
                        {s.space ? s.space.name : 'Workspace Overview'}
                    </h1>
                </div>
                <p className="relative z-10 text-slate-400 font-medium text-sm max-w-2xl leading-relaxed">
                    View all projects, folders, and tasks across this entire workspace.
                </p>
            </div>

            <div className="flex items-center gap-1.5 border-b border-white/[0.08] pb-px overflow-x-auto hide-scrollbar">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => s.handleViewChange(tab.id)}
                        className={`flex items-center gap-2 px-4 py-3 text-sm font-bold transition-all border-b-2 whitespace-nowrap rounded-t-xl ${
                            s.activeView === tab.id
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
                task={s.selectedTask}
                isOpen={!!s.selectedTask}
                onClose={() => s.setSelectedTask(null)}
                onUpdate={s.handleUpdateTask}
                onDelete={s.handleDeleteTask}
                statuses={['To Do', 'In Progress', 'Done']}
                allTasks={s.masterData.flatMap(folder => folder.projects?.flatMap((p: any) => p.tasks || []) || [])}
                refreshTasks={s.fetchData}
                projects={s.masterData.flatMap(folder => folder.projects || [])}
            />
        </div>
    );
}