'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { PmpService } from '@/services/pmp.service';
import { pmpCache } from '@/lib/pmpCache';

export type SpaceViewType = 'overview' | 'table' | 'kanban' | 'gantt' | 'calendar' | 'metrics';

export function useSpacePage() {
    const params = useParams();
    const spaceId = params.spaceId as string;

    const cacheKey = `space_${spaceId}`;
    const cached = pmpCache.get<{ space: any; masterData: any[] }>(cacheKey);

    const [activeView, setActiveView] = useState<SpaceViewType>('overview');
    const [space, setSpace] = useState<any>(cached?.space || null);
    const [masterData, setMasterData] = useState<any[]>(cached?.masterData || []);
    const [isLoading, setIsLoading] = useState(!cached);
    const [selectedTask, setSelectedTask] = useState<any>(null);

    useEffect(() => {
        const savedView = localStorage.getItem('pmp_saved_space_view') as SpaceViewType;
        if (savedView) setActiveView(savedView);
    }, []);

    const handleViewChange = (view: SpaceViewType) => {
        setActiveView(view);
        localStorage.setItem('pmp_saved_space_view', view);
    };

    const fetchData = async (isInitialLoad = false) => {
        if (isInitialLoad && !pmpCache.has(cacheKey)) setIsLoading(true);
        try {
            const [spaces, data] = await Promise.all([
                PmpService.getSpaces(),
                PmpService.getMasterGantt(spaceId)
            ]);

            const currentSpace = spaces.find((s: any) => s.id === spaceId) || null;
            if (currentSpace) setSpace(currentSpace);
            setMasterData(data);

            pmpCache.set(cacheKey, { space: currentSpace, masterData: data });
        } catch (error) {
            console.error("Error fetching space data:", error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (spaceId) fetchData(true);
    }, [spaceId]);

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

    const handleUpdateTask = async (taskId: string, field: string, value: any) => {
        try {
            await PmpService.updateTask(taskId, { [field]: value });
            fetchData();
        } catch (error) { console.error(error); }
    };

    const handleCreateFolder = async (name: string) => {
        try {
            await PmpService.createFolder({ name, space_id: spaceId });
            fetchData();
        } catch (error) { console.error(error); }
    };

    const handleCreateProject = async (folderId: string, name: string) => {
        try {
            await PmpService.createProject({ name, folder_id: folderId, space_id: spaceId });
            fetchData();
        } catch (error) { console.error(error); }
    };

    const handleUpdateProject = async (projectId: string, field: string, value: string) => {
        try {
            setMasterData(prev => {
                const updated = prev.map(folder => ({
                    ...folder,
                    projects: folder.projects?.map((p: any) => p.id === projectId ? { ...p, [field]: value } : p)
                }));
                pmpCache.set(cacheKey, { space, masterData: updated });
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
        spaceId, space, masterData, isLoading,
        isStateLoaded: true,
        activeView, handleViewChange,
        selectedTask, setSelectedTask,
        fetchData,
        handleUpdateTask, handleDeleteTask,
        handleCreateFolder, handleCreateProject, handleUpdateProject,
        handleCreateTask, handleCreateSubtask
    };
}