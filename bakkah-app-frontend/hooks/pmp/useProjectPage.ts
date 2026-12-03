'use client';

import { useState, useEffect } from 'react';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { PmpService } from '@/services/pmp.service';
import { Task, Project } from '@/types/pmp.types';
import { supabase } from '@/lib/supabase';
import { pmpCache } from '@/lib/pmpCache';

export type ProjectViewType = 'table' | 'kanban' | 'gantt' | 'calendar' | 'metrics' | 'cost' | 'ai';

const VALID_VIEWS: ProjectViewType[] = ['table', 'kanban', 'gantt', 'calendar', 'metrics', 'cost', 'ai'];

export function useProjectPage() {
    const params = useParams();
    const searchParams = useSearchParams();
    const router = useRouter();

    const projectId = params.projectId as string;
    const requestedView = searchParams.get('view') as ProjectViewType;
    const cacheKey = `project_${projectId}`;
    const cached = pmpCache.get<{ tasks: Task[]; project: Project | null; users: any[]; teams: any[] }>(cacheKey);

    const [activeView, setActiveView] = useState<ProjectViewType>('table');
    const [tasks, setTasks] = useState<Task[]>(cached?.tasks || []);
    const [project, setProject] = useState<Project | null>(cached?.project || null);
    const [isLoadingData, setIsLoadingData] = useState(!cached);
    const [isCreatingTask, setIsCreatingTask] = useState(false);
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);
    const [blockedWarning, setBlockedWarning] = useState<{ isOpen: boolean; taskName: string } | null>(null);

    const [teams, setTeams] = useState<any[]>(cached?.teams || []);
    const [users, setUsers] = useState<any[]>(cached?.users || []);

    useEffect(() => {
        if (requestedView && VALID_VIEWS.includes(requestedView)) {
            setActiveView(requestedView);
            localStorage.setItem('pmp_saved_project_view', requestedView);
            router.replace(`/pmp/projects/${projectId}`);
        } else {
            const savedView = localStorage.getItem('pmp_saved_project_view') as ProjectViewType;
            if (savedView && VALID_VIEWS.includes(savedView)) {
                setActiveView(savedView);
            }
        }
    }, [requestedView, projectId, router]);

    const handleViewChange = (view: ProjectViewType) => {
        setActiveView(view);
        localStorage.setItem('pmp_saved_project_view', view);
    };

    const mainTasks = tasks.filter(t => !t.parent_task_id);
    const projectProgress = mainTasks.length > 0 ? Math.round((mainTasks.filter(t => t.status === 'Done').length / mainTasks.length) * 100) : 0;
    const dynamicProjectStatus = mainTasks.length === 0 ? 'To Do' : (projectProgress === 100 ? 'Done' : 'In Progress');

    const fetchData = async (isInitialLoad = false) => {
        if (isInitialLoad && !pmpCache.has(cacheKey)) setIsLoadingData(true);

        try {
            const [fetchedTasks, allProjects, usersRes, teamsRes] = await Promise.all([
                PmpService.getTasks(projectId),
                PmpService.getProjects(),
                supabase.from('users').select('*'),
                supabase.from('teams').select('*')
            ]);

            const currentProj = allProjects.find((p: any) => p.id === projectId) || null;
            const usersData = usersRes.data || [];
            const teamsData = teamsRes.data || [];

            setTasks(fetchedTasks);
            if (currentProj) setProject(currentProj);
            setUsers(usersData);
            setTeams(teamsData);

            pmpCache.set(cacheKey, {
                tasks: fetchedTasks,
                project: currentProj,
                users: usersData,
                teams: teamsData
            });
        } catch (error) {
            console.error("Error fetching data:", error);
        } finally {
            setIsLoadingData(false);
        }
    };

    useEffect(() => {
        if (projectId) fetchData(true);
    }, [projectId]);

    useEffect(() => {
        if (!projectId) return;

        const projectChannel = supabase
            .channel(`project-live-${projectId}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks', filter: `project_id=eq.${projectId}` }, () => fetchData())
            .on('postgres_changes', { event: '*', schema: 'public', table: 'task_comments' }, () => fetchData())
            .subscribe();

        return () => { supabase.removeChannel(projectChannel); };
    }, [projectId]);

    useEffect(() => {
        if (selectedTask) {
            const updatedTask = tasks.find(t => t.id === selectedTask.id);
            if (updatedTask && JSON.stringify(updatedTask) !== JSON.stringify(selectedTask)) {
                setSelectedTask(updatedTask);
            }
            if (!updatedTask && tasks.length > 0) setSelectedTask(null);
        }
    }, [tasks, selectedTask]);

    const syncParentDatesFromSubtasks = async (parentId: string, latestTasks: Task[]) => {
        const parentTask = latestTasks.find(t => t.id === parentId);
        if (!parentTask || parentTask.parent_task_id) return;

        const children = latestTasks.filter(t => t.parent_task_id === parentId);
        let minStart: string | null = null;
        let maxDue: string | null = null;

        children.forEach(sub => {
            const s = sub.start_date ? String(sub.start_date).split('T')[0] : null;
            const d = sub.due_date ? String(sub.due_date).split('T')[0] : null;
            if (s && (!minStart || s < minStart)) minStart = s;
            if (d && (!maxDue || d > maxDue)) maxDue = d;
            if (!d && s && (!maxDue || s > maxDue)) maxDue = s;
        });

        if (minStart && maxDue) {
            const updates: Record<string, any> = {};
            const currentStart = parentTask.start_date ? String(parentTask.start_date).split('T')[0] : null;
            const currentDue = parentTask.due_date ? String(parentTask.due_date).split('T')[0] : null;

            if (currentStart !== minStart) updates.start_date = minStart;
            if (currentDue !== maxDue) updates.due_date = maxDue;

            if (Object.keys(updates).length > 0) {
                setTasks(prev => prev.map(t => (t.id === parentId ? { ...t, ...updates } : t)));
                await PmpService.updateTask(parentId, updates);
            }
        }
    };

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

    const handleUpdateProjectDates = async (field: 'start_date' | 'due_date', value: string) => {
        if (!project) return;
        setProject({ ...project, [field]: value });
        try {
            await PmpService.updateProject(project.id, { [field]: value });
            fetchData();
        } catch (error) {
            console.error("Error updating project dates:", error);
            fetchData();
        }
    };

    const handleUpdateTask = async (taskId: string, field: string, value: any) => {
        if ((field === 'start_date' || field === 'due_date') && project && value) {
            const selectedDate = new Date(value);
            if (project.start_date && selectedDate < new Date(project.start_date)) {
                setBlockedWarning({ isOpen: true, taskName: `Dates cannot be before project start date (${project.start_date})` });
                return;
            }
            if (project.due_date && selectedDate > new Date(project.due_date)) {
                setBlockedWarning({ isOpen: true, taskName: `Dates cannot be after project due date (${project.due_date})` });
                return;
            }
        }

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

        const updatedTaskObj = tasks.find(t => t.id === taskId);
        const nextTasks = tasks.map(t => t.id === taskId ? { ...t, [field]: value } : t);

        setTasks(nextTasks);
        if (selectedTask?.id === taskId) {
            setSelectedTask((prev: any) => ({ ...prev, [field]: value }));
        }
        try {
            await PmpService.updateTask(taskId, { [field]: value });
            if (updatedTaskObj?.parent_task_id && (field === 'start_date' || field === 'due_date')) {
                await syncParentDatesFromSubtasks(updatedTaskObj.parent_task_id, nextTasks);
            }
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
            setProject({ ...project, statuses: currentStatuses });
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

    return {
        activeView, handleViewChange,
        tasks, mainTasks, project,
        projectProgress, dynamicProjectStatus,
        isLoadingData, isCreatingTask,
        selectedTask, setSelectedTask,
        blockedWarning, setBlockedWarning,
        teams, users,
        fetchData,
        handleCreateTask,
        handleUpdateProjectDates,
        handleUpdateTask,
        handleDeleteTask,
        handleAddStatus,
        handleDeleteStatus,
        handleCreateSubtask
    };
}