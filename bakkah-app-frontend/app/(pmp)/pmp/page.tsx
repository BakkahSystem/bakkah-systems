'use client';

import React, { useState } from 'react';
import { FolderKanban, CheckCircle2, Clock, ArrowUpRight, Sparkles, CalendarDays, FileSpreadsheet } from 'lucide-react';
import Link from 'next/link';
import { usePmpDashboard } from '@/hooks/pmp/usePmpDashboard';
import { DashboardSkeleton } from '@/components/pmp/shared/PmpSkeleton';
import AutoCreateFromExcelModal from '@/components/pmp/excel-import/AutoCreateFromExcelModal';

export default function PmpDashboard() {
    const { stats, isLoading, username } = usePmpDashboard();
    const [isExcelImportOpen, setIsExcelImportOpen] = useState(false);

    if (isLoading) {
        return <DashboardSkeleton />;
    }

    const todayLabel = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric'
    });

    return (
        <div className="space-y-8 animate-fade-in-up pb-10 max-w-7xl mx-auto">
            {/* Hero Banner */}
            <div className="relative overflow-hidden bg-gradient-to-br from-[#131C2E] via-[#101827] to-[#0D1322] p-7 md:p-8 rounded-3xl border border-white/[0.08] shadow-xl">
                <div className="pointer-events-none absolute -right-16 -top-16 w-64 h-64 bg-[#1E5A7A]/25 blur-[90px] rounded-full" />
                <div className="pointer-events-none absolute right-32 -bottom-20 w-48 h-48 bg-[#B03052]/15 blur-[80px] rounded-full" />

                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 mb-3 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.07]">
                            <CalendarDays size={13} className="text-[#38BDF8]" strokeWidth={1.75} />
                            {todayLabel}
                        </div>
                        <h1 className="text-2xl md:text-3xl font-extrabold text-slate-100 tracking-tight">
                            Welcome back, <span className="text-[#38BDF8] capitalize">{username}</span>
                        </h1>
                        <p className="text-slate-400 text-sm mt-1.5">
                            Here’s a live snapshot of your projects and upcoming deadlines.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 self-start md:self-center">
                        <button
                            type="button"
                            onClick={() => setIsExcelImportOpen(true)}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#1E5A7A] to-[#38BDF8] hover:brightness-110 text-slate-950 text-xs font-extrabold shadow-lg shadow-[#38BDF8]/20 transition-all cursor-pointer"
                        >
                            <FileSpreadsheet size={15} strokeWidth={2.2} />
                            Import Excel (AI)
                        </button>
                        <Link
                            href="/pmp/my-tasks"
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E5A7A]/25 hover:bg-[#1E5A7A]/40 text-[#38BDF8] border border-[#38BDF8]/25 text-xs font-bold transition-all"
                        >
                            <Sparkles size={14} strokeWidth={1.75} />
                            View My Tasks
                        </Link>
                    </div>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="relative overflow-hidden bg-[#111827] p-6 rounded-3xl border border-white/[0.07] hover:border-[#38BDF8]/30 transition-all group">
                    <div className="flex items-center justify-between mb-5">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Active Projects</span>
                        <div className="w-10 h-10 rounded-2xl bg-[#1E5A7A]/20 border border-[#38BDF8]/20 flex items-center justify-center text-[#38BDF8] group-hover:scale-105 transition-transform">
                            <FolderKanban size={19} strokeWidth={1.75} />
                        </div>
                    </div>
                    <p className="text-4xl font-extrabold text-slate-100 tabular-nums">{stats.activeProjects}</p>
                    <p className="text-xs text-slate-500 mt-2">Across all workspaces</p>
                </div>

                <div className="relative overflow-hidden bg-[#111827] p-6 rounded-3xl border border-white/[0.07] hover:border-[#B03052]/40 transition-all group">
                    <div className="flex items-center justify-between mb-5">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Due Within 7 Days</span>
                        <div className="w-10 h-10 rounded-2xl bg-[#B03052]/15 border border-[#B03052]/30 flex items-center justify-center text-[#F43F5E] group-hover:scale-105 transition-transform">
                            <Clock size={19} strokeWidth={1.75} />
                        </div>
                    </div>
                    <p className="text-4xl font-extrabold text-slate-100 tabular-nums">{stats.tasksDueSoon}</p>
                    <p className="text-xs text-slate-500 mt-2">Requires upcoming attention</p>
                </div>

                <div className="relative overflow-hidden bg-[#111827] p-6 rounded-3xl border border-white/[0.07] hover:border-emerald-500/30 transition-all group">
                    <div className="flex items-center justify-between mb-5">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Completed Tasks</span>
                        <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400 group-hover:scale-105 transition-transform">
                            <CheckCircle2 size={19} strokeWidth={1.75} />
                        </div>
                    </div>
                    <p className="text-4xl font-extrabold text-slate-100 tabular-nums">{stats.completedTasks}</p>
                    <p className="text-xs text-slate-500 mt-2">Marked as done</p>
                </div>
            </div>

            {/* Recent Projects */}
            {stats.recentProjects.length > 0 && (
                <div>
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-base font-bold text-slate-200 tracking-tight">Recent Projects</h2>
                        <span className="text-xs text-slate-500 font-medium">{stats.recentProjects.length} active</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {stats.recentProjects.map((project: any) => (
                            <Link href={`/pmp/projects/${project.id}`} key={project.id}>
                                <div className="p-5 bg-[#111827] border border-white/[0.07] rounded-2xl hover:border-[#38BDF8]/40 hover:bg-[#141D30] transition-all group cursor-pointer flex items-center justify-between">
                                    <div className="min-w-0 pr-3">
                                        <h3 className="font-bold text-sm text-slate-100 group-hover:text-[#38BDF8] transition-colors mb-1 truncate">
                                            {project.name}
                                        </h3>
                                        <p className="text-xs text-slate-500">Open project workspace</p>
                                    </div>
                                    <div className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/[0.06] flex items-center justify-center text-slate-400 group-hover:bg-[#1E5A7A]/25 group-hover:text-[#38BDF8] group-hover:border-[#38BDF8]/30 transition-all shrink-0">
                                        <ArrowUpRight size={16} strokeWidth={1.75} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                                    </div>
                                </div>
                            </Link>
                        ))}
                    </div>
                </div>
            )}
            <AutoCreateFromExcelModal
                isOpen={isExcelImportOpen}
                onClose={() => setIsExcelImportOpen(false)}
            />
        </div>
    );
}