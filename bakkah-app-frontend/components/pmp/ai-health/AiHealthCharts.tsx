'use client';

import React from 'react';
import { AlarmClock, Clock } from 'lucide-react';
import { AiChartItem, AiDelayedTaskItem } from '@/types/ai-health.types';

const PALETTE = ['#38BDF8', '#F43F5E', '#10B981', '#F59E0B', '#A78BFA', '#2DD4BF'];

function ChartCard({ chart }: { chart: AiChartItem }) {
    const values = (chart.data || []).map((d) => Number(d.value) || 0);
    const maxVal = Math.max(...values, 1);
    const totalVal = values.reduce((sum, n) => sum + n, 0);

    if (chart.type === 'pie' || chart.type === 'donut') {
        const radius = 36;
        const circumference = 2 * Math.PI * radius;
        let accumulatedOffset = 0;

        return (
            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between shadow-lg">
                <div className="flex items-center justify-between mb-4">
                    <h4 className="text-sm font-extrabold text-slate-100">{chart.title}</h4>
                    {chart.unit && (
                        <span className="text-[11px] font-bold text-[#38BDF8] bg-[#1E5A7A]/25 px-2.5 py-0.5 rounded-full">
                            {chart.unit}
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-5">
                    <svg width="92" height="92" viewBox="0 0 92 92" className="shrink-0 -rotate-90">
                        <circle
                            cx="46"
                            cy="46"
                            r={radius}
                            fill="transparent"
                            stroke="rgba(255,255,255,0.06)"
                            strokeWidth="11"
                        />
                        {chart.data.map((datum, idx) => {
                            const num = Number(datum.value) || 0;
                            const ratio = totalVal > 0 ? num / totalVal : 0;
                            const strokeLen = ratio * circumference;
                            const currentOffset = accumulatedOffset;
                            accumulatedOffset += strokeLen;

                            return (
                                <circle
                                    key={`${chart.id}-${datum.label}-${idx}`}
                                    cx="46"
                                    cy="46"
                                    r={radius}
                                    fill="transparent"
                                    stroke={PALETTE[idx % PALETTE.length]}
                                    strokeWidth="11"
                                    strokeDasharray={`${strokeLen} ${circumference}`}
                                    strokeDashoffset={-currentOffset}
                                />
                            );
                        })}
                    </svg>

                    <div className="flex-1 space-y-2 min-w-0">
                        {chart.data.map((datum, idx) => (
                            <div key={`${chart.id}-leg-${datum.label}-${idx}`} className="flex items-center justify-between gap-2 text-xs">
                                <span className="flex items-center gap-2 text-slate-300 truncate">
                                    <span
                                        className="w-2.5 h-2.5 rounded-full shrink-0"
                                        style={{ backgroundColor: PALETTE[idx % PALETTE.length] }}
                                    />
                                    <span className="truncate">{datum.label}</span>
                                </span>
                                <span className="font-bold text-slate-100 tabular-nums shrink-0">
                                    {datum.value}
                                    {chart.unit ? ` ${chart.unit}` : ''}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between shadow-lg">
            <div className="flex items-center justify-between mb-4">
                <h4 className="text-sm font-extrabold text-slate-100">{chart.title}</h4>
                {chart.unit && (
                    <span className="text-[11px] font-bold text-[#38BDF8] bg-[#1E5A7A]/25 px-2.5 py-0.5 rounded-full">
                        {chart.unit}
                    </span>
                )}
            </div>

            <div className="space-y-3">
                {chart.data.map((datum, idx) => {
                    const num = Number(datum.value) || 0;
                    const widthPct = Math.min(100, Math.max(0, Math.round((num / maxVal) * 100)));

                    return (
                        <div key={`${chart.id}-bar-${datum.label}-${idx}`} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                                <span className="text-slate-300 truncate">{datum.label}</span>
                                <span className="font-bold text-slate-100 tabular-nums">
                                    {num}
                                    {chart.unit ? ` ${chart.unit}` : ''}
                                </span>
                            </div>
                            <div className="h-2.5 w-full bg-white/[0.06] rounded-full overflow-hidden">
                                <div
                                    className="h-full rounded-full transition-all duration-300"
                                    style={{
                                        width: `${widthPct}%`,
                                        backgroundColor: PALETTE[idx % PALETTE.length],
                                    }}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default function AiHealthCharts({
    charts,
    delayedTasks = [],
}: {
    charts: AiChartItem[];
    delayedTasks?: AiDelayedTaskItem[];
}) {
    return (
        <div className="space-y-6">
            {charts.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {charts.map((chart) => (
                        <ChartCard key={chart.id} chart={chart} />
                    ))}
                </div>
            )}

            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-5 shadow-lg">
                <div className="flex items-center justify-between mb-4">
                    <h4 className="text-sm font-extrabold text-slate-100 flex items-center gap-2">
                        <Clock size={16} className="text-rose-400" />
                        Delayed Tasks Tracker
                    </h4>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/25 tabular-nums">
                        {delayedTasks.length} Delayed
                    </span>
                </div>

                {delayedTasks.length > 0 ? (
                    <div className="divide-y divide-white/[0.06]">
                        {delayedTasks.map((task, index) => (
                            <div
                                key={task.id || `${task.title}-${index}`}
                                className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                            >
                                <div className="min-w-0">
                                    <p className="font-bold text-slate-100 truncate">{task.title || 'Untitled Task'}</p>
                                    <p className="text-slate-400 mt-0.5">
                                        Due: <span className="text-rose-300 font-semibold">{task.due_date || 'N/A'}</span>
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    {task.priority && (
                                        <span className="px-2.5 py-0.5 rounded-full bg-white/[0.05] text-slate-300 font-semibold">
                                            {task.priority}
                                        </span>
                                    )}
                                    {task.status && (
                                        <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 font-semibold">
                                            {task.status}
                                        </span>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="text-xs text-slate-400">No delayed tasks detected for the current scope.</p>
                )}
            </div>
        </div>
    );
}