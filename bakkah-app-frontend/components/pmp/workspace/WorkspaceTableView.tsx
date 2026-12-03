'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronRight, ChevronDown, Folder as FolderIcon, LayoutDashboard, CornerDownRight, Plus } from 'lucide-react';
import TaskRow from '@/components/pmp/shared/TaskRow';
import { TableSkeleton } from '@/components/pmp/shared/PmpSkeleton';

export default function WorkspaceTableView({ data, isLoading, onTaskClick, onUpdateTask, onCreateFolder, onCreateProject, onCreateTask, onCreateSubtask }: any) {
    const router = useRouter();
    const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
    const [expandedProjects, setExpandedProjects] = useState<Record<string, boolean>>({});
    const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({});
    const [isStateLoaded, setIsStateLoaded] = useState(false);
    const initializedDefaultFolderRef = useRef(false);

    const [newFolderTitle, setNewFolderTitle] = useState('');
    const [newProjectNames, setNewProjectNames] = useState<Record<string, string>>({});
    const [newTaskNames, setNewTaskNames] = useState<Record<string, string>>({});
    const [newSubtaskTitles, setNewSubtaskTitles] = useState<Record<string, string>>({});

    useEffect(() => {
        try {
            const savedFolders = localStorage.getItem('pmp_expandedFolders');
            const savedProjects = localStorage.getItem('pmp_expandedProjects');
            const savedTasks = localStorage.getItem('pmp_expandedTasks');

            if (savedFolders) {
                setExpandedFolders(JSON.parse(savedFolders));
            } else if (!initializedDefaultFolderRef.current && Array.isArray(data) && data.length > 0) {
                initializedDefaultFolderRef.current = true;
                setExpandedFolders({ [data[0].id]: true });
            }

            if (savedProjects) {
                setExpandedProjects(JSON.parse(savedProjects));
            }

            if (savedTasks) {
                setExpandedTasks(JSON.parse(savedTasks));
            }
        } catch {
            // ignore storage errors
        } finally {
            setIsStateLoaded(true);
        }
    }, [data]);

    const toggleFolder = (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        setExpandedFolders(prev => {
            const newState = { ...prev, [id]: !prev[id] };
            try {
                localStorage.setItem('pmp_expandedFolders', JSON.stringify(newState));
            } catch {
                // ignore storage errors
            }
            return newState;
        });
    };

    const toggleProject = (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        setExpandedProjects(prev => {
            const newState = { ...prev, [id]: !prev[id] };
            try {
                localStorage.setItem('pmp_expandedProjects', JSON.stringify(newState));
            } catch {
                // ignore storage errors
            }
            return newState;
        });
    };

    const toggleTask = (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        setExpandedTasks(prev => {
            const newState = { ...prev, [id]: !prev[id] };
            try {
                localStorage.setItem('pmp_expandedTasks', JSON.stringify(newState));
            } catch {
                // ignore storage errors
            }
            return newState;
        });
    };

    const sortByCreatedAsc = (a: any, b: any) => {
        const aTime = a?.created_at ? new Date(a.created_at).getTime() : 0;
        const bTime = b?.created_at ? new Date(b.created_at).getTime() : 0;
        return aTime - bTime;
    };

    if (isLoading || !isStateLoaded) {
        return <TableSkeleton />;
    }

    const statuses = ['To Do', 'In Progress', 'Done'];

    return (
        <div className="bg-[#111827] rounded-3xl border border-white/[0.08] shadow-xl pb-2 overflow-hidden select-none">
            <div className="grid grid-cols-12 gap-4 px-6 py-4 border-b border-white/[0.08] bg-[#131C2E] text-[11px] font-extrabold text-slate-400 uppercase tracking-widest">
                <div className="col-span-5 md:col-span-5">Name</div>
                <div className="col-span-2 md:col-span-2">Assignee</div>
                <div className="col-span-3 md:col-span-2">Status</div>
                <div className="col-span-2 md:col-span-2">Priority</div>
                <div className="hidden md:block col-span-1">Added On</div>
            </div>

            <div className="flex flex-col">
                {(data || []).map((folder: any) => (
                    <div key={folder.id}>
                        <div className="grid grid-cols-12 gap-4 px-6 py-3 bg-[#131C2E]/60 border-b border-white/[0.06] cursor-pointer hover:bg-[#172238] transition-colors items-center group" onClick={() => router.push(`/pmp/folders/${folder.id}?view=table`)}>
                            <div className="col-span-12 flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={(e) => toggleFolder(folder.id, e)}
                                    className="text-slate-400 hover:text-[#38BDF8] p-1 rounded-md hover:bg-white/[0.06] transition-colors cursor-pointer"
                                >
                                    {expandedFolders[folder.id] ? <ChevronDown size={15} strokeWidth={2.5} /> : <ChevronRight size={15} strokeWidth={2.5} />}
                                </button>
                                <FolderIcon size={15} className="text-[#38BDF8]" />
                                <span className="font-black text-sm text-slate-100 group-hover:text-[#38BDF8] transition-colors">{folder.name}</span>
                                <span className="text-xs font-bold text-slate-500 ml-2">({folder.projects?.length || 0} Projects)</span>
                            </div>
                        </div>

                        {expandedFolders[folder.id] && (
                            <>
                                {folder.projects?.map((project: any) => {
                                    const mainTasksCount = project.tasks ? project.tasks.filter((t: any) => !t.parent_task_id).length : 0;
                                    return (
                                        <div key={project.id}>
                                            <div className="grid grid-cols-12 gap-4 px-6 py-2.5 bg-[#0E1422]/60 border-b border-white/[0.05] cursor-pointer hover:bg-[#1E5A7A]/15 transition-colors items-center group" onClick={() => router.push(`/pmp/projects/${project.id}?view=table`)}>
                                                <div className="col-span-12 flex items-center gap-2 pl-6">
                                                    <button
                                                        type="button"
                                                        onClick={(e) => toggleProject(project.id, e)}
                                                        className="text-slate-400 hover:text-[#38BDF8] p-1 rounded-md hover:bg-white/[0.06] transition-colors cursor-pointer"
                                                    >
                                                        {expandedProjects[project.id] ? <ChevronDown size={14} strokeWidth={2.5} /> : <ChevronRight size={14} strokeWidth={2.5} />}
                                                    </button>
                                                    <LayoutDashboard size={14} className="text-slate-400 group-hover:text-[#38BDF8] transition-colors" />
                                                    <span className="font-bold text-[13px] text-[#38BDF8] group-hover:underline">{project.name}</span>
                                                    <span className="text-[11px] font-bold text-slate-500 ml-2">({mainTasksCount} Tasks)</span>
                                                </div>
                                            </div>

                                            {expandedProjects[project.id] && (
                                                <>
                                                    {project.tasks
                                                        ?.filter((t: any) => !t.parent_task_id)
                                                        .sort(sortByCreatedAsc)
                                                        .map((mainTask: any) => {
                                                            const subtasks = project.tasks
                                                                .filter((t: any) => t.parent_task_id === mainTask.id)
                                                                .sort(sortByCreatedAsc);
                                                            return (
                                                                <React.Fragment key={mainTask.id}>
                                                                    <TaskRow
                                                                        task={mainTask}
                                                                        hasSubtasks={subtasks.length > 0}
                                                                        isExpanded={expandedTasks[mainTask.id]}
                                                                        onToggleExpand={(e: any) => toggleTask(mainTask.id, e)}
                                                                        onUpdate={onUpdateTask}
                                                                        onClick={() => onTaskClick && onTaskClick(mainTask)}
                                                                        statuses={statuses}
                                                                    />

                                                                    {expandedTasks[mainTask.id] && (
                                                                        <div className="bg-[#0B0F1A]/50">
                                                                            {subtasks.map((subtask: any) => (
                                                                                <TaskRow
                                                                                    key={subtask.id}
                                                                                    task={subtask}
                                                                                    isSubtask={true}
                                                                                    onUpdate={onUpdateTask}
                                                                                    onClick={() => onTaskClick && onTaskClick(subtask)}
                                                                                    statuses={statuses}
                                                                                />
                                                                            ))}
                                                                            <form
                                                                                onSubmit={(e) => {
                                                                                    e.preventDefault();
                                                                                    if (newSubtaskTitles[mainTask.id]?.trim() && onCreateSubtask) {
                                                                                        onCreateSubtask(mainTask.id, project.id, newSubtaskTitles[mainTask.id].trim());
                                                                                        setNewSubtaskTitles({ ...newSubtaskTitles, [mainTask.id]: '' });
                                                                                    }
                                                                                }}
                                                                                className="grid grid-cols-12 gap-4 px-6 py-2.5 items-center group border-b border-white/[0.05]"
                                                                            >
                                                                                <div className="col-span-12 flex items-center gap-2 pl-24">
                                                                                    <CornerDownRight size={14} className="text-[#38BDF8]/60 shrink-0" />
                                                                                    <input
                                                                                        type="text"
                                                                                        value={newSubtaskTitles[mainTask.id] || ''}
                                                                                        onChange={e => setNewSubtaskTitles({ ...newSubtaskTitles, [mainTask.id]: e.target.value })}
                                                                                        placeholder="Add subtask... (Press Enter)"
                                                                                        className="text-xs font-bold text-[#38BDF8] bg-transparent border-none outline-none focus:ring-0 w-full placeholder-slate-600"
                                                                                    />
                                                                                </div>
                                                                            </form>
                                                                        </div>
                                                                    )}
                                                                </React.Fragment>
                                                            );
                                                        })}

                                                    <form
                                                        onSubmit={(e) => {
                                                            e.preventDefault();
                                                            if (newTaskNames[project.id]?.trim() && onCreateTask) {
                                                                onCreateTask(project.id, newTaskNames[project.id].trim());
                                                                setNewTaskNames({ ...newTaskNames, [project.id]: '' });
                                                            }
                                                        }}
                                                        className="grid grid-cols-12 gap-4 px-6 py-2.5 items-center bg-transparent border-b border-white/[0.05]"
                                                    >
                                                        <div className="col-span-12 flex items-center gap-2 pl-12">
                                                            <Plus size={14} className="text-slate-500 shrink-0" />
                                                            <input
                                                                type="text"
                                                                value={newTaskNames[project.id] || ''}
                                                                onChange={e => setNewTaskNames({ ...newTaskNames, [project.id]: e.target.value })}
                                                                placeholder="Add new task... (Press Enter)"
                                                                className="text-xs font-bold text-slate-200 bg-transparent border-none outline-none focus:ring-0 w-full placeholder-slate-600"
                                                            />
                                                        </div>
                                                    </form>
                                                </>
                                            )}
                                        </div>
                                    );
                                })}

                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        if (newProjectNames[folder.id]?.trim() && onCreateProject) {
                                            onCreateProject(folder.id, newProjectNames[folder.id].trim());
                                            setNewProjectNames({ ...newProjectNames, [folder.id]: '' });
                                        }
                                    }}
                                    className="grid grid-cols-12 gap-4 px-6 py-2.5 items-center bg-[#1E5A7A]/10 border-b border-white/[0.05]"
                                >
                                    <div className="col-span-12 flex items-center gap-2 pl-6">
                                        <Plus size={14} className="text-[#38BDF8]/60 shrink-0" />
                                        <input
                                            type="text"
                                            value={newProjectNames[folder.id] || ''}
                                            onChange={e => setNewProjectNames({ ...newProjectNames, [folder.id]: e.target.value })}
                                            placeholder="Add new project... (Press Enter)"
                                            className="text-[13px] font-bold text-[#38BDF8] bg-transparent border-none outline-none focus:ring-0 w-full placeholder-slate-600"
                                        />
                                    </div>
                                </form>
                            </>
                        )}
                    </div>
                ))}
            </div>

            {onCreateFolder && (
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (newFolderTitle.trim()) {
                            onCreateFolder(newFolderTitle.trim());
                            setNewFolderTitle('');
                        }
                    }}
                    className="px-6 py-4 border-t border-white/[0.06] flex items-center gap-2 hover:bg-white/[0.03]"
                >
                    <Plus size={16} className="text-[#38BDF8]/60" />
                    <input
                        type="text"
                        value={newFolderTitle}
                        onChange={e => setNewFolderTitle(e.target.value)}
                        placeholder="Add new folder to workspace..."
                        className="text-sm font-black text-[#38BDF8] bg-transparent border-none outline-none w-full placeholder-slate-500"
                    />
                </form>
            )}
        </div>
    );
}