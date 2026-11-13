'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { List, LayoutTemplate, CalendarDays, Calendar, LineChart, FolderOpen } from 'lucide-react';
import { PmpService } from '@/services/pmp.service';

// هنستخدم نفس مكون الجانت اللي عملناه للمساحة لأنه بيقبل نفس شكل الداتا
import WorkspaceGanttView from '@/components/pmp/workspace/WorkspaceGanttView';
// لو هتعملي components للجدول والكانبان بعدين استدعيهم هنا

type ViewType = 'overview' | 'table' | 'kanban' | 'gantt' | 'calendar' | 'metrics';

export default function FolderPage() {
    const params = useParams();
    const folderId = params.folderId as string;

    const [activeView, setActiveView] = useState<ViewType>('overview');
    const [folder, setFolder] = useState<any>(null);
    const [masterData, setMasterData] = useState<any[]>([]); 
    const [isLoading, setIsLoading] = useState(true);

    const fetchData = async () => {
        setIsLoading(true);
        try {
            // جلب الداتا الشجرية للفولدر ده بس
            const data = await PmpService.getFolderMasterGantt(folderId);
            setMasterData(data);
            
            // الداتا راجعة فيها تفاصيل الفولدر في أول عنصر
            if (data && data.length > 0) {
                setFolder({ id: data[0].id, name: data[0].name });
            }
        } catch (error) {
            console.error("Error fetching folder data:", error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (folderId) fetchData();
    }, [folderId]);

    const renderActiveView = () => {
        switch (activeView) {
            case 'overview':
                return <FolderOverview data={masterData} folder={folder} />;
            case 'gantt':
                return <WorkspaceGanttView data={masterData} spaceId={folder?.space_id} isLoading={isLoading} />;
            // تقدري تضيفي Table و Kanban هنا بعدين
            default:
                return (
                    <div className="bg-white rounded-3xl p-10 text-center text-gray-500 border border-gray-100">
                        This view is under construction.
                    </div>
                );
        }
    };

    return (
        <div className="space-y-6 animate-fade-in-up">
            {/* الهيدر */}
            <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-blue-50 text-[#1E5A7A] rounded-lg">
                        <FolderOpen size={24} strokeWidth={2.5} />
                    </div>
                    <h1 className="text-3xl font-black text-[#1F2937] tracking-tight">
                        {folder ? folder.name : 'Loading Folder...'}
                    </h1>
                </div>
                <p className="text-gray-500 font-medium text-sm max-w-2xl leading-relaxed mb-6">
                    Manage projects and tasks inside this folder.
                </p>
            </div>

            {/* التبويبات (Tabs) */}
            <div className="flex items-center gap-2 border-b border-gray-200 pb-px overflow-x-auto hide-scrollbar">
                <button onClick={() => setActiveView('overview')} className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold transition-all border-b-2 whitespace-nowrap ${activeView === 'overview' ? 'border-[#1E5A7A] text-[#1E5A7A]' : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-t-xl'}`}>Overview</button>
                <button onClick={() => setActiveView('gantt')} className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold transition-all border-b-2 whitespace-nowrap ${activeView === 'gantt' ? 'border-[#1E5A7A] text-[#1E5A7A]' : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-t-xl'}`}><CalendarDays size={18} strokeWidth={2.5} /> Folder Gantt</button>
                <button onClick={() => setActiveView('table')} className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold transition-all border-b-2 whitespace-nowrap ${activeView === 'table' ? 'border-[#1E5A7A] text-[#1E5A7A]' : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-t-xl'}`}><List size={18} strokeWidth={2.5} /> Table</button>
                <button onClick={() => setActiveView('kanban')} className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold transition-all border-b-2 whitespace-nowrap ${activeView === 'kanban' ? 'border-[#1E5A7A] text-[#1E5A7A]' : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-t-xl'}`}><LayoutTemplate size={18} strokeWidth={2.5} /> Kanban</button>
            </div>

            {/* عرض المحتوى */}
            <div>{renderActiveView()}</div>
        </div>
    );
}

function FolderOverview({ data, folder }: { data: any[], folder: any }) {
    if (!data || data.length === 0) return null;
    const projectsCount = data[0]?.projects?.length || 0;
    
    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-2">Projects in Folder</h3>
                <p className="text-4xl font-black text-[#1E5A7A]">{projectsCount}</p>
            </div>
            {/* ممكن تزودي كروت تانية هنا لعدد التاسكات */}
        </div>
    );
}