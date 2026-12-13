'use client';

import React from 'react';
import {
    AlertTriangle,
    CheckCircle2,
    Info,
    ShieldAlert,
    Sparkles,
} from 'lucide-react';
import { AiExecutiveSummaryObj } from '@/types/ai-health.types';

interface AiHealthAssistantPanelProps {
    aiStatus?: string;
    executiveSummary?: AiExecutiveSummaryObj | string | null;
    recommendations?: any[];
    warnings?: string[];
    dataLimitations?: string[];
}

function getStatusBadgeStyle(status?: string) {
    const normalized = String(status || '').trim().toLowerCase();
    if (normalized === 'available') {
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    }
    if (normalized === 'fallback' || normalized === 'timeout') {
        return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    }
    return 'bg-slate-500/15 text-slate-300 border-white/[0.12]';
}

function getHealthBadge(health?: string | null) {
    const normalized = String(health || '').trim().toLowerCase();
    if (normalized === 'on_track' || normalized === 'healthy') {
        return {
            label: 'ON TRACK',
            classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
        };
    }
    if (normalized === 'at_risk' || normalized === 'off_track') {
        return {
            label: normalized.replace('_', ' ').toUpperCase(),
            classes: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
        };
    }
    return null;
}

export default function AiHealthAssistantPanel({
    aiStatus,
    executiveSummary,
    recommendations = [],
    warnings = [],
    dataLimitations = [],
}: AiHealthAssistantPanelProps) {
    const summaryObj =
        typeof executiveSummary === 'object' && executiveSummary !== null
            ? executiveSummary
            : null;

    const summaryText =
        typeof executiveSummary === 'string'
            ? executiveSummary
            : summaryObj?.summary || '';

    const highlights = Array.isArray(summaryObj?.highlights)
        ? summaryObj.highlights
        : [];

    const healthBadge = getHealthBadge(summaryObj?.projectHealth);

    return (
        <div className="space-y-5">
            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#38BDF8] uppercase tracking-wider">
                        <Sparkles size={15} />
                        AI Project Assistant
                    </div>

                    <div className="flex items-center gap-2">
                        {healthBadge && (
                            <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${healthBadge.classes}`}
                            >
                                {healthBadge.label}
                            </span>
                        )}
                        {aiStatus && (
                            <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getStatusBadgeStyle(
                                    aiStatus
                                )}`}
                            >
                                {aiStatus}
                            </span>
                        )}
                    </div>
                </div>

                {summaryText ? (
                    <p className="text-sm leading-relaxed text-slate-200">
                        {summaryText}
                    </p>
                ) : (
                    <p className="text-sm text-slate-400">
                        AI executive narrative is not available yet for this view; numerical metrics and charts remain active.
                    </p>
                )}

                {highlights.length > 0 && (
                    <div className="pt-3 border-t border-white/[0.07] space-y-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Key Highlights
                        </div>
                        <ul className="space-y-1.5">
                            {highlights.map((item, idx) => (
                                <li
                                    key={idx}
                                    className="flex items-start gap-2 text-xs text-slate-300"
                                >
                                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#38BDF8] shrink-0" />
                                    <span>{String(item)}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>

            {Array.isArray(recommendations) && recommendations.length > 0 && (
                <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-3">
                    <div className="inline-flex items-center gap-2 text-xs font-extrabold text-emerald-400 uppercase tracking-wider">
                        <CheckCircle2 size={15} />
                        Recommended Actions
                    </div>

                    <div className="space-y-2.5">
                        {recommendations.map((rec, idx) => {
                            const isObj = typeof rec === 'object' && rec !== null;
                            const title = isObj
                                ? rec.title || rec.action || `Recommendation ${idx + 1}`
                                : String(rec);
                            const description = isObj
                                ? rec.description || rec.details || rec.reason || ''
                                : '';
                            const priority = isObj ? rec.priority : null;

                            return (
                                <div
                                    key={idx}
                                    className="p-3.5 rounded-xl bg-[#0B0F1A] border border-white/[0.07] space-y-1"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-bold text-slate-100">
                                            {title}
                                        </span>
                                        {priority && (
                                            <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-[#38BDF8]/15 text-[#38BDF8]">
                                                {String(priority)}
                                            </span>
                                        )}
                                    </div>
                                    {description && (
                                        <p className="text-xs text-slate-400 leading-relaxed">
                                            {String(description)}
                                        </p>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {(warnings.length > 0 || dataLimitations.length > 0) && (
                <div className="bg-[#111827] border border-amber-500/20 rounded-2xl p-5 shadow-xl space-y-3">
                    <div className="inline-flex items-center gap-2 text-xs font-extrabold text-amber-300 uppercase tracking-wider">
                        <ShieldAlert size={15} />
                        Notes & Data Limitations
                    </div>

                    <div className="space-y-2">
                        {warnings.map((warn, idx) => (
                            <div
                                key={`w-${idx}`}
                                className="flex items-start gap-2 text-xs text-amber-200/90"
                            >
                                <AlertTriangle
                                    size={14}
                                    className="text-amber-400 shrink-0 mt-0.5"
                                />
                                <span>{String(warn)}</span>
                            </div>
                        ))}

                        {dataLimitations.map((lim, idx) => (
                            <div
                                key={`l-${idx}`}
                                className="flex items-start gap-2 text-xs text-slate-300"
                            >
                                <Info
                                    size={14}
                                    className="text-[#38BDF8] shrink-0 mt-0.5"
                                />
                                <span>{String(lim)}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}