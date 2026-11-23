'use client';

import { useState, useEffect } from 'react';
import { PmpService } from '@/services/pmp.service';
import { pmpCache } from '@/lib/pmpCache';

const CACHE_KEY = 'pmp_my_tasks';

export function useMyTasks() {
    const cached = pmpCache.get<any[]>(CACHE_KEY);

    const [tasks, setTasks] = useState<any[]>(cached || []);
    const [isLoading, setIsLoading] = useState(!cached);
    const [selectedTask, setSelectedTask] = useState<any | null>(null);

    const fetchMyTasks = async () => {
        try {
            if (!pmpCache.has(CACHE_KEY)) setIsLoading(true);
            const data = await PmpService.getMyTasks();
            const list = data || [];
            setTasks(list);
            pmpCache.set(CACHE_KEY, list);
        } catch (error) {
            console.error("Failed to fetch my tasks", error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchMyTasks();
    }, []);

    const handleUpdateTask = async (taskId: string, field: string, value: any) => {
        setTasks(prev => {
            const updated = prev.map(t => t.id === taskId ? { ...t, [field]: value } : t);
            pmpCache.set(CACHE_KEY, updated);
            return updated;
        });
        if (selectedTask?.id === taskId) {
            setSelectedTask({ ...selectedTask, [field]: value });
        }
    };

    const handleDeleteTask = async (taskId: string) => {
        setTasks(prev => {
            const updated = prev.filter(t => t.id !== taskId);
            pmpCache.set(CACHE_KEY, updated);
            return updated;
        });
        setSelectedTask(null);
    };

    const groupedTasks = {
        'In Progress': tasks.filter(t => t.status === 'In Progress'),
        'To Do': tasks.filter(t => t.status === 'To Do'),
        'Done': tasks.filter(t => t.status === 'Done'),
    };

    return {
        tasks, isLoading,
        selectedTask, setSelectedTask,
        groupedTasks,
        fetchMyTasks, handleUpdateTask, handleDeleteTask
    };
}