// components/pmp/shared/TaskRow.tsx
'use client';

import React, { useState } from 'react';
import { CheckCircle2, Loader2, Circle, AlertCircle, ArrowUpCircle, ChevronRight, ChevronDown, CornerDownRight } from 'lucide-react';

export const getStatusUI = (status: string) => {
    switch (status) {
        case 'Done': return <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-green-50 text-green-700 border border-green-200 w-fit transition-colors"><CheckCircle2 size={14} /> {status}</span>;
        case 'In Progress': return <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 w-fit transition-colors"><Loader2 size={14} className="animate-spin" /> {status}</span>;
        case 'To Do': return <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-gray-50 text-gray-600 border border-gray-200 w-fit transition-colors"><Circle size={14} /> {status}</span>;
        default: return <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200 w-fit transition-colors"><Circle size={14} /> {status}</span>;
    }
};

export const getPriorityUI = (priority: string) => {
    switch (priority) {
        case 'High': return <span className="flex items-center gap-1 text-xs font-bold text-red-600 bg-red-50/50 px-2 py-1 rounded-md border border-transparent"><AlertCircle size={14} /> High</span>;
        case 'Low': return <span className="flex items-center gap-1 text-xs font-bold text-gray-500 bg-gray-50 px-2 py-1 rounded-md border border-transparent"><ArrowUpCircle size={14} className="rotate-180" /> Low</span>;
        default: return <span className="flex items-center gap-1 text-xs font-bold text-orange-500 bg-orange-50/50 px-2 py-1 rounded-md border border-transparent"><ArrowUpCircle size={14} /> Medium</span>;
    }
};

export default function TaskRow({ task, isSubtask = false, hasSubtasks = false, isExpanded = false, onToggleExpand, onUpdate, onClick, statuses, members = [], teams = [], isProjectView = false }: any) {
    const [isStatusOpen, setIsStatusOpen] = useState(false);
    const [isPriorityOpen, setIsPriorityOpen] = useState(false);

    const zIndex = isStatusOpen || isPriorityOpen ? 50 : 1;
    
    const assignee = members.find((m: any) => m.user_id === task.assignee_id);
    const team = teams.find((t: any) => t.id === task.team_id);

    const getInitials = (name: string) => name?.substring(0, 2).toUpperCase() || 'UN';
    const getColor = (id: string) => {
        const colors = ['bg-purple-100 text-purple-700', 'bg-blue-100 text-blue-700', 'bg-green-100 text-green-700', 'bg-orange-100 text-orange-700', 'bg-pink-100 text-pink-700'];
        return colors[(id?.charCodeAt(0) || 0) % colors.length];
    };

    return (
        <div className={`grid grid-cols-12 gap-4 px-6 py-3.5 items-center hover:bg-gray-50 transition-colors group relative border-b border-gray-100 ${isSubtask ? 'bg-gray-50/50' : 'bg-white'}`} style={{ zIndex }}>
            <div className={`col-span-5 md:col-span-5 flex items-center gap-2 pr-4 ${isProjectView ? (isSubtask ? 'pl-8' : 'pl-2') : 'pl-12'}`}>
                {!isSubtask && hasSubtasks && (
                    <button onClick={onToggleExpand} className="text-gray-400 hover:text-[#1E5A7A] transition-colors p-1 rounded-md hover:bg-[#1E5A7A]/10">
                        {isExpanded ? <ChevronDown size={14} strokeWidth={2.5} /> : <ChevronRight size={14} strokeWidth={2.5} />}
                    </button>
                )}
                {!isSubtask && !hasSubtasks && <div className="w-6" />}
                {isSubtask && <CornerDownRight size={14} className="text-gray-300 mr-1" />}
                <span onClick={onClick} className={`font-bold text-sm truncate cursor-pointer transition-colors ${isSubtask ? 'text-gray-600 hover:text-[#1E5A7A]' : 'text-[#1F2937] hover:text-[#1E5A7A]'}`}>
                    {task.title}
                </span>
            </div>

            <div className="col-span-2 md:col-span-2 flex items-center">
                {task.team_id && team ? (
                    <div className="w-7 h-7 rounded-md bg-[#1E5A7A]/10 text-[#1E5A7A] flex items-center justify-center text-[10px] font-black border border-white shadow-sm" title={team.name}>{getInitials(team.name)}</div>
                ) : task.assignee_id && assignee ? (
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black border border-white shadow-sm ${getColor(assignee.user_id)}`} title={assignee.name}>{getInitials(assignee.name)}</div>
                ) : (
                    <div className="w-7 h-7 rounded-full border border-dashed border-gray-300 text-gray-400 flex items-center justify-center bg-gray-50 text-[10px] font-black" title="Unassigned">--</div>
                )}
            </div>

            <div className="col-span-3 md:col-span-2 relative">
                <div onClick={() => setIsStatusOpen(!isStatusOpen)} className="cursor-pointer w-fit hover:opacity-80 transition-opacity">{getStatusUI(task.status)}</div>
                {isStatusOpen && (
                    <>
                        <div className="fixed inset-0 z-30" onClick={() => setIsStatusOpen(false)} />
                        <div className="absolute top-full left-0 mt-2 w-40 bg-white border border-gray-100 rounded-xl shadow-xl z-50 py-1.5 animate-fade-in-up">
                            {statuses.map((s: string) => (
                                <div key={s} onClick={() => { onUpdate(task.id, 'status', s); setIsStatusOpen(false); }} className="px-3 py-2 cursor-pointer hover:bg-gray-50 flex items-center transition-colors">
                                    {getStatusUI(s)}
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </div>

            <div className="col-span-2 md:col-span-2 relative">
                <div onClick={() => setIsPriorityOpen(!isPriorityOpen)} className="cursor-pointer w-fit hover:opacity-80 transition-opacity">{getPriorityUI(task.priority)}</div>
                {isPriorityOpen && (
                    <>
                        <div className="fixed inset-0 z-30" onClick={() => setIsPriorityOpen(false)} />
                        <div className="absolute top-full left-0 mt-2 w-32 bg-white border border-gray-100 rounded-xl shadow-xl z-50 py-1.5 animate-fade-in-up">
                            {['Low', 'Medium', 'High'].map(p => (
                                <div key={p} onClick={() => { onUpdate(task.id, 'priority', p); setIsPriorityOpen(false); }} className="px-3 py-2 cursor-pointer hover:bg-gray-50 flex items-center transition-colors">
                                    {getPriorityUI(p)}
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </div>

            <div className="hidden md:block col-span-1 text-[11px] font-medium text-gray-400">
                {new Date(task.created_at).toLocaleDateString('en-GB')}
            </div>
        </div>
    );
}