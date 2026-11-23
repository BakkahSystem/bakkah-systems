'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LayoutDashboard, Folder as FolderIcon, Calendar, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { KanbanSkeleton } from '@/components/pmp/shared/PmpSkeleton';

export default function WorkspaceKanbanView({
    data,
    isLoading,
    onUpdateProject
}: {
    data: any[];
    isLoading: boolean;
    onUpdateProject?: (id: string, field: string, val: string) => void;
}) {
    const router = useRouter();
    const [isAddingColumn, setIsAddingColumn] = useState(false);
    const [newColumnName, setNewColumnName] = useState('');
    const [localStatuses, setLocalStatuses] = useState<string[]>([]);

    const baseStatuses = ['Planning', 'In Progress', 'Done'];

    const allProjects = useMemo(() => {
        if (!data) return [];
        return data.flatMap((folder: any) =>
            (folder.projects || []).map((p: any) => ({ ...p, folder_name: folder.name }))
        );
    }, [data]);

    const statuses = useMemo(() => {
        const existingStatuses = allProjects.map((p: any) => p.status).filter(Boolean);
        return Array.from(new Set([...baseStatuses, ...localStatuses, ...existingStatuses]));
    }, [allProjects, localStatuses]);

    if (isLoading) return <KanbanSkeleton />;

    const handleDragStart = (e: React.DragEvent, projectId: string) => {
        e.dataTransfer.setData('projectId', projectId);
    };
    const handleDragOver = (e: React.DragEvent) => e.preventDefault();
    const handleDrop = (e: React.DragEvent, newStatus: string) => {
        e.preventDefault();
        const projectId = e.dataTransfer.getData('projectId');
        if (projectId && onUpdateProject) {
            const project = allProjects.find((p: any) => p.id === projectId);
            if (project && project.status !== newStatus) {
                onUpdateProject(projectId, 'status', newStatus);
            }
        }
    };

    const handleSaveNewColumn = () => {
        if (newColumnName.trim()) {
            setLocalStatuses(prev => [...prev, newColumnName.trim()]);
            setNewColumnName('');
            setIsAddingColumn(false);
        }
    };

    const handleDeleteColumn = (colName: string) => {
        setLocalStatuses(prev => prev.filter(s => s !== colName));
    };

    return (
        <div className="flex gap-5 overflow-x-auto pb-4 hide-scrollbar min-h-[500px] animate-fade-in-up items-start">
            {statuses.map((column: string) => {
                const columnProjects = allProjects.filter((p: any) => p.status === column || (!p.status && column === 'Planning'));
                const isCustomColumn = !baseStatuses.includes(column);

                return (
                    <div
                        key={column}
                        className="flex-1 min-w-[310px] bg-[#0E1422] rounded-3xl p-4 border border-white/[0.07] flex flex-col transition-colors hover:border-white/[0.12] group/column"
                        onDragOver={handleDragOver}
                        onDrop={(e) => handleDrop(e, column)}
                    >
                        <div className="flex items-center justify-between mb-4 px-2">
                            <h3 className="font-black text-slate-200 text-xs uppercase tracking-widest">{column}</h3>
                            <div className="flex items-center gap-2">
                                {isCustomColumn && columnProjects.length === 0 && (
                                    <button
                                        onClick={() => handleDeleteColumn(column)}
                                        className="opacity-0 group-hover/column:opacity-100 p-1.5 text-slate-500 hover:text-[#F43F5E] hover:bg-[#B03052]/15 rounded-lg transition-all"
                                        title="Delete Section"
                                    >
                                        <Trash2 size={14} strokeWidth={2.5} />
                                    </button>
                                )}
                                <span className="bg-white/[0.06] text-slate-300 text-xs font-bold px-2.5 py-0.5 rounded-full border border-white/[0.08]">
                                    {columnProjects.length}
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-col gap-3 flex-1">
                            {columnProjects.map((project: any) => {
                                const mainTasks = project.tasks?.filter((t: any) => !t.parent_task_id) || [];
                                const completedTasks = mainTasks.filter((t: any) => t.status === 'Done').length;
                                const progressPercent = mainTasks.length > 0 ? Math.round((completedTasks / mainTasks.length) * 100) : 0;

                                return (
                                    <div
                                        key={project.id}
                                        draggable
                                        onDragStart={(e) => handleDragStart(e, project.id)}
                                        onClick={() => router.push(`/pmp/projects/${project.id}`)}
                                        className="bg-[#131C2E] p-4 rounded-2xl border border-white/[0.08] hover:border-[#38BDF8]/40 hover:bg-[#172238] transition-all cursor-grab active:cursor-grabbing group shadow-md"
                                    >
                                        <div className="flex items-start justify-between mb-3 gap-2">
                                            <h4 className="font-bold text-sm text-slate-100 group-hover:text-[#38BDF8] transition-colors line-clamp-2 leading-relaxed flex-1">
                                                {project.name}
                                            </h4>
                                            <div className="p-1.5 bg-[#1E5A7A]/25 text-[#38BDF8] rounded-lg shrink-0">
                                                <LayoutDashboard size={14} strokeWidth={2.5} />
                                            </div>
                                        </div>

                                        <div className="mb-3.5">
                                            <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 mb-1.5">
                                                <span className="flex items-center gap-1"><CheckCircle2 size={12} /> {completedTasks}/{mainTasks.length} Tasks</span>
                                                <span className={progressPercent === 100 ? 'text-emerald-400' : 'text-[#38BDF8]'}>{progressPercent}%</span>
                                            </div>
                                            <div className="w-full h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                                                <div className={`h-full rounded-full transition-all duration-500 ${progressPercent === 100 ? 'bg-emerald-500' : 'bg-gradient-to-r from-[#1E5A7A] to-[#38BDF8]'}`} style={{ width: `${progressPercent}%` }} />
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between pt-3 border-t border-white/[0.06] text-[11px] font-bold text-slate-400">
                                            <div className="flex items-center gap-1.5 truncate max-w-[60%]">
                                                <FolderIcon size={12} className="shrink-0 text-slate-500" />
                                                <span className="truncate">{project.folder_name || 'Workspace'}</span>
                                            </div>
                                            {(project.start_date || project.due_date) && (
                                                <div className="flex items-center gap-1 shrink-0 text-slate-400">
                                                    <Calendar size={12} />
                                                    <span>
                                                        {project.due_date ? new Date(project.due_date).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' }) : 'No Due'}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}

                            {columnProjects.length === 0 && (
                                <div className="flex-1 border-2 border-dashed border-white/[0.08] rounded-2xl flex items-center justify-center p-6 text-slate-500 text-xs font-bold bg-white/[0.01]">
                                    Drop project here
                                </div>
                            )}
                        </div>
                    </div>
                );
            })}

            {isAddingColumn ? (
                <div className="min-w-[310px] bg-[#131C2E] rounded-3xl p-5 border border-[#38BDF8]/40 shadow-xl flex flex-col justify-center animate-fade-in-up">
                    <input
                        autoFocus
                        value={newColumnName}
                        onChange={(e) => setNewColumnName(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') handleSaveNewColumn(); }}
                        className="w-full bg-[#0B0F1A] border border-white/[0.1] rounded-xl px-4 py-3 text-sm font-bold text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#38BDF8] mb-3"
                        placeholder="Status name (e.g. On Hold)"
                    />
                    <div className="flex gap-2">
                        <button onClick={handleSaveNewColumn} className="flex-1 bg-[#1E5A7A] hover:bg-[#2A6B8F] text-white text-xs font-bold py-2.5 rounded-xl transition-colors">Save</button>
                        <button onClick={() => setIsAddingColumn(false)} className="flex-1 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-slate-300 text-xs font-bold py-2.5 rounded-xl transition-colors">Cancel</button>
                    </div>
                </div>
            ) : (
                <div onClick={() => setIsAddingColumn(true)} className="min-w-[310px] bg-[#0E1422]/60 hover:bg-[#131C2E] rounded-3xl p-5 border-2 border-dashed border-white/[0.1] flex flex-col items-center justify-center cursor-pointer transition-all hover:border-[#38BDF8]/40 group min-h-[150px]">
                    <div className="w-10 h-10 rounded-full bg-white/[0.05] border border-white/[0.1] flex items-center justify-center text-slate-400 group-hover:text-[#38BDF8] group-hover:bg-[#1E5A7A]/25 transition-all mb-2"><Plus size={20} strokeWidth={2.5} /></div>
                    <span className="text-sm font-bold text-slate-400 group-hover:text-[#38BDF8] transition-colors">Add Section</span>
                </div>
            )}
        </div>
    );
}