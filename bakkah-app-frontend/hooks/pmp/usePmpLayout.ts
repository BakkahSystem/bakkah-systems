'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { PmpService } from '@/services/pmp.service';
import { Space, Project, Folder, Task } from '@/types/pmp.types';

export function usePmpLayout() {
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [isAuthLoading, setIsAuthLoading] = useState(true);

    const [spaces, setSpaces] = useState<Space[]>([]);
    const [projects, setProjects] = useState<Project[]>([]);
    const [folders, setFolders] = useState<Folder[]>([]);
    const [allTasks, setAllTasks] = useState<Pick<Task, 'id' | 'title' | 'project_id'>[]>([]);
    const [isLoadingData, setIsLoadingData] = useState(false);

    const [expandedSpaces, setExpandedSpaces] = useState<Record<string, boolean>>({});
    const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});

    const [isCreateSpaceModalOpen, setIsCreateSpaceModalOpen] = useState(false);
    const [spaceIdForNewProject, setSpaceIdForNewProject] = useState<string | null>(null);
    const [folderIdForNewProject, setFolderIdForNewProject] = useState<string | null>(null);
    const [spaceIdForNewFolder, setSpaceIdForNewFolder] = useState<string | null>(null);
    const [spaceForSettings, setSpaceForSettings] = useState<Space | null>(null);

    const [spaceToDelete, setSpaceToDelete] = useState<Space | null>(null);
    const [folderToDelete, setFolderToDelete] = useState<Folder | null>(null);
    const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const [searchQuery, setSearchQuery] = useState('');
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const searchRef = useRef<HTMLDivElement>(null);
    const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

    const router = useRouter();
    const pathname = usePathname();

    const fetchData = async (isInitialLoad = false) => {
        if (isInitialLoad) setIsLoadingData(true);
        try {
            // تشغيل الـ Spaces و Projects و Tasks بالتوازي + جلب 3 أعمدة بس من الـ tasks
            const [fetchedSpaces, fetchedProjects, tasksRes] = await Promise.all([
                PmpService.getSpaces(),
                PmpService.getProjects(),
                supabase.from('tasks').select('id, title, project_id')
            ]);

            const foldersArrays = await Promise.all(
                fetchedSpaces.map(s => PmpService.getFolders(s.id).catch(() => []))
            );
            const fetchedFolders = foldersArrays.flat();

            setSpaces(fetchedSpaces);
            setProjects(fetchedProjects);
            setFolders(fetchedFolders);
            if (tasksRes.data) setAllTasks(tasksRes.data as any);

            setExpandedSpaces(prev =>
                fetchedSpaces.length > 0 && Object.keys(prev).length === 0
                    ? { [fetchedSpaces[0].id]: true }
                    : prev
            );
        } catch (error) {
            console.error("Error fetching data:", error);
        } finally {
            if (isInitialLoad) setIsLoadingData(false);
        }
    };

    // Debounced fetch للـ Realtime عشان ميضربش 5 requests ورا بعض
    const debouncedFetch = () => {
        if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = setTimeout(() => fetchData(false), 300);
    };

    useEffect(() => {
        const checkAuthAndFetchData = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) {
                router.push('/signin?redirect=/pmp');
            } else {
                setIsAuthLoading(false);
                fetchData(true);
            }
        };
        checkAuthAndFetchData();
    }, [router]);

    useEffect(() => {
        const channel = supabase
            .channel('sidebar-realtime-changes')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'spaces' }, debouncedFetch)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'folders' }, debouncedFetch)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, debouncedFetch)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, debouncedFetch)
            .subscribe();

        return () => {
            if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
            supabase.removeChannel(channel);
        };
    }, []);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
                setIsSearchOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const toggleSpace = (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        setExpandedSpaces(prev => ({ ...prev, [id]: !prev[id] }));
    };

    const toggleFolder = (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        setExpandedFolders(prev => ({ ...prev, [id]: !prev[id] }));
    };

    const handleDeleteSpace = async () => {
        if (!spaceToDelete) return;
        setIsDeleting(true);
        try {
            await PmpService.deleteSpace(spaceToDelete.id);
            setSpaceToDelete(null);
            fetchData();
            router.push('/pmp');
        } finally { setIsDeleting(false); }
    };

    const handleDeleteFolder = async () => {
        if (!folderToDelete) return;
        setIsDeleting(true);
        try {
            await PmpService.deleteFolder(folderToDelete.id);
            setFolderToDelete(null);
            fetchData();
        } finally { setIsDeleting(false); }
    };

    const handleDeleteProject = async () => {
        if (!projectToDelete) return;
        setIsDeleting(true);
        try {
            await PmpService.deleteProject(projectToDelete.id);
            setProjectToDelete(null);
            fetchData();
            if (pathname === `/pmp/projects/${projectToDelete.id}`) router.push('/pmp');
        } finally { setIsDeleting(false); }
    };

    // Optimization: مفيش فلترة بتحصل لو خانة البحث فاضية
    const filteredProjects = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return [];
        return projects.filter(p => p.name.toLowerCase().includes(q));
    }, [projects, searchQuery]);

    const filteredTasks = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return [];
        return allTasks.filter(t => t.title.toLowerCase().includes(q));
    }, [allTasks, searchQuery]);

    const headerTitle = useMemo(() => {
        if (pathname === '/pmp') return 'Overview';
        if (pathname === '/pmp/my-tasks') return 'My Tasks';
        if (pathname.includes('/pmp/projects/')) {
            const currentProjectId = pathname.split('/').pop();
            const currentProject = projects.find(p => p.id === currentProjectId);
            if (currentProject) {
                const currentSpace = spaces.find(s => s.id === currentProject.space_id);
                if (currentSpace) return currentSpace.name;
            }
        }
        return 'Workspace';
    }, [pathname, projects, spaces]);

    return {
        router, pathname, headerTitle,
        isSidebarOpen, setIsSidebarOpen,
        isAuthLoading, isLoadingData,
        spaces, projects, folders, allTasks,
        expandedSpaces, setExpandedSpaces,
        expandedFolders, setExpandedFolders,
        isCreateSpaceModalOpen, setIsCreateSpaceModalOpen,
        spaceIdForNewProject, setSpaceIdForNewProject,
        folderIdForNewProject, setFolderIdForNewProject,
        spaceIdForNewFolder, setSpaceIdForNewFolder,
        spaceForSettings, setSpaceForSettings,
        spaceToDelete, setSpaceToDelete,
        folderToDelete, setFolderToDelete,
        projectToDelete, setProjectToDelete,
        isDeleting,
        searchQuery, setSearchQuery,
        isSearchOpen, setIsSearchOpen,
        searchRef, filteredProjects, filteredTasks,
        fetchData, toggleSpace, toggleFolder,
        handleDeleteSpace, handleDeleteFolder, handleDeleteProject
    };
}