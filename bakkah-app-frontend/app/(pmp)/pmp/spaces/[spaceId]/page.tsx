// app/(main)/pmp/spaces/[spaceId]/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { List, LayoutTemplate, CalendarDays, Calendar, LineChart, Sparkles } from 'lucide-react';
import { PmpService } from '@/services/pmp.service';


// هنستورد المكونات الجديدة اللي هنعملها مخصوص للمساحات
import WorkspaceGanttView from '@/components/pmp/workspace/WorkspaceGanttView';
import WorkspaceTableView from '@/components/pmp/workspace/WorkspaceTableView';
// import WorkspaceKanbanView from '@/components/pmp/workspace/WorkspaceKanbanView';

type ViewType = 'overview' | 'table' | 'kanban' | 'gantt' | 'calendar' | 'metrics';

export default function SpacePage() {
    const params = useParams();
    const spaceId = params.spaceId as string;

    const [activeView, setActiveView] = useState<ViewType>('overview');
    const [space, setSpace] = useState<any>(null);
    const [masterData, setMasterData] = useState<any[]>([]); // الداتا الشجرية اللي جبناها من الباك إند
    const [isLoading, setIsLoading] = useState(true);

    const fetchData = async () => {
        setIsLoading(true);
        try {
            // جلب بيانات المساحة نفسها (اسمها ووصفها)
            const spaces = await PmpService.getSpaces();
            const currentSpace = spaces.find((s: any) => s.id === spaceId);
            if (currentSpace) setSpace(currentSpace);

            // جلب الداتا الشجرية (Folders -> Projects -> Tasks)
            const data = await PmpService.getMasterGantt(spaceId);
            setMasterData(data);
        } catch (error) {
            console.error("Error fetching space data:", error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (spaceId) fetchData();
    }, [spaceId]);

    const renderActiveView = () => {
        switch (activeView) {
            case 'overview':
                // ده الكود اللي بيعرض الكروت (Active Projects, Tasks, etc) اللي في الصورة التانية
                return <SpaceOverview data={masterData} space={space} />;
            case 'gantt':
                return <WorkspaceGanttView data={masterData} spaceId={spaceId} isLoading={isLoading} />;
            case 'table':
                // هتحتاجي تعملي كومبوننت جدول يعرض كل التاسكات متجمعة
                return <WorkspaceTableView data={masterData} isLoading={isLoading} />;
            // case 'kanban':
            //     // هتحتاجي تعملي كومبوننت كانبان مجمع
            //     return <WorkspaceKanbanView data={masterData} isLoading={isLoading} />;
            default:
                return null;
        }
    };

    return (
        <div className="space-y-6">
            {/* الهيدر زي اللي في صفحة المشروع */}
            <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
                <h1 className="text-3xl font-black text-[#1F2937] tracking-tight">
                    {space ? space.name : 'Workspace Overview'}
                </h1>
                <p className="text-gray-500 font-medium text-sm max-w-2xl leading-relaxed mb-6">
                    View all projects, folders, and tasks across this entire workspace.
                </p>
            </div>

            {/* التبويبات (Tabs) */}
            <div className="flex items-center gap-2 border-b border-gray-200 pb-px overflow-x-auto hide-scrollbar">
                <button onClick={() => setActiveView('overview')} className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold transition-all border-b-2 whitespace-nowrap ${activeView === 'overview' ? 'border-[#1E5A7A] text-[#1E5A7A]' : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-t-xl'}`}>Overview</button>

                {/* 🌟 السطر ده اللي كان ناقص عشان يظهر زرار הـ Table 🌟 */}
                <button onClick={() => setActiveView('table')} className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold transition-all border-b-2 whitespace-nowrap ${activeView === 'table' ? 'border-[#1E5A7A] text-[#1E5A7A]' : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-t-xl'}`}><List size={18} strokeWidth={2.5} /> Table</button>
                <button onClick={() => setActiveView('gantt')} className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold transition-all border-b-2 whitespace-nowrap ${activeView === 'gantt' ? 'border-[#1E5A7A] text-[#1E5A7A]' : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-t-xl'}`}><CalendarDays size={18} strokeWidth={2.5} /> Master Gantt</button>
            </div>

            {/* عرض المحتوى بناءً على التبويب */}
            <div>{renderActiveView()}</div>
        </div>
    );
}

// مكون بسيط لعرض صفحة الـ Overview المبدئية
function SpaceOverview({ data, space }: { data: any[], space: any }) {
    // هنا هتحسبي عدد المشاريع النشطة والمهام المكتملة من الـ data
    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-2">Total Projects</h3>
                <p className="text-4xl font-black text-[#1F2937]">{/* إجمالي المشاريع */}</p>
            </div>
            {/* ضيفي كروت للمهام المتأخرة والمهام المكتملة */}
        </div>
    );
}