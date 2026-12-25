'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    X,
    Send,
    Calendar,
    Clock,
    Globe,
    Link2,
    Users,
    Trash2,
    AlertTriangle,
    CheckCircle2,
    Loader2,
    RotateCcw,
    Sparkles,
    MailPlus,
    MessageSquareWarning,
    ExternalLink,
    FolderKanban,
    CheckSquare,
} from 'lucide-react';
import { MeetingTargetInput } from '@/types/meetings.types';
import { useMeetingInvite } from '@/hooks/pmp/useMeetingInvite';

interface MeetingInviteModalProps {
    isOpen: boolean;
    onClose: () => void;
    context?: MeetingTargetInput | null;
}

function formatMeetingStart(iso?: string | null, tz?: string | null): string {
    if (!iso) return 'Pending';
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    try {
        return new Intl.DateTimeFormat(undefined, {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            ...(tz ? { timeZone: tz } : {}),
        }).format(dt);
    } catch {
        return dt.toLocaleString();
    }
}

function getInitials(name?: string | null, email?: string): string {
    const src = (name || email || '?').trim();
    const parts = src.split(/[\s@._-]+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return src.slice(0, 2).toUpperCase();
}

const QUICK_PROMPTS = [
    {
        label: 'Tomorrow 4 PM · 30m',
        text: 'Schedule a 30 minute sync tomorrow at 4 PM ',
    },
    {
        label: 'اجتماع بكرة الساعة 6 م',
        text: 'ابعت دعوة اجتماع لمدة 45 دقيقة بكرة الساعة 6 مساءً ',
    },
];

export default function MeetingInviteModal({ isOpen, onClose, context }: MeetingInviteModalProps) {
    const m = useMeetingInvite(context);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!isOpen || !mounted) return null;

    const draft = m.draftResponse?.draft || m.previousDraft;
    const status = m.draftResponse?.status;

    const currentStep: 1 | 2 | 3 = m.sendResult
        ? 3
        : draft && status === 'ready'
            ? 2
            : 1;

    const handleCancelAndClose = () => {
        m.cancelInvite();
        onClose();
    };

    const canSend =
        status === 'ready' &&
        !m.isSending &&
        m.recipients.length > 0 &&
        !m.isOverLimit;

    return createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6">
            <div
                className="fixed inset-0 bg-[#050811]/80 backdrop-blur-md transition-opacity"
                onClick={handleCancelAndClose}
            />

            <div className="relative w-full max-w-2xl bg-[#0D1321] border border-white/[0.1] rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.65)] overflow-hidden z-10 flex flex-col max-h-[calc(100vh-2.5rem)] animate-fade-in-up">
                {/* Ambient glow */}
                <div className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full bg-[#38BDF8]/15 blur-[80px]" />
                <div className="pointer-events-none absolute -bottom-20 -left-20 w-56 h-56 rounded-full bg-[#1E5A7A]/20 blur-[80px]" />

                {/* Header */}
                <div className="relative flex items-center justify-between gap-4 px-6 py-4 bg-[#111A2C]/90 border-b border-white/[0.08]">
                    <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#1E5A7A] to-[#38BDF8]/80 flex items-center justify-center text-white shadow-lg shadow-[#38BDF8]/20 shrink-0">
                            <MailPlus size={19} strokeWidth={2.2} />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <h2 className="text-base font-black text-slate-100 tracking-tight truncate">
                                    AI Meeting Invitation
                                </h2>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/25">
                                    <Sparkles size={10} />
                                    AI
                                </span>
                            </div>
                            {context?.reference && (
                                <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 font-semibold mt-0.5 truncate max-w-md">
                                    {context.type === 'project' ? (
                                        <FolderKanban size={12} className="text-[#38BDF8] shrink-0" />
                                    ) : (
                                        <CheckSquare size={12} className="text-[#38BDF8] shrink-0" />
                                    )}
                                    <span className="capitalize">{context.type}:</span>
                                    <span className="text-slate-200 truncate">{context.reference}</span>
                                </div>
                            )}
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleCancelAndClose}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all cursor-pointer shrink-0"
                        aria-label="Close modal"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Stepper */}
                <div className="relative flex items-center justify-center gap-2 px-6 py-2.5 bg-[#0A0F1B]/80 border-b border-white/[0.06]">
                    {[
                        { id: 1, label: 'Describe' },
                        { id: 2, label: 'Review & Recipients' },
                        { id: 3, label: 'Sent' },
                    ].map((step, idx) => {
                        const isActive = currentStep === step.id;
                        const isDone = currentStep > step.id;
                        return (
                            <React.Fragment key={step.id}>
                                <div
                                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold transition-all ${
                                        isDone
                                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                            : isActive
                                                ? 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/35'
                                                : 'text-slate-500 border border-white/[0.05]'
                                    }`}
                                >
                                    <span
                                        className={`w-4 h-4 rounded-full text-[10px] font-black flex items-center justify-center ${
                                            isDone
                                                ? 'bg-emerald-400 text-slate-950'
                                                : isActive
                                                    ? 'bg-[#38BDF8] text-slate-950'
                                                    : 'bg-white/[0.08] text-slate-400'
                                        }`}
                                    >
                                        {isDone ? '✓' : step.id}
                                    </span>
                                    <span>{step.label}</span>
                                </div>
                                {idx < 2 && (
                                    <div
                                        className={`h-px w-6 ${
                                            currentStep > step.id ? 'bg-emerald-400/50' : 'bg-white/[0.08]'
                                        }`}
                                    />
                                )}
                            </React.Fragment>
                        );
                    })}
                </div>

                {/* Scrollable Body */}
                <div className="relative p-6 overflow-y-auto space-y-5 flex-1">
                    {/* Error Alert */}
                    {m.error && (
                        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs font-medium flex items-start gap-2.5">
                            <AlertTriangle size={16} className="text-rose-400 shrink-0 mt-0.5" />
                            <span className="leading-relaxed break-words">{m.error}</span>
                        </div>
                    )}

                    {/* Delivery Result */}
                    {m.sendResult && (
                        <div className="p-5 rounded-2xl bg-emerald-500/[0.08] border border-emerald-500/30 space-y-4">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-center gap-2.5 text-emerald-300 font-black text-sm">
                                    <CheckCircle2 size={20} />
                                    <span>Invitations Processed</span>
                                </div>
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-500/20 text-emerald-200 border border-emerald-500/30">
                                    {m.sendResult.status}
                                </span>
                            </div>

                            <div className="grid grid-cols-3 gap-2.5">
                                <div className="rounded-xl bg-[#0A0F1B]/80 border border-emerald-500/20 p-3 text-center">
                                    <div className="text-lg font-black text-emerald-300 tabular-nums">
                                        {m.sendResult.sent_count}
                                    </div>
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                        Sent
                                    </div>
                                </div>
                                <div className="rounded-xl bg-[#0A0F1B]/80 border border-rose-500/20 p-3 text-center">
                                    <div className="text-lg font-black text-rose-300 tabular-nums">
                                        {m.sendResult.failed_count}
                                    </div>
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                        Failed
                                    </div>
                                </div>
                                <div className="rounded-xl bg-[#0A0F1B]/80 border border-amber-500/20 p-3 text-center">
                                    <div className="text-lg font-black text-amber-300 tabular-nums">
                                        {m.sendResult.skipped_count}
                                    </div>
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                        Skipped
                                    </div>
                                </div>
                            </div>

                            {m.sendResult.results?.length > 0 && (
                                <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                                    {m.sendResult.results.map((r, i) => (
                                        <div
                                            key={`${r.email}-${i}`}
                                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0A0F1B]/70 border border-white/[0.05] text-xs"
                                        >
                                            <span className="text-slate-200 truncate">{r.email}</span>
                                            <span
                                                className={`font-bold shrink-0 capitalize ${
                                                    r.status === 'sent'
                                                        ? 'text-emerald-400'
                                                        : r.status === 'failed'
                                                            ? 'text-rose-400'
                                                            : 'text-amber-400'
                                                }`}
                                            >
                                                {r.status}
                                                {r.error ? ` — ${r.error}` : ''}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Clarification Questions */}
                    {status === 'needs_clarification' && m.draftResponse?.questions?.length ? (
                        <div className="p-4 rounded-2xl bg-amber-500/[0.08] border border-amber-500/30 space-y-2.5">
                            <div className="flex items-center gap-2 text-xs font-black text-amber-300 uppercase tracking-wider">
                                <MessageSquareWarning size={15} />
                                <span>Clarification Needed</span>
                            </div>
                            <ul className="space-y-1.5">
                                {m.draftResponse.questions.map((q, idx) => (
                                    <li
                                        key={`${q.code || q.field}-${idx}`}
                                        dir="auto"
                                        className="flex items-start gap-2.5 text-sm text-slate-100 leading-relaxed bg-[#0A0F1B]/50 border border-amber-500/15 rounded-xl px-3.5 py-2.5"
                                    >
                                        <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                                            {idx + 1}
                                        </span>
                                        <span className="flex-1">{q.question}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : null}

                    {/* Prompt Form */}
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            m.submitMessage();
                        }}
                        className="space-y-3 bg-[#111A2C]/60 border border-white/[0.07] rounded-2xl p-4"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="text-xs font-extrabold text-slate-200 tracking-wide">
                                {m.previousDraft ? 'Reply to Update Draft' : 'Describe Your Meeting (AR / EN)'}
                            </label>
                            <div className="inline-flex items-center gap-1.5 bg-[#090E1A] border border-white/[0.09] rounded-xl px-2.5 py-1">
                                <Globe size={12} className="text-[#38BDF8] shrink-0" />
                                <input
                                    type="text"
                                    value={m.timezone}
                                    onChange={(e) => m.setTimezone(e.target.value)}
                                    className="w-32 bg-transparent text-[11px] font-semibold text-slate-200 outline-none placeholder-slate-500"
                                    placeholder="Africa/Cairo"
                                    aria-label="Timezone"
                                />
                            </div>
                        </div>

                        {!m.previousDraft && !m.sendResult && (
                            <div className="flex flex-wrap gap-1.5">
                                {QUICK_PROMPTS.map((qp) => (
                                    <button
                                        key={qp.label}
                                        type="button"
                                        onClick={() => m.setMessage(qp.text)}
                                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-300 bg-white/[0.04] hover:bg-[#38BDF8]/15 hover:text-[#38BDF8] border border-white/[0.07] hover:border-[#38BDF8]/30 transition-all cursor-pointer"
                                    >
                                        + {qp.label}
                                    </button>
                                ))}
                            </div>
                        )}

                        <textarea
                            rows={3}
                            dir="auto"
                            value={m.message}
                            onChange={(e) => m.setMessage(e.target.value)}
                            onKeyDown={(e) => {
                                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && m.message.trim() && !m.isDrafting) {
                                    e.preventDefault();
                                    m.submitMessage();
                                }
                            }}
                            placeholder={
                                m.previousDraft
                                    ? 'Answer the question or update time / link...'
                                    : 'e.g. Send a meeting invitation to the team tomorrow at 6 PM https://meet.google.com/abc-defg-hij'
                            }
                            className="w-full bg-[#090E1A] border border-white/[0.1] rounded-xl p-3.5 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-[#38BDF8]/60 focus:ring-2 focus:ring-[#38BDF8]/15 transition-all resize-none"
                        />

                        <div className="flex items-center justify-between gap-3">
                            <span className="text-[11px] text-slate-500 hidden sm:inline">
                                Press <kbd className="px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-400 font-mono text-[10px]">Ctrl+Enter</kbd> to submit
                            </span>
                            <div className="flex items-center gap-2 ml-auto">
                                {m.previousDraft && (
                                    <button
                                        type="button"
                                        onClick={m.cancelInvite}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-300 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] transition-all cursor-pointer"
                                    >
                                        <RotateCcw size={13} />
                                        Reset
                                    </button>
                                )}
                                <button
                                    type="submit"
                                    disabled={m.isDrafting || !m.message.trim()}
                                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#1E5A7A] to-[#2B82AD] hover:from-[#23698F] hover:to-[#38BDF8] text-white text-xs font-extrabold shadow-md shadow-[#1E5A7A]/30 disabled:opacity-45 transition-all cursor-pointer"
                                >
                                    {m.isDrafting ? (
                                        <Loader2 size={14} className="animate-spin" />
                                    ) : (
                                        <Sparkles size={14} />
                                    )}
                                    {m.isDrafting
                                        ? 'Thinking...'
                                        : m.previousDraft
                                            ? 'Update Draft'
                                            : 'Generate Draft'}
                                </button>
                            </div>
                        </div>
                    </form>

                    {/* Preview Card */}
                    {draft && !m.sendResult && (
                        <div className="p-5 rounded-2xl bg-[#111A2C]/90 border border-white/[0.09] shadow-lg space-y-4">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-0.5">
                                        Draft Preview
                                    </p>
                                    <h3 dir="auto" className="text-base font-black text-slate-100 truncate">
                                        {draft.title || 'Untitled Meeting'}
                                    </h3>
                                </div>
                                <span
                                    className={`shrink-0 inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2.5 py-1 rounded-full border capitalize ${
                                        status === 'ready'
                                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                            : status === 'needs_clarification'
                                                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                                : 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/30'
                                    }`}
                                >
                                    <span
                                        className={`w-1.5 h-1.5 rounded-full ${
                                            status === 'ready'
                                                ? 'bg-emerald-400'
                                                : status === 'needs_clarification'
                                                    ? 'bg-amber-400'
                                                    : 'bg-[#38BDF8]'
                                        }`}
                                    />
                                    {status === 'ready'
                                        ? 'Ready to send'
                                        : status === 'needs_clarification'
                                            ? 'Needs info'
                                            : status || 'Draft'}
                                </span>
                            </div>

                            {draft.description && (
                                <p dir="auto" className="text-xs text-slate-300 leading-relaxed bg-[#090E1A]/60 border border-white/[0.05] rounded-xl px-3.5 py-2.5">
                                    {draft.description}
                                </p>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div className="flex items-center gap-3 p-3 rounded-xl bg-[#090E1A]/80 border border-white/[0.06]">
                                    <div className="w-8 h-8 rounded-lg bg-[#38BDF8]/10 text-[#38BDF8] flex items-center justify-center shrink-0">
                                        <Calendar size={15} />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                            Start Time
                                        </div>
                                        <div className="text-xs font-bold text-slate-200 truncate">
                                            {formatMeetingStart(draft.start_at, draft.timezone || m.timezone)}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3 p-3 rounded-xl bg-[#090E1A]/80 border border-white/[0.06]">
                                    <div className="w-8 h-8 rounded-lg bg-[#38BDF8]/10 text-[#38BDF8] flex items-center justify-center shrink-0">
                                        <Clock size={15} />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                            Duration
                                        </div>
                                        <div className="text-xs font-bold text-slate-200">
                                            {draft.duration_minutes ? `${draft.duration_minutes} min` : 'Pending'}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3 p-3 rounded-xl bg-[#090E1A]/80 border border-white/[0.06]">
                                    <div className="w-8 h-8 rounded-lg bg-[#38BDF8]/10 text-[#38BDF8] flex items-center justify-center shrink-0">
                                        <Globe size={15} />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                            Timezone
                                        </div>
                                        <div className="text-xs font-bold text-slate-200 truncate">
                                            {draft.timezone || m.timezone}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3 p-3 rounded-xl bg-[#090E1A]/80 border border-white/[0.06]">
                                    <div className="w-8 h-8 rounded-lg bg-[#38BDF8]/10 text-[#38BDF8] flex items-center justify-center shrink-0">
                                        <Link2 size={15} />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                            Meeting Link
                                        </div>
                                        {draft.meeting_link ? (
                                            <a
                                                href={draft.meeting_link}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1 text-xs font-bold text-[#38BDF8] hover:underline truncate max-w-full"
                                            >
                                                <span className="truncate">{draft.meeting_link}</span>
                                                <ExternalLink size={11} className="shrink-0" />
                                            </a>
                                        ) : (
                                            <div className="text-xs font-bold text-slate-400">Pending</div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {m.draftResponse?.warnings?.length ? (
                                <div className="space-y-1.5 pt-1">
                                    {m.draftResponse.warnings.map((w, i) => (
                                        <div
                                            key={`${w.code}-${i}`}
                                            className="flex items-start gap-2 text-[11px] text-amber-200 bg-amber-500/[0.08] border border-amber-500/20 rounded-xl px-3 py-2"
                                        >
                                            <AlertTriangle size={13} className="text-amber-400 shrink-0 mt-0.5" />
                                            <span>{w.message}</span>
                                        </div>
                                    ))}
                                </div>
                            ) : null}

                            {/* Recipients */}
                            <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
                                <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="inline-flex items-center gap-2 font-extrabold text-slate-200">
                                        <Users size={14} className="text-[#38BDF8]" />
                                        Recipients
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-white/[0.07] text-slate-200 tabular-nums">
                                            {m.recipients.length} / {m.maxRecipients}
                                        </span>
                                    </span>
                                    {m.isOverLimit && (
                                        <span className="text-[11px] text-rose-400 font-bold">
                                            Remove {m.recipients.length - m.maxRecipients} recipient(s)
                                        </span>
                                    )}
                                </div>

                                {m.recipients.length === 0 ? (
                                    <div className="text-xs text-slate-500 bg-[#090E1A]/50 border border-dashed border-white/[0.08] rounded-xl px-4 py-3 text-center">
                                        No recipients resolved yet.
                                    </div>
                                ) : (
                                    <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                                        {m.recipients.map((r) => (
                                            <div
                                                key={r.email}
                                                className="group flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#090E1A]/80 border border-white/[0.06] hover:border-white/[0.12] transition-all"
                                            >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#1E5A7A] to-[#38BDF8]/70 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                                                        {getInitials(r.name, r.email)}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="text-xs font-bold text-slate-100 truncate">
                                                            {r.name || r.email}
                                                        </div>
                                                        <div className="text-[11px] text-slate-400 truncate">
                                                            {r.email}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2 shrink-0">
                                                    {r.source && (
                                                        <span className="hidden sm:inline px-2 py-0.5 rounded-md text-[10px] font-bold bg-white/[0.05] text-slate-400 capitalize">
                                                            {r.source.replace('_', ' ')}
                                                        </span>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => m.removeRecipient(r.email)}
                                                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                                        title="Remove recipient"
                                                    >
                                                        <Trash2 size={13} />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="relative flex items-center justify-between gap-3 px-6 py-4 bg-[#111A2C]/95 border-t border-white/[0.08]">
                    <div className="text-[11px] text-slate-400">
                        {m.sendResult ? (
                            <span className="text-emerald-400 font-semibold">Done — you can close this dialog.</span>
                        ) : status === 'ready' && m.recipients.length > 0 ? (
                            <span>
                                Ready to email <strong className="text-slate-200">{m.recipients.length}</strong> recipient(s)
                            </span>
                        ) : (
                            <span>Calendar invite (.ics) will be attached automatically</span>
                        )}
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                        <button
                            type="button"
                            onClick={handleCancelAndClose}
                            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-300 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] transition-all cursor-pointer"
                        >
                            {m.sendResult ? 'Close' : 'Cancel'}
                        </button>
                        {!m.sendResult && (
                            <button
                                type="button"
                                disabled={!canSend}
                                onClick={m.confirmAndSend}
                                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-[#1E5A7A] to-[#38BDF8] hover:brightness-110 text-slate-950 text-xs font-black shadow-lg shadow-[#38BDF8]/20 disabled:opacity-35 disabled:shadow-none transition-all cursor-pointer"
                            >
                                {m.isSending ? (
                                    <Loader2 size={14} className="animate-spin" />
                                ) : (
                                    <Send size={14} />
                                )}
                                {m.isSending ? 'Sending...' : 'Confirm & Send'}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
}
