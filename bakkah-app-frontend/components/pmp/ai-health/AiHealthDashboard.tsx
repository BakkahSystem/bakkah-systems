'use client';

import React from 'react';
import { BarChart3, Loader2, RefreshCw } from 'lucide-react';
import { useAiHealthDashboard } from '@/hooks/pmp/useAiHealthDashboard';
import AiHealthDarkSelect from './AiHealthDarkSelect';
import AiHealthAssistantPanel from './AiHealthAssistantPanel';
import AiHealthCharts from './AiHealthCharts';

export default function AiHealthDashboard({ projectId }: { projectId: string }) {
    const {
        scope,
        teamId,
        memberId,
        data,
        loading,
        isRefreshing,
        error,
        teamOptions,
        memberOptions,
        handleScopeChange,
        handleTeamChange,
        handleMemberChange,
        triggerRefresh,
    } = useAiHealthDashboard(projectId);

    return (
        <div className="space-y-6 text-slate-200">
            <div className="flex flex-col gap-4 bg-[#111827] border border-white/[0.08] rounded-2xl p-5 shadow-xl">
                <div className="min-w-0">
                    <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#38BDF8] uppercase tracking-wider mb-1">
                        <BarChart3 size={14} />
                        AI Health & Analytics
                    </div>
                    <h2 className="text-xl font-black text-slate-100 truncate">
                        {data?.title || 'Project Health Dashboard'}
                        {data?.project_name ? ` — ${data.project_name}` : ''}
                    </h2>
                    {(data?.team_name || data?.member_name) && (
                        <p className="text-xs text-slate-400 mt-0.5">
                            {data.team_name ? `Team: ${data.team_name}` : ''}
                            {data.member_name ? ` • Member: ${data.member_name}` : ''}
                        </p>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1 border-t border-white/[0.06]">
                    <div className="inline-flex items-center bg-[#0B0F1A] p-1 rounded-xl border border-white/[0.08]">
                        {(['project', 'team', 'member'] as const).map((item) => (
                            <button
                                key={item}
                                type="button"
                                onClick={() => handleScopeChange(item)}
                                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold capitalize transition cursor-pointer ${
                                    scope === item
                                        ? 'bg-[#38BDF8] text-slate-950 shadow-sm'
                                        : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
                                }`}
                            >
                                {item}
                            </button>
                        ))}
                    </div>

                    {(scope === 'team' || scope === 'member') && (
                        <AiHealthDarkSelect
                            value={teamId}
                            options={teamOptions}
                            placeholder={teamOptions.length ? 'Select Team' : 'No Teams'}
                            onChange={handleTeamChange}
                        />
                    )}

                    {scope === 'member' && (
                        <AiHealthDarkSelect
                            value={memberId}
                            options={memberOptions}
                            placeholder={memberOptions.length ? 'Select Member' : 'No Members'}
                            onChange={handleMemberChange}
                        />
                    )}

                    <button
                        type="button"
                        onClick={() => triggerRefresh(true)}
                        disabled={loading || isRefreshing}
                        className="p-2.5 rounded-xl bg-[#0B0F1A] hover:bg-[#151F33] disabled:opacity-60 border border-white/[0.12] text-slate-300 transition cursor-pointer"
                        title="Force Refresh"
                    >
                        <RefreshCw
                            size={15}
                            className={loading || isRefreshing ? 'animate-spin text-[#38BDF8]' : ''}
                        />
                    </button>
                </div>
            </div>

            {(loading || isRefreshing) && (
                <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#111827] border border-[#38BDF8]/30 text-xs font-bold text-[#38BDF8]">
                    <Loader2 className="animate-spin" size={16} />
                    {isRefreshing ? 'Refreshing AI Health dashboard...' : 'Loading AI Health dashboard...'}
                </div>
            )}

            {!loading && error && (
                <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-2xl p-4 text-sm">
                    {error}
                </div>
            )}

            {!error && data && (
                <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                        {(data.kpis || []).map((kpi) => (
                            <div
                                key={kpi.id}
                                className="bg-[#111827] border border-white/[0.08] rounded-2xl p-4 shadow-md"
                            >
                                <p className="text-xs font-medium text-slate-400">{kpi.label}</p>
                                <p className="text-2xl font-black text-slate-100 mt-1 tabular-nums">
                                    {kpi.value}
                                    {kpi.unit ? (
                                        <span className="text-xs font-bold text-[#38BDF8] ml-1.5">
                                            {kpi.unit}
                                        </span>
                                    ) : null}
                                </p>
                            </div>
                        ))}
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                        <div className="xl:col-span-7">
                            <AiHealthCharts
                                charts={data.charts || []}
                                delayedTasks={data.delayed_tasks || []}
                            />
                        </div>
                        <div className="xl:col-span-5">
                            <AiHealthAssistantPanel
                                aiStatus={data.ai_status}
                                executiveSummary={data.executive_summary}
                                recommendations={data.recommendations || []}
                                warnings={data.warnings || []}
                                dataLimitations={data.data_limitations || []}
                            />
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}