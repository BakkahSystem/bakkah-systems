'use client';

import React from 'react';
import { Clock, PieChart } from 'lucide-react';
import { AiChartItem, AiDelayedTaskItem } from '@/types/ai-health.types';

interface ChartPoint {
    label: string;
    value: number;
}

interface AiHealthChartsProps {
    charts?: AiChartItem[];
    delayedTasks?: AiDelayedTaskItem[];
}

const SLICE_COLORS = [
    '#38BDF8', // sky
    '#F43F5E', // rose
    '#34D399', // emerald
    '#FBBF24', // amber
    '#A78BFA', // violet
    '#22D3EE', // cyan
    '#FB923C', // orange
];

function DonutChartSvg({
    points,
    unit,
}: {
    points: ChartPoint[];
    unit?: string;
}) {
    const total = points.reduce((acc, p) => acc + Math.max(0, Number(p.value) || 0), 0);
    const size = 112;
    const strokeWidth = 14;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;

    let cumulativeLength = 0;

    return (
        <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="relative shrink-0" style={{ width: size, height: size }}>
                <svg
                    width={size}
                    height={size}
                    viewBox={`0 0 ${size} ${size}`}
                    className="-rotate-90"
                >
                    <circle
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        fill="transparent"
                        stroke="rgba(255,255,255,0.06)"
                        strokeWidth={strokeWidth}
                    />

                    {total > 0 &&
                        points.map((pt, idx) => {
                            const val = Math.max(0, Number(pt.value) || 0);
                            if (val <= 0) return null;

                            const segLen = (val / total) * circumference;
                            const dashArray = `${segLen} ${circumference}`;
                            const dashOffset = -cumulativeLength;
                            cumulativeLength += segLen;

                            return (
                                <circle
                                    key={`${pt.label}-${idx}`}
                                    cx={size / 2}
                                    cy={size / 2}
                                    r={radius}
                                    fill="transparent"
                                    stroke={SLICE_COLORS[idx % SLICE_COLORS.length]}
                                    strokeWidth={strokeWidth}
                                    strokeDasharray={dashArray}
                                    strokeDashoffset={dashOffset}
                                    strokeLinecap="butt"
                                    className="transition-all duration-300"
                                />
                            );
                        })}
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        Total
                    </span>
                    <span className="text-xs font-black text-slate-100 tabular-nums leading-tight">
                        {total}
                    </span>
                    {unit && (
                        <span className="text-[9px] font-semibold text-slate-400 leading-tight">
                            {unit}
                        </span>
                    )}
                </div>
            </div>

            <div className="flex-1 min-w-0 w-full space-y-2">
                {points.map((pt, idx) => {
                    const val = Math.max(0, Number(pt.value) || 0);
                    const pct = total > 0 ? Math.round((val / total) * 100) : 0;
                    const color = SLICE_COLORS[idx % SLICE_COLORS.length];

                    return (
                        <div
                            key={`${pt.label}-${idx}`}
                            className="flex items-center justify-between gap-2 text-xs"
                        >
                            <div className="flex items-center gap-2 min-w-0">
                                <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: color }}
                                />
                                <span className="text-slate-300 font-medium truncate">
                                    {pt.label}
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                                <span className="text-slate-100 font-extrabold">
                                    {val}
                                </span>
                                <span className="text-[11px] font-bold text-slate-400">
                                    ({pct}%)
                                </span>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default function AiHealthCharts({
    charts = [],
    delayedTasks = [],
}: AiHealthChartsProps) {
    return (
        <div className="space-y-6">
            {Array.isArray(charts) && charts.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {charts.map((chart) => {
                        const rawPoints = Array.isArray(chart.data)
                            ? chart.data
                            : Array.isArray((chart as any).items)
                                ? (chart as any).items
                                : [];

                        const normalizedPoints: ChartPoint[] = rawPoints.map(
                            (item: any, idx: number) => ({
                                label: String(item?.label ?? `Item ${idx + 1}`),
                                value: Number(item?.value) || 0,
                            })
                        );

                        return (
                            <div
                                key={chart.id}
                                className="bg-[#111827] border border-white/[0.08] rounded-2xl p-4 sm:p-5 shadow-xl space-y-3.5"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="text-sm font-extrabold text-slate-100 truncate">
                                        {chart.title}
                                    </h3>
                                    {chart.unit && (
                                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white/[0.06] text-slate-300 shrink-0">
                                            {chart.unit}
                                        </span>
                                    )}
                                </div>

                                {normalizedPoints.length === 0 ? (
                                    <div className="flex items-center gap-2 text-xs text-slate-400 py-6 justify-center">
                                        <PieChart size={15} />
                                        No data points available.
                                    </div>
                                ) : (
                                    <DonutChartSvg
                                        points={normalizedPoints}
                                        unit={chart.unit}
                                    />
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-3">
                <div className="flex items-center justify-between">
                    <div className="inline-flex items-center gap-2 text-sm font-extrabold text-slate-100">
                        <Clock size={16} className="text-rose-400" />
                        Delayed Tasks Tracker
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-rose-500/15 text-rose-300 border border-rose-500/30 tabular-nums">
                        {delayedTasks.length} Delayed
                    </span>
                </div>

                {delayedTasks.length === 0 ? (
                    <p className="text-xs text-slate-400 py-2">
                        No delayed tasks in the selected view.
                    </p>
                ) : (
                    <div className="divide-y divide-white/[0.06]">
                        {delayedTasks.map((task, idx) => (
                            <div
                                key={task.id || idx}
                                className="py-2.5 flex items-center justify-between gap-3 text-xs"
                            >
                                <div className="min-w-0">
                                    <div className="font-bold text-slate-200 truncate">
                                        {task.title || 'Untitled Task'}
                                    </div>
                                    <div className="text-[11px] text-slate-400">
                                        Status: {task.status || 'To Do'} • Priority: {task.priority || 'Normal'}
                                    </div>
                                </div>
                                {task.due_date && (
                                    <span className="text-[11px] font-semibold text-rose-300 shrink-0 tabular-nums">
                                        Due: {task.due_date}
                                    </span>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}