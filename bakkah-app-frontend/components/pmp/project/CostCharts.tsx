'use client';

import React, { useMemo } from 'react';
import { PieChart as PieChartIcon } from 'lucide-react';
import { DropdownOption } from './CostDarkSelect';

interface ExpenseItem {
    id: string;
    title: string;
    amount: number;
    category: string;
    status: string;
    expense_date: string;
    notes?: string | null;
}

interface CostChartsProps {
    expenses: ExpenseItem[];
    categories: DropdownOption[];
    totalSpent: number;
    budget: number;
    spentPct: number;
    isOverBudget: boolean;
    formatMoney: (amount: number) => string;
}

interface PieSlice {
    label: string;
    value: number;
    pct: number;
    color: string;
}

const CATEGORY_HEX: Record<string, string> = {
    general: '#38BDF8',
    labor: '#34D399',
    tools: '#A78BFA',
    materials: '#FBBF24',
    subcontract: '#FB7185',
};

function polarToCartesian(cx: number, cy: number, r: number, angleInDegrees: number) {
    const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
    return {
        x: cx + r * Math.cos(angleInRadians),
        y: cy + r * Math.sin(angleInRadians),
    };
}

function createPieSlicePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
    if (endAngle - startAngle >= 359.99) {
        return [
            `M ${cx} ${cy - r}`,
            `A ${r} ${r} 0 1 0 ${cx - 0.01} ${cy - r}`,
            'Z',
        ].join(' ');
    }

    const start = polarToCartesian(cx, cy, r, endAngle);
    const end = polarToCartesian(cx, cy, r, startAngle);
    const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';

    return [
        `M ${cx} ${cy}`,
        `L ${start.x} ${start.y}`,
        `A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`,
        'Z',
    ].join(' ');
}

function SvgPieChart({ slices, centerLabel }: { slices: PieSlice[]; centerLabel?: string }) {
    const nonZero = slices.filter((s) => s.value > 0);
    const total = nonZero.reduce((sum, s) => sum + s.value, 0);

    if (total <= 0 || nonZero.length === 0) {
        return (
            <div className="w-40 h-40 rounded-full bg-[#0B0F1A] border border-dashed border-white/[0.12] flex flex-col items-center justify-center text-center px-3 shrink-0">
                <span className="text-[11px] font-bold text-slate-500">No Data</span>
                <span className="text-[10px] text-slate-600 mt-0.5">0.00</span>
            </div>
        );
    }

    let currentAngle = 0;

    return (
        <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 160 160" className="w-full h-full drop-shadow-md">
                {nonZero.map((slice, idx) => {
                    const sweep = (slice.value / total) * 360;
                    const startAngle = currentAngle;
                    const endAngle = currentAngle + sweep;
                    currentAngle = endAngle;

                    const pathData = createPieSlicePath(80, 80, 72, startAngle, endAngle);

                    return (
                        <path
                            key={`${slice.label}-${idx}`}
                            d={pathData}
                            fill={slice.color}
                            stroke="#111827"
                            strokeWidth="2"
                            className="transition-opacity hover:opacity-90"
                        >
                            <title>{`${slice.label}: ${slice.value} (${slice.pct}%)`}</title>
                        </path>
                    );
                })}
            </svg>
            {centerLabel && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span className="px-2 py-0.5 rounded-md bg-[#0B0F1A]/85 text-[10px] font-black text-slate-200 border border-white/[0.1]">
                        {centerLabel}
                    </span>
                </div>
            )}
        </div>
    );
}

export function CostCharts({
    expenses,
    categories,
    totalSpent,
    budget,
    spentPct,
    isOverBudget,
    formatMoney,
}: CostChartsProps) {
    const categorySlices: PieSlice[] = useMemo(() => {
        const map = new Map<string, number>();
        for (const cat of categories) {
            map.set(cat.value, 0);
        }
        for (const exp of expenses || []) {
            const key = String(exp.category || 'general').toLowerCase();
            map.set(key, (map.get(key) ?? 0) + (Number(exp.amount) || 0));
        }

        const sum = Array.from(map.values()).reduce((a, b) => a + b, 0);

        return categories.map((cat) => {
            const val = map.get(cat.value) ?? 0;
            return {
                label: cat.label,
                value: val,
                pct: sum > 0 ? Math.round((val / sum) * 100) : 0,
                color: CATEGORY_HEX[cat.value] || '#38BDF8',
            };
        });
    }, [expenses, categories]);

    const statusSlices: PieSlice[] = useMemo(() => {
        let paid = 0;
        let pending = 0;
        for (const exp of expenses || []) {
            const amt = Number(exp.amount) || 0;
            if (String(exp.status || '').toLowerCase() === 'paid') {
                paid += amt;
            } else {
                pending += amt;
            }
        }
        const sum = paid + pending;
        return [
            {
                label: 'Paid',
                value: paid,
                pct: sum > 0 ? Math.round((paid / sum) * 100) : 0,
                color: '#34D399',
            },
            {
                label: 'Pending',
                value: pending,
                pct: sum > 0 ? Math.max(0, 100 - Math.round((paid / sum) * 100)) : 0,
                color: '#FBBF24',
            },
        ];
    }, [expenses]);

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Pie Chart 1: Spending by Category */}
            <div className="lg:col-span-7 bg-[#111827] p-6 rounded-3xl border border-white/[0.07] space-y-5">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-[#38BDF8]/10 text-[#38BDF8] flex items-center justify-center border border-[#38BDF8]/20">
                            <PieChartIcon size={18} />
                        </div>
                        <div>
                            <h3 className="text-base font-extrabold text-slate-100">Spending by Category</h3>
                            <p className="text-xs text-slate-400">Pie chart breakdown of project expenses</p>
                        </div>
                    </div>
                    <span className="text-xs font-bold text-slate-300 tabular-nums">
                        {formatMoney(totalSpent)}
                    </span>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-6">
                    <SvgPieChart slices={categorySlices} />

                    <div className="flex-1 w-full space-y-2.5">
                        {categorySlices.map((s) => (
                            <div
                                key={s.label}
                                className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-[#0B0F1A]/80 border border-white/[0.05]"
                            >
                                <span className="inline-flex items-center gap-2 font-bold text-slate-200">
                                    <span
                                        className="w-2.5 h-2.5 rounded-full shrink-0"
                                        style={{ backgroundColor: s.color }}
                                    />
                                    {s.label}
                                </span>
                                <span className="text-slate-400 tabular-nums font-semibold">
                                    {formatMoney(s.value)}{' '}
                                    <span className="text-slate-300 font-bold">({s.pct}%)</span>
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Pie Chart 2: Paid vs Pending */}
            <div className="lg:col-span-5 bg-[#111827] p-6 rounded-3xl border border-white/[0.07] flex flex-col justify-between space-y-5">
                <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20">
                        <PieChartIcon size={18} />
                    </div>
                    <div>
                        <h3 className="text-base font-extrabold text-slate-100">Paid vs. Pending</h3>
                        <p className="text-xs text-slate-400">Settlement ratio pie chart</p>
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-5">
                    <SvgPieChart slices={statusSlices} />

                    <div className="flex-1 w-full space-y-2.5">
                        {statusSlices.map((s) => (
                            <div
                                key={s.label}
                                className="p-3 rounded-xl bg-[#0B0F1A]/80 border border-white/[0.05]"
                            >
                                <div className="flex items-center justify-between text-xs mb-1">
                                    <span className="inline-flex items-center gap-2 font-bold text-slate-200">
                                        <span
                                            className="w-2.5 h-2.5 rounded-full shrink-0"
                                            style={{ backgroundColor: s.color }}
                                        />
                                        {s.label}
                                    </span>
                                    <span className="font-extrabold text-slate-300 tabular-nums">
                                        {s.pct}%
                                    </span>
                                </div>
                                <p className="text-sm font-black text-slate-100 tabular-nums">
                                    {formatMoney(s.value)}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs">
                    <span className="text-slate-400 font-semibold">Budget Used</span>
                    <span
                        className={`font-extrabold tabular-nums ${
                            isOverBudget ? 'text-rose-400' : 'text-[#38BDF8]'
                        }`}
                    >
                        {spentPct}% of {formatMoney(budget)}
                    </span>
                </div>
            </div>
        </div>
    );
}