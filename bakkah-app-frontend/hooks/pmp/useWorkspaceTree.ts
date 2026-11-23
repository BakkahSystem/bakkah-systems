'use client';

import { useState, useEffect } from 'react';

export function useWorkspaceTree(data: any[]) {
    const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
    const [expandedProjects, setExpandedProjects] = useState<Record<string, boolean>>({});
    const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({});

    useEffect(() => {
        if (!data || data.length === 0) return;

        try {
            const savedFolders = localStorage.getItem('pmp_expandedFolders');
            const savedProjects = localStorage.getItem('pmp_expandedProjects');
            const savedTasks = localStorage.getItem('pmp_expandedTasks');

            if (savedFolders) setExpandedFolders(JSON.parse(savedFolders));
            else if (data.length > 0) setExpandedFolders({ [data[0].id]: true });

            if (savedProjects) setExpandedProjects(JSON.parse(savedProjects));
            if (savedTasks) setExpandedTasks(JSON.parse(savedTasks));
        } catch (e) {
            console.error(e);
        }
    }, [data]);

    const toggleFolder = (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        setExpandedFolders(prev => {
            const newState = { ...prev, [id]: !prev[id] };
            localStorage.setItem('pmp_expandedFolders', JSON.stringify(newState));
            return newState;
        });
    };

    const toggleProject = (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        setExpandedProjects(prev => {
            const newState = { ...prev, [id]: !prev[id] };
            localStorage.setItem('pmp_expandedProjects', JSON.stringify(newState));
            return newState;
        });
    };

    const toggleTask = (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        setExpandedTasks(prev => {
            const newState = { ...prev, [id]: !prev[id] };
            localStorage.setItem('pmp_expandedTasks', JSON.stringify(newState));
            return newState;
        });
    };

    return {
        expandedFolders,
        expandedProjects,
        expandedTasks,
        isStateLoaded: true, // دايماً true عشان نلغي فلاش الـ Loader بدون ما نكسر أي import
        toggleFolder,
        toggleProject,
        toggleTask,
    };
}