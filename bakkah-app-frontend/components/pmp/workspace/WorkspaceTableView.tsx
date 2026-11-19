// components/pmp/workspace/WorkspaceTableView.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, ChevronRight, ChevronDown, Folder as FolderIcon, LayoutDashboard, CornerDownRight, Plus } from 'lucide-react';
// 🌟 استدعاء المكون المشترك 🌟
import TaskRow, { getStatusUI, getPriorityUI } from '@/components/pmp/shared/TaskRow';

export default function WorkspaceTableView({ data, isLoading, onTaskClick, onUpdateTask, onCreateFolder, onCreateProject, onCreateTask, onCreateSubtask }: any) {
    const router = useRouter();
    const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
    const [expandedProjects, setExpandedProjects] = useState<Record<string, boolean>>({});
    const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({});
    const [isStateLoaded, setIsStateLoaded] = useState(false);

    const [newFolderTitle, setNewFolderTitle] = useState('');
    const [newProjectNames, setNewProjectNames] = useState<Record<string, string>>({});
    const [newTaskNames, setNewTaskNames] = useState<Record<string, string>>({});
    const [newSubtaskTitles, setNewSubtaskTitles] = useState<Record<string, string>>({});

    useEffect(() => {
        if (!data || data.length === 0) return;
        const savedFolders = localStorage.getItem('pmp_expandedFolders');
        const savedProjects = localStorage.getItem('pmp_expandedProjects');
        const savedTasks = localStorage.getItem('pmp_expandedTasks');

        if (savedFolders) setExpandedFolders(JSON.parse(savedFolders));
        else if (data.length > 0) setExpandedFolders({ [data[0].id]: true });
        
        if (savedProjects) setExpandedProjects(JSON.parse(savedProjects));
        if (savedTasks) setExpandedTasks(JSON.parse(savedTasks));

        setIsStateLoaded(true);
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

    if (isLoading || !isStateLoaded) {
        return <div className="flex justify-center p-10 bg-white rounded-3xl border border-gray-100"><Loader2 className="w-8 h-8 text-[#1E5A7A] animate-spin" /></div>;
    }

    // statuses default fallback
    const statuses = ['To Do', 'In Progress', 'Done'];

    return (
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 pb-2 overflow-hidden select-none">
            <div className="grid grid-cols-12 gap-4 px-6 py-4 border-b border-gray-100 bg-[#F8FAFC]/80 text-xs font-extrabold text-gray-500 uppercase tracking-wider">
                <div className="col-span-5 md:col-span-5">Name</div>
                <div className="col-span-2 md:col-span-2">Assignee</div>
                <div className="col-span-3 md:col-span-2">Status</div>
                <div className="col-span-2 md:col-span-2">Priority</div>
                <div className="hidden md:block col-span-1">Added On</div>
            </div>

            <div className="flex flex-col">
                {data.map((folder: any) => (
                    <div key={folder.id}>
                        <div className="grid grid-cols-12 gap-4 px-6 py-3 bg-gray-50 border-b border-gray-100 cursor-pointer hover:bg-gray-100 transition-colors items-center group" onClick={() => router.push(`/pmp/folders/${folder.id}?view=table`)}>
                            <div className="col-span-12 flex items-center gap-2">
                                <button onClick={(e) => toggleFolder(folder.id, e)} className="text-gray-400 hover:text-[#1E5A7A] p-1 rounded-md hover:bg-gray-200 transition-colors">
                                    {expandedFolders[folder.id] ? <ChevronDown size={16} strokeWidth={2.5} /> : <ChevronRight size={16} strokeWidth={2.5} />}
                                </button>
                                <FolderIcon size={16} className="text-[#1E5A7A]" />
                                <span className="font-black text-sm text-[#1F2937] group-hover:text-[#1E5A7A] transition-colors">{folder.name}</span>
                                <span className="text-xs font-bold text-gray-400 ml-2">({folder.projects?.length || 0} Projects)</span>
                            </div>
                        </div>

                        {expandedFolders[folder.id] && (
                            <>
                                {folder.projects?.map((project: any) => {
                                    const mainTasksCount = project.tasks ? project.tasks.filter((t: any) => !t.parent_task_id).length : 0;
                                    return (
                                        <div key={project.id}>
                                            <div className="grid grid-cols-12 gap-4 px-6 py-2.5 bg-white border-b border-gray-50 cursor-pointer hover:bg-blue-50/30 transition-colors items-center group" onClick={() => router.push(`/pmp/projects/${project.id}?view=table`)}>
                                                <div className="col-span-12 flex items-center gap-2 pl-6">
                                                    <button onClick={(e) => toggleProject(project.id, e)} className="text-gray-400 hover:text-[#1E5A7A] p-1 rounded-md hover:bg-blue-100 transition-colors">
                                                        {expandedProjects[project.id] ? <ChevronDown size={14} strokeWidth={2.5} /> : <ChevronRight size={14} strokeWidth={2.5} />}
                                                    </button>
                                                    <LayoutDashboard size={14} className="text-gray-500 group-hover:text-[#1E5A7A] transition-colors" />
                                                    <span className="font-bold text-[13px] text-[#1E5A7A] group-hover:underline">{project.name}</span>
                                                    <span className="text-[11px] font-bold text-gray-400 ml-2">({mainTasksCount} Tasks)</span>
                                                </div>
                                            </div>

                                            {expandedProjects[project.id] && (
                                                <>
                                                    {project.tasks?.filter((t: any) => !t.parent_task_id).map((mainTask: any) => {
                                                        const subtasks = project.tasks.filter((t: any) => t.parent_task_id === mainTask.id);
                                                        return (
                                                            <React.Fragment key={mainTask.id}>
                                                                {/* 🌟 استخدام المكون المشترك 🌟 */}
                                                                <TaskRow task={mainTask} hasSubtasks={subtasks.length > 0} isExpanded={expandedTasks[mainTask.id]} onToggleExpand={(e: any) => toggleTask(mainTask.id, e)} onUpdate={onUpdateTask} onClick={() => onTaskClick && onTaskClick(mainTask)} statuses={statuses} />
                                                                
                                                                {expandedTasks[mainTask.id] && (
                                                                    <div className="bg-gray-50/30">
                                                                        {subtasks.map((subtask: any) => (
                                                                            <TaskRow key={subtask.id} task={subtask} isSubtask={true} onUpdate={onUpdateTask} onClick={() => onTaskClick && onTaskClick(mainTask)} statuses={statuses} />
                                                                        ))}
                                                                        <form onSubmit={(e) => { e.preventDefault(); if (newSubtaskTitles[mainTask.id] && onCreateSubtask) { onCreateSubtask(mainTask.id, project.id, newSubtaskTitles[mainTask.id]); setNewSubtaskTitles({...newSubtaskTitles, [mainTask.id]: ''}); } }} className="grid grid-cols-12 gap-4 px-6 py-2.5 items-center group border-b border-gray-50">
                                                                            <div className="col-span-12 flex items-center gap-2 pl-24">
                                                                                <CornerDownRight size={14} className="text-[#1E5A7A]/50 shrink-0" />
                                                                                <input type="text" value={newSubtaskTitles[mainTask.id] || ''} onChange={e => setNewSubtaskTitles({...newSubtaskTitles, [mainTask.id]: e.target.value})} placeholder="Add subtask... (Press Enter)" className="text-xs font-bold text-[#1E5A7A] bg-transparent border-none outline-none focus:ring-0 w-full placeholder-[#1E5A7A]/30" />
                                                                            </div>
                                                                        </form>
                                                                    </div>
                                                                )}
                                                            </React.Fragment>
                                                        );
                                                    })}

                                                    <form onSubmit={(e) => { e.preventDefault(); if (newTaskNames[project.id]) { onCreateTask(project.id, newTaskNames[project.id]); setNewTaskNames({...newTaskNames, [project.id]: ''}); } }} className="grid grid-cols-12 gap-4 px-6 py-2 items-center bg-white border-b border-gray-50/50">
                                                        <div className="col-span-12 flex items-center gap-2 pl-12">
                                                            <Plus size={14} className="text-gray-400 shrink-0" />
                                                            <input type="text" value={newTaskNames[project.id] || ''} onChange={e => setNewTaskNames({...newTaskNames, [project.id]: e.target.value})} placeholder="Add new task... (Press Enter)" className="text-xs font-bold text-[#1F2937] bg-transparent border-none outline-none focus:ring-0 w-full placeholder-gray-300" />
                                                        </div>
                                                    </form>
                                                </>
                                            )}
                                        </div>
                                    );
                                })}

                                <form onSubmit={(e) => { e.preventDefault(); if (newProjectNames[folder.id]) { onCreateProject(folder.id, newProjectNames[folder.id]); setNewProjectNames({...newProjectNames, [folder.id]: ''}); } }} className="grid grid-cols-12 gap-4 px-6 py-2 items-center bg-blue-50/10 border-b border-gray-50">
                                    <div className="col-span-12 flex items-center gap-2 pl-6">
                                        <Plus size={14} className="text-[#1E5A7A]/50 shrink-0" />
                                        <input type="text" value={newProjectNames[folder.id] || ''} onChange={e => setNewProjectNames({...newProjectNames, [folder.id]: e.target.value})} placeholder="Add new project... (Press Enter)" className="text-[13px] font-bold text-[#1E5A7A] bg-transparent border-none outline-none focus:ring-0 w-full placeholder-[#1E5A7A]/30" />
                                    </div>
                                </form>
                            </>
                        )}
                    </div>
                ))}
            </div>

            {/* 🌟 إضافة فولدر في المساحة 🌟 */}
            {onCreateFolder && (
                <form onSubmit={(e) => { e.preventDefault(); if(newFolderTitle.trim()) { onCreateFolder(newFolderTitle); setNewFolderTitle(''); } }} className="px-6 py-4 border-t border-gray-100 flex items-center gap-2 hover:bg-gray-50">
                    <Plus size={16} className="text-[#1E5A7A]/50" />
                    <input type="text" value={newFolderTitle} onChange={e => setNewFolderTitle(e.target.value)} placeholder="Add new folder to workspace..." className="text-sm font-black text-[#1E5A7A] bg-transparent border-none outline-none w-full placeholder-[#1E5A7A]/40" />
                </form>
            )}
        </div>
    );
}