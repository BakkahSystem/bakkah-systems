'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { PmpService } from '@/services/pmp.service';
import { pmpCache } from '@/lib/pmpCache';

const CACHE_KEY = 'pmp_dashboard';

export function usePmpDashboard() {
    const cached = pmpCache.get<{ user: any; stats: any }>(CACHE_KEY);

    const [user, setUser] = useState<any>(cached?.user || null);
    const [stats, setStats] = useState(cached?.stats || {
        activeProjects: 0,
        tasksDueSoon: 0,
        completedTasks: 0,
        recentProjects: [] as any[]
    });
    const [isLoading, setIsLoading] = useState(!cached);

    useEffect(() => {
        const loadDashboardData = async () => {
            if (!pmpCache.has(CACHE_KEY)) setIsLoading(true);
            try {
                const [{ data: { session } }, projects] = await Promise.all([
                    supabase.auth.getSession(),
                    PmpService.getProjects()
                ]);

                const currentUser = session?.user || null;
                setUser(currentUser);

                const tasksArrays = await Promise.all(projects.map((p: any) => PmpService.getTasks(p.id)));
                const allTasks = tasksArrays.flat();

                const completed = allTasks.filter(t => t.status === 'Done').length;

                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const nextWeek = new Date(today);
                nextWeek.setDate(today.getDate() + 7);

                const dueSoon = allTasks.filter(t => {
                    if (t.status === 'Done' || !t.due_date) return false;
                    const dueDate = new Date(t.due_date);
                    return dueDate >= today && dueDate <= nextWeek;
                }).length;

                const newStats = {
                    activeProjects: projects.length,
                    tasksDueSoon: dueSoon,
                    completedTasks: completed,
                    recentProjects: projects.slice(0, 3)
                };

                setStats(newStats);
                pmpCache.set(CACHE_KEY, { user: currentUser, stats: newStats });
            } catch (error) {
                console.error("Failed to load dashboard:", error);
            } finally {
                setIsLoading(false);
            }
        };

        loadDashboardData();
    }, []);

    const username = user?.user_metadata?.username || user?.email?.split('@')[0] || 'User';

    return { user, stats, isLoading, username };
}