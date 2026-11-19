'use client';

import React, { useState, useEffect } from 'react';
// 🌟 ضفنا useSearchParams و useRouter 🌟
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { List, LayoutTemplate, CalendarDays, Calendar, LineChart, Sparkles, AlertTriangle } from 'lucide-react';
import { PmpService } from '@/services/pmp.service';
import CalendarView from '@/components/pmp/project/CalendarView';
import TableView, { getStatusUI } from '@/components/pmp/project/TableView';
import KanbanView from '@/components/pmp/project/KanbanView';
import MetricsView from '@/components/pmp/project/MetricsView';
import GanttView from '@/components/pmp/project/GanttView';
import TaskDetailsSidebar from '@/components/pmp/project/TaskDetailsSidebar';
import { Task, Project } from '@/types/pmp.types';
import { supabase } from '@/lib/supabase';

type ViewType = 'table' | 'kanban' | 'gantt' | 'calendar' | 'metrics' | 'ai';

export default function ProjectPage() {
    const params = useParams();
    const searchParams = useSearchParams(); // 🌟 لقراءة الـ URL
    const router = useRouter(); // 🌟 لتنظيف الـ URL بعدين

    const projectId = params.projectId as string;
    const requestedView = searchParams.get('view') as ViewType; // 🌟 التاب المطلوب من الرابط

    const [activeView, setActiveView] = useState<ViewType>('table');
    const [tasks, setTasks] = useState<Task[]>([]);
    const [project, setProject] = useState<Project | null>(null);
    const [isLoadingData, setIsLoadingData] = useState(true);
    const [isCreatingTask, setIsCreatingTask] = useState(false);
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);
    const [blockedWarning, setBlockedWarning] = useState<{ isOpen: boolean, taskName: string } | null>(null);

    const [teams, setTeams] = useState<any[]>([]);
    const [users, setUsers] = useState<any[]>([]);

    // 🌟 1. قراءة التاب من الرابط أو من الـ localStorage 🌟
    useEffect(() => {
        if (requestedView && ['table', 'kanban', 'gantt', 'calendar', 'metrics', 'ai'].includes(requestedView)) {
            setActiveView(requestedView);
            localStorage.setItem('pmp_saved_project_view', requestedView);
            // مسح الـ query من الرابط عشان يبقى نضيف
            router.replace(`/pmp/projects/${projectId}`);
        } else {
            const savedView = localStorage.getItem('pmp_saved_project_view') as ViewType;
            if (savedView) {
                setActiveView(savedView);
            }
        }
    }, [requestedView, projectId, router]);

    // 🌟 2. دالة بتغير التاب وتحفظه 🌟
    const handleViewChange = (view: ViewType) => {
        setActiveView(view);
        localStorage.setItem('pmp_saved_project_view', view);
    };

    const mainTasks = tasks.filter(t => !t.parent_task_id);
    const projectProgress = mainTasks.length > 0 ? Math.round((mainTasks.filter(t => t.status === 'Done').length / mainTasks.length) * 100) : 0;
    const dynamicProjectStatus = mainTasks.length === 0 ? 'To Do' : (projectProgress === 100 ? 'Done' : 'In Progress');

    // 🌟 ضفنا isInitialLoad عشان نمنع الـ Loader وقت التحديث الخلفي 🌟
    const fetchData = async (isInitialLoad = false) => {
        if (isInitialLoad) setIsLoadingData(true);

        try {
            const fetchedTasks = await PmpService.getTasks(projectId);
            setTasks(fetchedTasks);

            const allProjects = await PmpService.getProjects();
            const currentProj = allProjects.find((p: any) => p.id === projectId);
            if (currentProj) setProject(currentProj);

            const { data: usersData } = await supabase.from('users').select('*');
            if (usersData) setUsers(usersData);

            const { data: teamsData } = await supabase.from('teams').select('*');
            if (teamsData) setTeams(teamsData);

        } catch (error) {
            console.error("Error fetching data:", error);
        } finally {
            if (isInitialLoad) setIsLoadingData(false);
        }
    };

    useEffect(() => {
        if (projectId) fetchData(true); // 🌟 بنبعت true هنا بس، عشان ده أول تحميل 🌟
    }, [projectId]);

    useEffect(() => {
        if (!projectId) return;

        const projectChannel = supabase
            .channel(`project-live-${projectId}`)
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'tasks',
                    filter: `project_id=eq.${projectId}`
                },
                () => {
                    fetchData();
                }
            )
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'task_comments'
                },
                () => {
                    fetchData();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(projectChannel);
        };
    }, [projectId]);

    useEffect(() => {
        if (selectedTask) {
            const updatedTask = tasks.find(t => t.id === selectedTask.id);
            if (updatedTask && JSON.stringify(updatedTask) !== JSON.stringify(selectedTask)) {
                setSelectedTask(updatedTask);
            }
            if (!updatedTask && tasks.length > 0) {
                setSelectedTask(null);
            }
        }
    }, [tasks, selectedTask]);



    const handleCreateTask = async (title: string) => {
        setIsCreatingTask(true);
        try {
            await PmpService.createTask({ title, project_id: projectId, status: 'To Do', priority: 'Medium' });
            fetchData();
        } catch (error) {
            console.error("Error creating task:", error);
        } finally {
            setIsCreatingTask(false);
        }
    };

    // 🌟 دالة تحديث تواريخ المشروع 🌟
    const handleUpdateProjectDates = async (field: 'start_date' | 'due_date', value: string) => {
        if (!project) return;

        // تحديث لحظي في الشاشة
        setProject({ ...project, [field]: value });

        try {
            await PmpService.updateProject(project.id, { [field]: value });
            fetchData();
        } catch (error) {
            console.error("Error updating project dates:", error);
            fetchData(); // لو حصل مشكلة نرجع للداتا القديمة
        }
    };

    const handleUpdateTask = async (taskId: string, field: string, value: string) => {
        // 🌟 1. منع تعديل التواريخ خارج إطار المشروع 🌟
        if ((field === 'start_date' || field === 'due_date') && project) {
            const selectedDate = new Date(value);

            if (project.start_date) {
                const projStart = new Date(project.start_date);
                if (selectedDate < projStart) {
                    setBlockedWarning({ isOpen: true, taskName: `Dates cannot be before project start date (${project.start_date})` });
                    return; // نوقف التحديث
                }
            }

            if (project.due_date) {
                const projDue = new Date(project.due_date);
                if (selectedDate > projDue) {
                    setBlockedWarning({ isOpen: true, taskName: `Dates cannot be after project due date (${project.due_date})` });
                    return; // نوقف التحديث
                }
            }
        }

        // 🌟 2. منع تغيير الحالة لو التاسك معتمد على تاسك مش خلصان 🌟
        if (field === 'status' && value !== 'To Do') {
            const taskToUpdate = tasks.find(t => t.id === taskId);
            if (taskToUpdate && taskToUpdate.depends_on_task_id) {
                const dependentTask = tasks.find(t => t.id === taskToUpdate.depends_on_task_id);
                if (dependentTask && dependentTask.status !== 'Done') {
                    setBlockedWarning({ isOpen: true, taskName: dependentTask.title });
                    return;
                }
            }
        }

        setTasks(prev => prev.map(t => t.id === taskId ? { ...t, [field]: value } : t));
        if (selectedTask?.id === taskId) {
            setSelectedTask((prev: any) => ({ ...prev, [field]: value }));
        }
        try {
            await PmpService.updateTask(taskId, { [field]: value });
        } catch (error) {
            fetchData();
        }
    };

    const handleDeleteTask = async (taskId: string) => {
        setTasks(prev => prev.filter(t => t.id !== taskId));
        setSelectedTask(null);
        try {
            await PmpService.deleteTask(taskId);
        } catch (error) {
            fetchData();
        }
    };

    const handleAddStatus = async (newStatus: string) => {
        if (!project || !newStatus.trim()) return;
        const currentStatuses = project.statuses || ['To Do', 'In Progress', 'Done'];
        if (currentStatuses.includes(newStatus.trim())) return;

        const updatedStatuses = [...currentStatuses, newStatus.trim()];
        setProject({ ...project, statuses: updatedStatuses });

        try {
            await PmpService.updateProject(projectId, { statuses: updatedStatuses });
        } catch (error) {
            setProject({ ...project, statuses: currentStatuses });
        }
    };

    const handleDeleteStatus = async (statusToDelete: string) => {
        if (!project) return;
        const currentStatuses = project.statuses || ['To Do', 'In Progress', 'Done'];
        const updatedStatuses = currentStatuses.filter(s => s !== statusToDelete);
        
        setProject({ ...project, statuses: updatedStatuses });

        try {
            await PmpService.updateProject(projectId, { statuses: updatedStatuses });
        } catch (error) {
            setProject({ ...project, statuses: currentStatuses }); // التراجع في حالة الفشل
        }
    };

    const handleCreateSubtask = async (parentTaskId: string, title: string) => {
        try {
            await PmpService.createTask({ title, project_id: projectId, parent_task_id: parentTaskId, status: 'To Do', priority: 'Medium' });
            fetchData();
        } catch (error) {
            console.error("Error creating subtask:", error);
        }
    };

    const renderActiveView = () => {
        switch (activeView) {
            case 'table':
                return <TableView
                    tasks={mainTasks}
                    allTasks={tasks}
                    isLoading={isLoadingData}
                    onUpdate={handleUpdateTask}
                    onCreate={handleCreateTask}
                    onCreateSubtask={handleCreateSubtask} // 🌟 ضفنا دي هنا 🌟
                    isCreating={isCreatingTask}
                    onTaskClick={setSelectedTask}
                    statuses={project?.statuses || ['To Do', 'In Progress', 'Done']}
                />;
            case 'kanban':
                return <KanbanView tasks={mainTasks} allTasks={tasks} isLoading={isLoadingData} onUpdate={handleUpdateTask} onTaskClick={setSelectedTask} statuses={project?.statuses || ['To Do', 'In Progress', 'Done']} onAddStatus={handleAddStatus} onDeleteStatus={handleDeleteStatus} />;
            case 'gantt':
                // 🌟 ضفنا project={project} هنا 🌟
                return <GanttView tasks={mainTasks} project={project} isLoading={isLoadingData} onTaskClick={setSelectedTask} onUpdate={handleUpdateTask} users={users} teams={teams} />;
            case 'calendar':
                return <CalendarView tasks={mainTasks} isLoading={isLoadingData} onTaskClick={setSelectedTask} />;
            case 'metrics':
                return <MetricsView tasks={mainTasks} isLoading={isLoadingData} />;
            case 'ai':
                return (
                    <div className="bg-gradient-to-br from-[#1E5A7A]/5 to-[#B03052]/5 rounded-3xl shadow-sm border border-[#1E5A7A]/10 p-8 flex flex-col items-center justify-center min-h-[400px] animate-fade-in-up">
                        <Sparkles className="w-16 h-16 text-[#B03052]/40 mb-4" strokeWidth={1.5} />
                        <h3 className="text-xl font-bold text-[#1E5A7A]">AI Project Health & WBS</h3>
                        <div className="mt-4 px-4 py-1.5 bg-gradient-to-r from-[#1E5A7A] to-[#2A6B8F] text-white text-xs font-bold rounded-full uppercase tracking-widest shadow-sm">Coming Soon</div>
                    </div>
                );
            default: return null;
        }
    };

    return (
        <div className="space-y-6">
            <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 animate-fade-in-up">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
                    <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                            <h1 className="text-3xl font-black text-[#1F2937] tracking-tight">{project ? project.name : 'Loading...'}</h1>
                            {project && getStatusUI(dynamicProjectStatus)}
                        </div>
                        <p className="text-gray-500 font-medium text-sm max-w-2xl leading-relaxed mb-4">Manage your tasks, track progress, and collaborate seamlessly.</p>

                        {/* 🌟 مكان تحديد تواريخ المشروع 🌟 */}
                        {project && (
                            <div className="flex items-center gap-3 bg-gray-50 w-fit px-4 py-2 rounded-xl border border-gray-100">
                                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Project Timeline:</span>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="date"
                                        // 🌟 فرمتة التاريخ عشان الـ Input يفهمه 🌟
                                        value={project.start_date ? new Date(project.start_date).toISOString().split('T')[0] : ''}
                                        max={project.due_date ? new Date(project.due_date).toISOString().split('T')[0] : undefined}
                                        onChange={(e) => handleUpdateProjectDates('start_date', e.target.value)}
                                        className="bg-white border border-gray-200 rounded-md px-2 py-1 text-xs font-bold text-[#1E5A7A] focus:outline-none focus:border-[#1E5A7A] cursor-pointer"
                                    />
                                    <span className="text-gray-400 font-medium text-sm">to</span>
                                    <input
                                        type="date"
                                        value={project.due_date ? new Date(project.due_date).toISOString().split('T')[0] : ''}
                                        min={project.start_date ? new Date(project.start_date).toISOString().split('T')[0] : undefined}
                                        onChange={(e) => handleUpdateProjectDates('due_date', e.target.value)}
                                        className="bg-white border border-gray-200 rounded-md px-2 py-1 text-xs font-bold text-[#1E5A7A] focus:outline-none focus:border-[#1E5A7A] cursor-pointer"
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="w-full md:w-64 bg-gray-50 p-5 rounded-2xl border border-gray-100 shrink-0">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-bold text-gray-700">Progress</span>
                            <span className="text-sm font-black text-[#1E5A7A]">{projectProgress}%</span>
                        </div>
                        <div className="w-full h-2.5 bg-gray-200 rounded-full overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-[#1E5A7A] to-[#2A6B8F] rounded-full transition-all duration-1000" style={{ width: `${projectProgress}%` }}></div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex items-center gap-2 border-b border-gray-200 pb-px overflow-x-auto hide-scrollbar">
                <button onClick={() => handleViewChange('table')} className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold transition-all border-b-2 whitespace-nowrap ${activeView === 'table' ? 'border-[#1E5A7A] text-[#1E5A7A]' : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-t-xl'}`}><List size={18} strokeWidth={2.5} /> Table</button>
                <button onClick={() => handleViewChange('kanban')} className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold transition-all border-b-2 whitespace-nowrap ${activeView === 'kanban' ? 'border-[#1E5A7A] text-[#1E5A7A]' : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-t-xl'}`}><LayoutTemplate size={18} strokeWidth={2.5} /> Kanban</button>
                <button onClick={() => handleViewChange('gantt')} className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold transition-all border-b-2 whitespace-nowrap ${activeView === 'gantt' ? 'border-[#1E5A7A] text-[#1E5A7A]' : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-t-xl'}`}><CalendarDays size={18} strokeWidth={2.5} /> Gantt</button>
                <button onClick={() => handleViewChange('calendar')} className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold transition-all border-b-2 whitespace-nowrap ${activeView === 'calendar' ? 'border-[#1E5A7A] text-[#1E5A7A]' : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-t-xl'}`}><Calendar size={18} strokeWidth={2.5} /> Calendar</button>
                <button onClick={() => handleViewChange('metrics')} className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold transition-all border-b-2 whitespace-nowrap ${activeView === 'metrics' ? 'border-[#1E5A7A] text-[#1E5A7A]' : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-t-xl'}`}><LineChart size={18} strokeWidth={2.5} /> Metrics</button>
                <button onClick={() => handleViewChange('ai')} className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold transition-all border-b-2 whitespace-nowrap ${activeView === 'ai' ? 'border-[#B03052] text-[#B03052]' : 'border-transparent text-gray-500 hover:text-[#B03052] hover:bg-red-50 rounded-t-xl'}`}><Sparkles size={18} strokeWidth={2.5} /> AI Health</button>
            </div>

            <div>{renderActiveView()}</div>

            <TaskDetailsSidebar
                task={selectedTask}
                isOpen={!!selectedTask}
                onClose={() => setSelectedTask(null)}
                onUpdate={handleUpdateTask}
                onDelete={handleDeleteTask}
                statuses={project?.statuses || ['To Do', 'In Progress', 'Done']}
                allTasks={tasks}
                refreshTasks={fetchData}
            />

            {blockedWarning && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className="fixed inset-0 bg-[#1F2937]/60 backdrop-blur-sm transition-opacity" onClick={() => setBlockedWarning(null)} />
                    <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-sm p-8 text-center animate-fade-in-up z-10">
                        <div className="w-16 h-16 bg-orange-50 text-orange-500 rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-sm border border-orange-100">
                            <AlertTriangle size={32} strokeWidth={2.5} />
                        </div>
                        <h3 className="text-2xl font-black text-[#1F2937] mb-2">Task Blocked!</h3>
                        <p className="text-sm text-gray-500 font-medium mb-8 leading-relaxed">
                            Cannot start or complete this task. It is currently blocked by:
                            <span className="font-black text-[#1E5A7A] mt-2 block p-2 bg-blue-50/50 rounded-lg border border-blue-100">
                                "{blockedWarning.taskName}"
                            </span>
                        </p>
                        <button onClick={() => setBlockedWarning(null)} className="w-full px-5 py-3.5 bg-gray-50 text-gray-700 font-bold rounded-xl hover:bg-gray-100 transition-colors border border-gray-200 shadow-sm">
                            Understood
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}