'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { PmpService } from '@/services/pmp.service';
import { pmpCache } from '@/lib/pmpCache';

export type FolderViewType = 'overview' | 'table' | 'kanban' | 'gantt' | 'calendar' | 'metrics';

export function useFolderPage() {
    const params = useParams();
    const folderId = params.folderId as string;

    const cacheKey = `folder_${folderId}`;
    const cached = pmpCache.get<{ folder: any; masterData: any[] }>(cacheKey);

    const [folder, setFolder] = useState<any>(cached?.folder || null);
    const [masterData, setMasterData] = useState<any[]>(cached?.masterData || []);
    const [isLoading, setIsLoading] = useState(!cached);
    const [selectedTask, setSelectedTask] = useState<any>(null);
    const [activeView, setActiveView] = useState<FolderViewType>('overview');

    useEffect(() => {
        const savedView = localStorage.getItem('pmp_saved_space_view') as FolderViewType;
        if (savedView) setActiveView(savedView);
    }, []);

    const handleViewChange = (view: FolderViewType) => {
        setActiveView(view);
        localStorage.setItem('pmp_saved_space_view', view);
    };

    const fetchData = async (isInitialLoad = false) => {
        if (isInitialLoad && !pmpCache.has(cacheKey)) setIsLoading(true);
        try {
            const data = await PmpService.getFolderMasterGantt(folderId);
            setMasterData(data);

            const currentFolder = data && data.length > 0
                ? { id: data[0].id, name: data[0].name, space_id: data[0].space_id }
                : null;

            if (currentFolder) setFolder(currentFolder);

            pmpCache.set(cacheKey, { folder: currentFolder, masterData: data });
        } catch (error) {
            console.error("Error fetching folder data:", error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (folderId) fetchData(true);
    }, [folderId]);

    useEffect(() => {
        if (selectedTask && masterData.length > 0) {
            const allCurrentTasks = masterData.flatMap(f => f.projects?.flatMap((p: any) => p.tasks || []) || []);
            const updatedTask = allCurrentTasks.find(t => t.id === selectedTask.id);
            if (updatedTask && JSON.stringify(updatedTask) !== JSON.stringify(selectedTask)) {
                setSelectedTask(updatedTask);
            }
            if (!updatedTask) setSelectedTask(null);
        }
    }, [masterData, selectedTask]);

    const handleUpdateTask = async (taskId: string, field: string, value: any) => {
        try {
            await PmpService.updateTask(taskId, { [field]: value });
            fetchData();
        } catch (error) { console.error(error); }
    };

    const handleCreateProject = async (fId: string, name: string) => {
        try {
            await PmpService.createProject({ name, folder_id: fId, space_id: folder?.space_id });
            fetchData();
        } catch (error) { console.error(error); }
    };

    const handleUpdateProject = async (projectId: string, field: string, value: string) => {
        try {
            setMasterData(prev => {
                const updated = prev.map(f => ({
                    ...f,
                    projects: f.projects?.map((p: any) => p.id === projectId ? { ...p, [field]: value } : p)
                }));
                pmpCache.set(cacheKey, { folder, masterData: updated });
                return updated;
            });

            await PmpService.updateProject(projectId, { [field]: value });
            fetchData();
        } catch (error) {
            console.error("Error updating project:", error);
            fetchData();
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

    const handleDeleteTask = async (taskId: string) => {
        try {
            await PmpService.deleteTask(taskId);
            setSelectedTask(null);
            fetchData();
        } catch (error) { console.error(error); }
    };

    return {
        folderId, folder, masterData, isLoading,
        isStateLoaded: true,
        activeView, handleViewChange,
        selectedTask, setSelectedTask,
        fetchData,
        handleUpdateTask, handleDeleteTask,
        handleCreateProject, handleUpdateProject,
        handleCreateTask, handleCreateSubtask
    };
}