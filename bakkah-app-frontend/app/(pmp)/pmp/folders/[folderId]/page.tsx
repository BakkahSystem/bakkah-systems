// app/(main)/pmp/folders/[folderId]/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { List, LayoutTemplate, CalendarDays, FolderOpen, Loader2 } from 'lucide-react';
import { PmpService } from '@/services/pmp.service';

import TaskDetailsSidebar from '@/components/pmp/project/TaskDetailsSidebar';
import WorkspaceGanttView from '@/components/pmp/workspace/WorkspaceGanttView';
import WorkspaceTableView from '@/components/pmp/workspace/WorkspaceTableView';
import FolderOverview from '@/components/pmp/workspace/FolderOverview';
import WorkspaceCalendarView from '@/components/pmp/workspace/WorkspaceCalendarView';
import WorkspaceKanbanView from '@/components/pmp/workspace/WorkspaceKanbanView';
import WorkspaceMetricsView from '@/components/pmp/workspace/WorkspaceMetricsView';
import { LineChart } from 'lucide-react'; // ضيفيها مع باقي الأيقونات اللي فوق

type ViewType = 'overview' | 'table' | 'kanban' | 'gantt' | 'calendar' | 'metrics';

export default function FolderPage() {
    const params = useParams();
    const folderId = params.folderId as string;

    const [folder, setFolder] = useState<any>(null);
    const [masterData, setMasterData] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedTask, setSelectedTask] = useState<any>(null);
    const [activeView, setActiveView] = useState<ViewType>('overview');
    const [isStateLoaded, setIsStateLoaded] = useState(false);

    useEffect(() => {
        const savedView = localStorage.getItem('pmp_saved_space_view') as ViewType;
        if (savedView) setActiveView(savedView);
        setIsStateLoaded(true);
    }, []);

    const handleViewChange = (view: ViewType) => {
        setActiveView(view);
        localStorage.setItem('pmp_saved_space_view', view);
    };

    const fetchData = async (isInitialLoad = false) => {
        if (isInitialLoad) setIsLoading(true);
        try {
            const data = await PmpService.getFolderMasterGantt(folderId);
            setMasterData(data);
            if (data && data.length > 0) {
                // حفظنا الـ space_id عشان نحتاجه في إنشاء المشروع
                setFolder({ id: data[0].id, name: data[0].name, space_id: data[0].space_id });
            }
        } catch (error) {
            console.error("Error fetching folder data:", error);
        } finally {
            if (isInitialLoad) setIsLoading(false);
        }
    };

    useEffect(() => {
        if (folderId) fetchData(true);
    }, [folderId]);

    useEffect(() => {
        if (selectedTask && masterData.length > 0) {
            const allCurrentTasks = masterData.flatMap(folder => folder.projects?.flatMap((p: any) => p.tasks || []) || []);
            const updatedTask = allCurrentTasks.find(t => t.id === selectedTask.id);
            if (updatedTask && JSON.stringify(updatedTask) !== JSON.stringify(selectedTask)) {
                setSelectedTask(updatedTask);
            }
            if (!updatedTask) setSelectedTask(null);
        }
    }, [masterData, selectedTask]);

    // 🌟 دوال الإضافة الجديدة في الخلفية 🌟
    const handleUpdateTask = async (taskId: string, field: string, value: any) => {
        try {
            await PmpService.updateTask(taskId, { [field]: value });
            fetchData();
        } catch (error) { console.error(error); }
    };

    const handleCreateProject = async (folderId: string, name: string) => {
        try {
            await PmpService.createProject({ name, folder_id: folderId, space_id: folder?.space_id });
            fetchData();
        } catch (error) { console.error(error); }
    };

    const handleUpdateProject = async (projectId: string, field: string, value: string) => {
        try {
            // تحديث محلي سريع لو عايزة تتجنبي الوميض (optimistic update)
            setMasterData(prev => prev.map(folder => ({
                ...folder,
                projects: folder.projects?.map((p: any) => p.id === projectId ? { ...p, [field]: value } : p)
            })));

            await PmpService.updateProject(projectId, { [field]: value });
            fetchData();
        } catch (error) {
            console.error("Error updating project:", error);
            fetchData(); // تراجع لو فشل
        }
    };

    const handleCreateTask = async (projectId: string, title: string) => {
        try {
            await PmpService.createTask({ title, project_id: projectId, status: 'To Do', priority: 'Medium' });
            fetchData();
        } catch (error) { console.error(error); }
    };

    const handleCreateSubtask = async (parentTaskId: string, projectId: string, title: string) => {
        try {
            await PmpService.createTask({ title, project_id: projectId, parent_task_id: parentTaskId, status: 'To Do', priority: 'Medium' });
            fetchData();
        } catch (error) { console.error(error); }
    };

    const renderActiveView = () => {
        switch (activeView) {
            case 'overview':
                return <FolderOverview data={masterData} folder={folder} />;
            case 'table':
                return (
                    <WorkspaceTableView
                        data={masterData}
                        isLoading={isLoading}
                        onTaskClick={setSelectedTask}
                        onUpdateTask={handleUpdateTask}
                        onCreateProject={handleCreateProject}
                        onCreateTask={handleCreateTask}
                        onCreateSubtask={handleCreateSubtask}
                    />
                );
            case 'kanban':
                return <WorkspaceKanbanView data={masterData} isLoading={isLoading} onUpdateProject={handleUpdateProject} />;
            case 'gantt':
                return <WorkspaceGanttView data={masterData} spaceId={folderId} isLoading={isLoading} onTaskClick={setSelectedTask} />;
            case 'calendar':
                return <WorkspaceCalendarView data={masterData} isLoading={isLoading} />;
            case 'metrics':
                return <WorkspaceMetricsView data={masterData} isLoading={isLoading} />;
            default:
                return <div className="bg-white rounded-3xl p-10 text-center text-gray-500 border border-gray-100">This view is under construction.</div>;
        }
    };

    if (!isStateLoaded) {
        return <div className="flex justify-center items-center h-[calc(100vh-100px)]"><Loader2 className="w-10 h-10 text-[#1E5A7A] animate-spin" /></div>;
    }

    return (
        <div className="space-y-6 animate-fade-in-up">
            <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-blue-50 text-[#1E5A7A] rounded-lg"><FolderOpen size={24} strokeWidth={2.5} /></div>
                    <h1 className="text-3xl font-black text-[#1F2937] tracking-tight">{folder ? folder.name : 'Loading Folder...'}</h1>
                </div>
                <p className="text-gray-500 font-medium text-sm max-w-2xl leading-relaxed mb-6">Manage projects and tasks inside this folder.</p>
            </div>

            <div className="flex items-center gap-2 border-b border-gray-200 pb-px overflow-x-auto hide-scrollbar">
                <button onClick={() => handleViewChange('overview')} className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold transition-all border-b-2 whitespace-nowrap ${activeView === 'overview' ? 'border-[#1E5A7A] text-[#1E5A7A]' : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-t-xl'}`}>Overview</button>
                <button onClick={() => handleViewChange('table')} className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold transition-all border-b-2 whitespace-nowrap ${activeView === 'table' ? 'border-[#1E5A7A] text-[#1E5A7A]' : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-t-xl'}`}><List size={18} strokeWidth={2.5} /> Table</button>
                <button onClick={() => handleViewChange('kanban')} className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold transition-all border-b-2 whitespace-nowrap ${activeView === 'kanban' ? 'border-[#1E5A7A] text-[#1E5A7A]' : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-t-xl'}`}><LayoutTemplate size={18} strokeWidth={2.5} /> Kanban</button>
                <button onClick={() => handleViewChange('gantt')} className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold transition-all border-b-2 whitespace-nowrap ${activeView === 'gantt' ? 'border-[#1E5A7A] text-[#1E5A7A]' : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-t-xl'}`}><CalendarDays size={18} strokeWidth={2.5} /> Folder Gantt</button>
                <button onClick={() => handleViewChange('calendar')} className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold transition-all border-b-2 whitespace-nowrap ${activeView === 'calendar' ? 'border-[#1E5A7A] text-[#1E5A7A]' : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-t-xl'}`}><CalendarDays size={18} strokeWidth={2.5} /> Calendar</button>
                <button onClick={() => handleViewChange('metrics')} className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold transition-all border-b-2 whitespace-nowrap ${activeView === 'metrics' ? 'border-[#1E5A7A] text-[#1E5A7A]' : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-t-xl'}`}><LineChart size={18} strokeWidth={2.5} /> Metrics</button>
            </div>

            <div>{renderActiveView()}</div>

            <TaskDetailsSidebar
                task={selectedTask}
                isOpen={!!selectedTask}
                onClose={() => setSelectedTask(null)}
                onUpdate={handleUpdateTask}
                onDelete={async (taskId: string) => {
                    try {
                        await PmpService.deleteTask(taskId);
                        setSelectedTask(null);
                        fetchData();
                    } catch (error) { console.error(error); }
                }}
                statuses={['To Do', 'In Progress', 'Done']}
                allTasks={masterData.flatMap(f => f.projects?.flatMap((p: any) => p.tasks || []) || [])}
                refreshTasks={fetchData}
            />
        </div>
    );
}
