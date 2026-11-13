'use client';

import React, { useState } from 'react';
import { Loader2, ChevronRight, ChevronDown, Folder as FolderIcon, LayoutDashboard, CornerDownRight } from 'lucide-react';
import { getStatusUI, getPriorityUI } from '@/components/pmp/project/TableView';
import Link from 'next/link';

export default function WorkspaceTableView({ data, isLoading, onTaskClick }: any) {
    const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
    const [expandedProjects, setExpandedProjects] = useState<Record<string, boolean>>({});
    const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({});

    const toggleFolder = (id: string) => setExpandedFolders(prev => ({ ...prev, [id]: !prev[id] }));
    const toggleProject = (id: string) => setExpandedProjects(prev => ({ ...prev, [id]: !prev[id] }));
    const toggleTask = (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        setExpandedTasks(prev => ({ ...prev, [id]: !prev[id] }));
    };

    if (isLoading) {
        return <div className="flex justify-center p-10 bg-white rounded-3xl border border-gray-100"><Loader2 className="w-8 h-8 text-[#1E5A7A] animate-spin" /></div>;
    }

    if (!data || data.length === 0) {
        return (
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 flex flex-col items-center justify-center min-h-[400px]">
                <h3 className="text-xl font-bold text-gray-400">No data found in this workspace</h3>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 pb-2 overflow-hidden select-none">
            {/* 🌟 Header الجدول 🌟 */}
            <div className="grid grid-cols-12 gap-4 px-6 py-4 border-b border-gray-100 bg-[#F8FAFC]/80 text-xs font-extrabold text-gray-500 uppercase tracking-wider">
                <div className="col-span-5 md:col-span-5">Name</div>
                <div className="col-span-2 md:col-span-2">Assignee</div>
                <div className="col-span-3 md:col-span-2">Status</div>
                <div className="col-span-2 md:col-span-2">Priority</div>
                <div className="hidden md:block col-span-1">Added On</div>
            </div>

            {/* 🌟 Body الجدول 🌟 */}
            <div className="flex flex-col">
                {data.map((folder: any) => (
                    <div key={folder.id}>
                        {/* 1. صف الـ Folder */}
                        <div 
                            className="grid grid-cols-12 gap-4 px-6 py-3 bg-gray-50 border-b border-gray-100 cursor-pointer hover:bg-gray-100 transition-colors items-center"
                            onClick={() => toggleFolder(folder.id)}
                        >
                            <div className="col-span-12 flex items-center gap-2">
                                <button className="text-gray-400 hover:text-[#1E5A7A]">
                                    {expandedFolders[folder.id] ? <ChevronDown size={16} strokeWidth={2.5} /> : <ChevronRight size={16} strokeWidth={2.5} />}
                                </button>
                                <FolderIcon size={16} className="text-[#1E5A7A]" />
                                <span className="font-black text-sm text-[#1F2937]">{folder.name}</span>
                                <span className="text-xs font-bold text-gray-400 ml-2">({folder.projects?.length || 0} Projects)</span>
                            </div>
                        </div>

                        {/* 2. صفوف المشاريع جوة الفولدر */}
                        {expandedFolders[folder.id] && folder.projects.map((project: any) => (
                            <div key={project.id}>
                                <div 
                                    className="grid grid-cols-12 gap-4 px-6 py-2.5 bg-white border-b border-gray-50 cursor-pointer hover:bg-blue-50/30 transition-colors items-center"
                                    onClick={() => toggleProject(project.id)}
                                >
                                    <div className="col-span-12 flex items-center gap-2 pl-6">
                                        <button className="text-gray-400 hover:text-[#1E5A7A]">
                                            {expandedProjects[project.id] ? <ChevronDown size={14} strokeWidth={2.5} /> : <ChevronRight size={14} strokeWidth={2.5} />}
                                        </button>
                                        <LayoutDashboard size={14} className="text-gray-500" />
                                        <Link href={`/pmp/projects/${project.id}`} className="font-bold text-[13px] text-[#1E5A7A] hover:underline" onClick={(e) => e.stopPropagation()}>
                                            {project.name}
                                        </Link>
                                    </div>
                                </div>

                                {/* 3. صفوف المهام جوة المشروع */}
                                {expandedProjects[project.id] && project.tasks && (() => {
                                    const mainTasks = project.tasks.filter((t: any) => !t.parent_task_id);
                                    
                                    if (mainTasks.length === 0) {
                                        return <div className="pl-16 py-3 text-xs font-medium text-gray-400 border-b border-gray-50">No tasks in this project yet.</div>;
                                    }

                                    return mainTasks.map((mainTask: any) => {
                                        const subtasks = project.tasks.filter((t: any) => t.parent_task_id === mainTask.id);
                                        const hasSubtasks = subtasks.length > 0;

                                        return (
                                            <React.Fragment key={mainTask.id}>
                                                <div 
                                                    className="grid grid-cols-12 gap-4 px-6 py-3 items-center hover:bg-gray-50 transition-colors border-b border-gray-50 cursor-pointer"
                                                    onClick={() => onTaskClick && onTaskClick(mainTask)}
                                                >
                                                    <div className="col-span-5 md:col-span-5 flex items-center gap-2 pl-12 pr-4">
                                                        {hasSubtasks ? (
                                                            <button onClick={(e) => toggleTask(mainTask.id, e)} className="text-gray-400 hover:text-[#1E5A7A] p-0.5">
                                                                {expandedTasks[mainTask.id] ? <ChevronDown size={14} strokeWidth={2.5} /> : <ChevronRight size={14} strokeWidth={2.5} />}
                                                            </button>
                                                        ) : (
                                                            <div className="w-5" />
                                                        )}
                                                        <span className="font-bold text-sm text-[#1F2937] hover:text-[#1E5A7A] truncate">
                                                            {mainTask.title}
                                                        </span>
                                                    </div>
                                                    <div className="col-span-2 md:col-span-2">
                                                        <div className="w-6 h-6 rounded-full border border-dashed border-gray-300 text-gray-400 flex items-center justify-center bg-gray-50 text-[10px] font-black">--</div>
                                                    </div>
                                                    <div className="col-span-3 md:col-span-2">{getStatusUI(mainTask.status)}</div>
                                                    <div className="col-span-2 md:col-span-2">{getPriorityUI(mainTask.priority)}</div>
                                                    <div className="hidden md:block col-span-1 text-[11px] font-medium text-gray-400">
                                                        {new Date(mainTask.created_at).toLocaleDateString('en-GB')}
                                                    </div>
                                                </div>

                                                {/* 4. صفوف المهام الفرعية (Subtasks) */}
                                                {expandedTasks[mainTask.id] && hasSubtasks && subtasks.map((subtask: any) => (
                                                    <div 
                                                        key={subtask.id} 
                                                        className="grid grid-cols-12 gap-4 px-6 py-2.5 items-center bg-gray-50/50 hover:bg-gray-100 transition-colors border-b border-gray-50 cursor-pointer"
                                                        onClick={() => onTaskClick && onTaskClick(mainTask)} // 🌟 زي الجانت: بيفتح الرئيسية
                                                    >
                                                        <div className="col-span-5 md:col-span-5 flex items-center gap-1.5 pl-20 pr-4">
                                                            <CornerDownRight size={14} className="text-gray-300 shrink-0" />
                                                            <span className="font-semibold text-xs text-gray-600 hover:text-[#1E5A7A] truncate">
                                                                {subtask.title}
                                                            </span>
                                                        </div>
                                                        <div className="col-span-2 md:col-span-2">
                                                            <div className="w-6 h-6 rounded-full border border-dashed border-gray-300 text-gray-400 flex items-center justify-center bg-gray-50 text-[10px] font-black">--</div>
                                                        </div>
                                                        <div className="col-span-3 md:col-span-2">{getStatusUI(subtask.status)}</div>
                                                        <div className="col-span-2 md:col-span-2">{getPriorityUI(subtask.priority)}</div>
                                                        <div className="hidden md:block col-span-1 text-[11px] font-medium text-gray-400">
                                                            {new Date(subtask.created_at).toLocaleDateString('en-GB')}
                                                        </div>
                                                    </div>
                                                ))}
                                            </React.Fragment>
                                        );
                                    });
                                })()}
                            </div>
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
}