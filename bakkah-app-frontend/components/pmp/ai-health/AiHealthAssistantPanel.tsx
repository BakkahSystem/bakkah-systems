'use client';

import React from 'react';
import { CheckCircle2, Info, ShieldAlert, Sparkles } from 'lucide-react';
import {
    AiExecutiveSummaryObj,
    AiRecommendationItem,
} from '@/types/ai-health.types';

function HealthBadge({ health }: { health?: string }) {
    const normalized = (health || 'insufficient_data').toLowerCase();
    const styles: Record<string, string> = {
        on_track: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
        attention_required: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
        at_risk: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
        insufficient_data: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    };

    return (
        <span
            className={`text-[11px] font-extrabold uppercase px-2.5 py-1 rounded-full border ${
                styles[normalized] || styles.insufficient_data
            }`}
        >
            {normalized.replace('_', ' ')}
        </span>
    );
}

export default function AiHealthAssistantPanel({
    aiStatus,
    executiveSummary,
    recommendations = [],
    warnings = [],
    dataLimitations = [],
}: {
    aiStatus?: string;
    executiveSummary?: string | AiExecutiveSummaryObj | null;
    recommendations?: AiRecommendationItem[];
    warnings?: string[];
    dataLimitations?: string[];
}) {
    const summaryObj =
        typeof executiveSummary === 'object' && executiveSummary !== null
            ? executiveSummary
            : null;
    const summaryText =
        typeof executiveSummary === 'string'
            ? executiveSummary
            : summaryObj?.summary || '';
    const highlights = summaryObj?.highlights || [];

    return (
        <div className="space-y-5">
            <div className="bg-gradient-to-br from-[#131E33] to-[#111827] border border-[#38BDF8]/25 rounded-2xl p-5 shadow-xl space-y-4">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-[#38BDF8] uppercase tracking-wider">
                        <Sparkles size={15} />
                        AI Project Assistant
                    </div>
                    <div className="flex items-center gap-2">
                        {summaryObj?.projectHealth && <HealthBadge health={summaryObj.projectHealth} />}
                        {aiStatus && (
                            <span className="text-[10px] font-bold text-slate-400 bg-white/[0.05] px-2 py-0.5 rounded-full">
                                {aiStatus}
                            </span>
                        )}
                    </div>
                </div>

                {summaryText ? (
                    <p className="text-sm text-slate-200 leading-relaxed">{summaryText}</p>
                ) : (
                    <p className="text-xs text-slate-400 leading-relaxed">
                        AI executive narrative is not available yet for this view; numerical metrics and charts remain active.
                    </p>
                )}

                {highlights.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-white/[0.07]">
                        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                            Key Highlights
                        </p>
                        {highlights.map((item, idx) => (
                            <div key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                                <span className="text-[#38BDF8] font-bold">•</span>
                                <span>{item}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {recommendations.length > 0 && (
                <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-5 shadow-lg space-y-3">
                    <h4 className="text-sm font-extrabold text-slate-100 flex items-center gap-2">
                        <CheckCircle2 size={16} className="text-emerald-400" />
                        Recommended Actions
                    </h4>

                    <div className="space-y-2.5">
                        {recommendations.map((rec, idx) => (
                            <div
                                key={`${rec.title}-${idx}`}
                                className="bg-white/[0.03] border border-white/[0.07] rounded-xl p-3.5 space-y-1"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <p className="text-xs font-extrabold text-slate-100">{rec.title}</p>
                                    {rec.priority && (
                                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#38BDF8]/15 text-[#38BDF8]">
                                            {rec.priority}
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-slate-400 leading-relaxed">{rec.description}</p>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {(warnings.length > 0 || dataLimitations.length > 0) && (
                <div className="bg-[#111827] border border-amber-500/25 rounded-2xl p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                        <ShieldAlert size={15} />
                        Notes & Data Limitations
                    </div>
                    <div className="space-y-1">
                        {warnings.map((w, i) => (
                            <p key={`w-${i}`} className="text-xs text-amber-200/90 flex items-start gap-1.5">
                                <Info size={13} className="mt-0.5 shrink-0 text-amber-400" />
                                <span>{w}</span>
                            </p>
                        ))}
                        {dataLimitations.map((lim, i) => (
                            <p key={`l-${i}`} className="text-xs text-slate-400">
                                • {lim}
                            </p>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}