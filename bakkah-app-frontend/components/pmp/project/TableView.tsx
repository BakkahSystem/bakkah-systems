// components/pmp/project/TableView.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { Loader2, Plus, CornerDownRight } from 'lucide-react';
import { Task } from '@/types/pmp.types';
import { PmpService } from '@/services/pmp.service';

// 🌟 استدعاء المكونات المشتركة
import TaskRow, { getStatusUI, getPriorityUI } from '@/components/pmp/shared/TaskRow';

export { getStatusUI, getPriorityUI };

export default function TableView({ tasks, allTasks = [], isLoading, onUpdate, onCreate, onCreateSubtask, isCreating, onTaskClick, statuses }: any) {
    const [newTaskTitle, setNewTaskTitle] = useState('');
    const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
    const [newSubtaskTitles, setNewSubtaskTitles] = useState<Record<string, string>>({}); // 🌟 لإضافة الساب تاسكس

    const [members, setMembers] = useState<any[]>([]);
    const [teams, setTeams] = useState<any[]>([]);

    useEffect(() => {
        const fetchAssignees = async () => {
            if (!tasks || tasks.length === 0) return;
            try {
                const projectId = tasks[0].project_id;
                const projects = await PmpService.getProjects();
                const project = projects.find(p => p.id === projectId);
                if (project) {
                    const [fetchedMembers, fetchedTeams] = await Promise.all([
                        PmpService.getWorkspaceUsers(project.space_id),
                        PmpService.getSpaceTeams(project.space_id)
                    ]);
                    setMembers(fetchedMembers || []);
                    setTeams(fetchedTeams || []);
                }
            } catch (error) { console.error(error); }
        };
        fetchAssignees();
    }, [tasks.length]);

    const toggleRow = (taskId: string) => setExpandedRows(prev => ({ ...prev, [taskId]: !prev[taskId] }));

    return (
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 animate-fade-in-up pb-2 overflow-visible">
            <div className="grid grid-cols-12 gap-4 px-6 py-4 border-b border-gray-100 bg-[#F8FAFC]/80 text-xs font-extrabold text-gray-500 uppercase tracking-wider rounded-t-3xl">
                <div className="col-span-5 md:col-span-5">Task Name</div>
                <div className="col-span-2 md:col-span-2">Assignee</div>
                <div className="col-span-3 md:col-span-2">Status</div>
                <div className="col-span-2 md:col-span-2">Priority</div>
                <div className="hidden md:block col-span-1">Added On</div>
            </div>

            {isLoading ? (
                <div className="flex justify-center p-10"><Loader2 className="w-8 h-8 text-[#1E5A7A] animate-spin" /></div>
            ) : (
                <div className="flex flex-col">
                    {tasks.map((task: Task) => {
                        const subtasks = allTasks.filter((t: Task) => t.parent_task_id === task.id);
                        return (
                            <React.Fragment key={task.id}>
                                <TaskRow task={task} hasSubtasks={subtasks.length > 0} isExpanded={expandedRows[task.id]} onToggleExpand={() => toggleRow(task.id)} onUpdate={onUpdate} onClick={() => onTaskClick(task)} statuses={statuses} members={members} teams={teams} isProjectView={true} />

                                {expandedRows[task.id] && (
                                    <div className="bg-gray-50/30 animate-fade-in-up border-b border-gray-100">
                                        {subtasks.map((subtask: Task) => (
                                            <TaskRow key={subtask.id} task={subtask} isSubtask={true} onUpdate={onUpdate} onClick={() => onTaskClick(subtask)} statuses={statuses} members={members} teams={teams} isProjectView={true} />
                                        ))}
                                        {/* 🌟 تعديل الـ padding بتاع إضافة ساب تاسك جديدة 🌟 */}
                                        <form onSubmit={(e) => { e.preventDefault(); if (newSubtaskTitles[task.id] && onCreateSubtask) { onCreateSubtask(task.id, newSubtaskTitles[task.id]); setNewSubtaskTitles({ ...newSubtaskTitles, [task.id]: '' }); } }} className="grid grid-cols-12 gap-4 px-6 py-2.5 items-center group">
                                            <div className="col-span-12 flex items-center gap-2 pl-[32px]">
                                                <CornerDownRight size={14} className="text-[#1E5A7A]/50 shrink-0" />
                                                <input type="text" value={newSubtaskTitles[task.id] || ''} onChange={e => setNewSubtaskTitles({ ...newSubtaskTitles, [task.id]: e.target.value })} placeholder="Add subtask... (Press Enter)" className="text-xs font-bold text-[#1E5A7A] bg-transparent border-none outline-none focus:ring-0 w-full placeholder-[#1E5A7A]/30" />
                                            </div>
                                        </form>
                                    </div>
                                )}
                            </React.Fragment>
                        );
                    })}

                    <form onSubmit={(e) => { e.preventDefault(); if (newTaskTitle.trim()) { onCreate(newTaskTitle); setNewTaskTitle(''); } }} className="grid grid-cols-12 gap-4 px-6 py-4 items-center hover:bg-gray-50 transition-colors group mt-2 rounded-b-3xl">
                        <div className="col-span-12 flex items-center gap-3 pl-2">
                            {isCreating ? <Loader2 className="w-4 h-4 text-gray-400 animate-spin shrink-0" /> : <Plus className="w-4 h-4 text-gray-400 shrink-0" />}
                            <input type="text" value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} placeholder="Add new main task... (Press Enter)" className="w-full bg-transparent border-none text-sm font-bold text-[#1F2937] focus:outline-none focus:ring-0 placeholder-gray-400" disabled={isCreating} />
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}