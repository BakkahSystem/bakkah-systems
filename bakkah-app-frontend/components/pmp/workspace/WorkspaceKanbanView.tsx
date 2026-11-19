'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, LayoutDashboard, Folder as FolderIcon, Calendar, CheckCircle2, Plus, Trash2 } from 'lucide-react';

export default function WorkspaceKanbanView({
    data,
    isLoading,
    onUpdateProject
}: {
    data: any[],
    isLoading: boolean,
    onUpdateProject?: (id: string, field: string, val: string) => void
}) {
    const router = useRouter();
    const [isAddingColumn, setIsAddingColumn] = useState(false);
    const [newColumnName, setNewColumnName] = useState('');

    // 🌟 مصفوفة للحالات الإضافية اللي اليوزر بيضيفها 🌟
    const [localStatuses, setLocalStatuses] = useState<string[]>([]);

    const baseStatuses = ['Planning', 'In Progress', 'Done'];

    const allProjects = useMemo(() => {
        if (!data) return [];
        return data.flatMap((folder: any) =>
            (folder.projects || []).map((p: any) => ({ ...p, folder_name: folder.name }))
        );
    }, [data]);

    // 🌟 دمج الحالات الأساسية مع المُضافة محلياً مع اللي جاية من المشاريع 🌟
    const statuses = useMemo(() => {
        const existingStatuses = allProjects.map((p: any) => p.status).filter(Boolean);
        return Array.from(new Set([...baseStatuses, ...localStatuses, ...existingStatuses]));
    }, [allProjects, localStatuses]);

    if (isLoading) return <div className="flex justify-center p-10"><Loader2 className="w-8 h-8 text-[#1E5A7A] animate-spin" /></div>;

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

    // 🌟 إضافة العمود للإستيت المحلي 🌟
    const handleSaveNewColumn = () => {
        if (newColumnName.trim()) {
            setLocalStatuses(prev => [...prev, newColumnName.trim()]);
            setNewColumnName('');
            setIsAddingColumn(false);
        }
    };

    // 🌟 حذف العمود 🌟
    const handleDeleteColumn = (colName: string) => {
        setLocalStatuses(prev => prev.filter(s => s !== colName));
    };

    return (
        <div className="flex gap-6 overflow-x-auto pb-4 hide-scrollbar min-h-[500px] animate-fade-in-up items-start">
            {statuses.map((column: string) => {
                const columnProjects = allProjects.filter((p: any) => p.status === column || (!p.status && column === 'Planning'));
                const isCustomColumn = !baseStatuses.includes(column);

                return (
                    <div
                        key={column}
                        className="flex-1 min-w-[320px] bg-gray-50/80 rounded-3xl p-5 border border-gray-100 flex flex-col transition-colors hover:bg-gray-50 group/column"
                        onDragOver={handleDragOver}
                        onDrop={(e) => handleDrop(e, column)}
                    >
                        <div className="flex items-center justify-between mb-5 px-1">
                            <h3 className="font-black text-[#1F2937] text-sm uppercase tracking-wider">{column}</h3>
                            <div className="flex items-center gap-2">
                                {/* 🌟 زرار المسح يظهر لو السكشن مضاف وفاضي 🌟 */}
                                {isCustomColumn && columnProjects.length === 0 && (
                                    <button
                                        onClick={() => handleDeleteColumn(column)}
                                        className="opacity-0 group-hover/column:opacity-100 p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                                        title="Delete Section"
                                    >
                                        <Trash2 size={14} strokeWidth={2.5} />
                                    </button>
                                )}
                                <span className="bg-white text-gray-500 text-xs font-bold px-3 py-1 rounded-full border border-gray-200 shadow-sm">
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
                                        className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md hover:border-[#1E5A7A]/30 transition-all cursor-grab active:cursor-grabbing group"
                                    >
                                        <div className="flex items-start justify-between mb-3 gap-2">
                                            <h4 className="font-bold text-sm text-[#1F2937] group-hover:text-[#1E5A7A] transition-colors line-clamp-2 leading-relaxed flex-1">
                                                {project.name}
                                            </h4>
                                            <div className="p-1.5 bg-[#1E5A7A]/5 text-[#1E5A7A] rounded-lg shrink-0">
                                                <LayoutDashboard size={14} strokeWidth={2.5} />
                                            </div>
                                        </div>

                                        <div className="mb-4">
                                            <div className="flex items-center justify-between text-xs font-bold text-gray-500 mb-1.5">
                                                <span className="flex items-center gap-1"><CheckCircle2 size={12} /> {completedTasks}/{mainTasks.length} Tasks</span>
                                                <span className={progressPercent === 100 ? 'text-green-600' : ''}>{progressPercent}%</span>
                                            </div>
                                            <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                                <div className={`h-full rounded-full transition-all duration-500 ${progressPercent === 100 ? 'bg-green-500' : 'bg-[#1E5A7A]'}`} style={{ width: `${progressPercent}%` }} />
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between pt-3 border-t border-gray-50 text-xs font-bold text-gray-400">
                                            <div className="flex items-center gap-1.5 truncate max-w-[60%]">
                                                <FolderIcon size={12} className="shrink-0" />
                                                <span className="truncate">{project.folder_name || 'Workspace'}</span>
                                            </div>
                                            {(project.start_date || project.due_date) && (
                                                <div className="flex items-center gap-1 shrink-0">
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
                                <div className="flex-1 border-2 border-dashed border-gray-200 rounded-2xl flex items-center justify-center p-6 text-gray-400 text-sm font-medium bg-white/50">
                                    Drop project here
                                </div>
                            )}
                        </div>
                    </div>
                );
            })}

            {/* 🌟 إضافة عمود جديد 🌟 */}
            {isAddingColumn ? (
                <div className="min-w-[320px] bg-white rounded-3xl p-5 border-2 border-[#1E5A7A]/30 shadow-sm flex flex-col justify-center animate-fade-in-up">
                    <input
                        autoFocus
                        value={newColumnName}
                        onChange={(e) => setNewColumnName(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') handleSaveNewColumn(); }}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold text-[#1F2937] focus:outline-none focus:border-[#1E5A7A] focus:ring-2 focus:ring-[#1E5A7A]/10 mb-3"
                        placeholder="Status name (e.g. On Hold)"
                    />
                    <div className="flex gap-2">
                        <button onClick={handleSaveNewColumn} className="flex-1 bg-[#1E5A7A] hover:bg-[#154560] text-white text-xs font-bold py-2.5 rounded-xl transition-colors shadow-sm">Save</button>
                        <button onClick={() => setIsAddingColumn(false)} className="flex-1 bg-white hover:bg-gray-50 border border-gray-200 text-gray-600 text-xs font-bold py-2.5 rounded-xl transition-colors">Cancel</button>
                    </div>
                </div>
            ) : (
                <div onClick={() => setIsAddingColumn(true)} className="min-w-[320px] bg-gray-50/50 hover:bg-gray-50 rounded-3xl p-5 border-2 border-dashed border-gray-200 flex flex-col items-center justify-center cursor-pointer transition-all hover:border-[#1E5A7A]/30 group min-h-[150px]">
                    <div className="w-10 h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-400 group-hover:text-[#1E5A7A] group-hover:bg-[#1E5A7A]/5 transition-all mb-2 shadow-sm"><Plus size={20} strokeWidth={2.5} /></div>
                    <span className="text-sm font-bold text-gray-500 group-hover:text-[#1E5A7A] transition-colors">Add Section</span>
                </div>
            )}
        </div>
    );
}