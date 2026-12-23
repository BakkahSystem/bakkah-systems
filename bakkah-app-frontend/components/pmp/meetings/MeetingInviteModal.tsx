'use client';

import React from 'react';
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
} from 'lucide-react';
import { MeetingTargetInput } from '@/types/meetings.types';
import { useMeetingInvite } from '@/hooks/pmp/useMeetingInvite';

interface MeetingInviteModalProps {
    isOpen: boolean;
    onClose: () => void;
    context?: MeetingTargetInput | null;
}

function escapeHtmlText(input: string): string {
    return input
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export default function MeetingInviteModal({ isOpen, onClose, context }: MeetingInviteModalProps) {
    const m = useMeetingInvite(context);

    if (!isOpen) return null;

    const draft = m.draftResponse?.draft || m.previousDraft;
    const status = m.draftResponse?.status;

    const handleCancelAndClose = () => {
        m.cancelInvite();
        onClose();
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={handleCancelAndClose} />

            <div className="relative w-full max-w-2xl bg-[#0E1422] border border-white/[0.1] rounded-3xl shadow-2xl overflow-hidden z-10 flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 bg-[#131C2E] border-b border-white/[0.08]">
                    <div>
                        <h2 className="text-base font-black text-slate-100">Meeting & Email Invitation</h2>
                        {context?.reference && (
                            <p className="text-xs text-[#38BDF8] font-semibold mt-0.5">
                                Context ({context.type}): {context.reference}
                            </p>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={handleCancelAndClose}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 overflow-y-auto space-y-5">
                    {m.error && (
                        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-start gap-2">
                            <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                            <span>{m.error}</span>
                        </div>
                    )}

                    {/* Send Result */}
                    {m.sendResult && (
                        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
                            <div className="flex items-center gap-2 text-emerald-300 text-sm font-extrabold">
                                <CheckCircle2 size={18} />
                                <span>Delivery Status: {m.sendResult.status.toUpperCase()}</span>
                            </div>
                            <p className="text-xs text-slate-300">
                                Sent: {m.sendResult.sent_count} · Failed: {m.sendResult.failed_count} · Skipped: {m.sendResult.skipped_count}
                            </p>
                            {m.sendResult.results?.length > 0 && (
                                <div className="space-y-1 pt-1">
                                    {m.sendResult.results.map((r, i) => (
                                        <div key={`${r.email}-${i}`} className="text-[11px] text-slate-300 flex justify-between">
                                            <span>{r.email}</span>
                                            <span className={r.status === 'sent' ? 'text-emerald-400' : 'text-amber-400'}>
                                                {r.status}{r.error ? ` (${r.error})` : ''}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Clarification Questions (HTML-escaped) */}
                    {status === 'needs_clarification' && m.draftResponse?.questions?.length ? (
                        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 space-y-2">
                            <p className="text-xs font-black text-amber-300 uppercase tracking-wider">
                                Clarification Needed
                            </p>
                            <ul className="space-y-1.5 text-sm text-slate-100">
                                {m.draftResponse.questions.map((q, idx) => (
                                    <li
                                        key={`${q.code || q.field}-${idx}`}
                                        dangerouslySetInnerHTML={{ __html: escapeHtmlText(q.question) }}
                                    />
                                ))}
                            </ul>
                        </div>
                    ) : null}

                    {/* Prompt / Follow-up Reply */}
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            m.submitMessage();
                        }}
                        className="space-y-3"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="text-xs font-bold text-slate-300">
                                {m.previousDraft ? 'Reply / Update Draft' : 'Describe Meeting Request (AR / EN)'}
                            </label>
                            <div className="flex items-center gap-1.5 text-xs text-slate-400">
                                <Globe size={13} className="text-[#38BDF8]" />
                                <input
                                    type="text"
                                    value={m.timezone}
                                    onChange={(e) => m.setTimezone(e.target.value)}
                                    className="w-40 bg-[#0B0F1A] border border-white/[0.08] rounded-lg px-2 py-1 text-xs text-slate-200 outline-none focus:border-[#38BDF8]"
                                    placeholder="Africa/Cairo"
                                />
                            </div>
                        </div>

                        <textarea
                            rows={3}
                            value={m.message}
                            onChange={(e) => m.setMessage(e.target.value)}
                            placeholder={
                                m.previousDraft
                                    ? 'Answer the question or update time/link...'
                                    : 'e.g. Send a meeting invitation to all members of task Site Survey tomorrow at 6 PM https://meet.google.com/abc'
                            }
                            className="w-full bg-[#0B0F1A] border border-white/[0.1] rounded-2xl p-3.5 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-[#38BDF8]"
                        />

                        <div className="flex items-center justify-between gap-3">
                            {m.previousDraft && (
                                <button
                                    type="button"
                                    onClick={m.cancelInvite}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-300 bg-white/[0.05] hover:bg-white/[0.1] cursor-pointer"
                                >
                                    <RotateCcw size={13} />
                                    Reset Draft
                                </button>
                            )}
                            <button
                                type="submit"
                                disabled={m.isDrafting || !m.message.trim()}
                                className="ml-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1E5A7A] hover:bg-[#256E96] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                            >
                                {m.isDrafting && <Loader2 size={14} className="animate-spin" />}
                                {m.previousDraft ? 'Send Reply' : 'Generate Draft'}
                            </button>
                        </div>
                    </form>

                    {/* Preview Card */}
                    {draft && (
                        <div className="p-4 rounded-2xl bg-[#131C2E] border border-white/[0.08] space-y-3">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-black text-slate-100">
                                    {draft.title || 'Untitled Meeting (Default Subject)'}
                                </h3>
                                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#38BDF8]/15 text-[#38BDF8]">
                                    {status || 'draft'}
                                </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300">
                                <div className="flex items-center gap-1.5">
                                    <Calendar size={13} className="text-[#38BDF8]" />
                                    <span>Start: {draft.start_at || 'Pending'}</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <Clock size={13} className="text-[#38BDF8]" />
                                    <span>Duration: {draft.duration_minutes ? `${draft.duration_minutes} min` : 'Pending'}</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <Globe size={13} className="text-[#38BDF8]" />
                                    <span>Timezone: {draft.timezone || m.timezone}</span>
                                </div>
                                <div className="flex items-center gap-1.5 truncate">
                                    <Link2 size={13} className="text-[#38BDF8] shrink-0" />
                                    <span className="truncate">{draft.meeting_link || 'Pending'}</span>
                                </div>
                            </div>

                            {m.draftResponse?.warnings?.length ? (
                                <div className="space-y-1 pt-1">
                                    {m.draftResponse.warnings.map((w, i) => (
                                        <p key={`${w.code}-${i}`} className="text-[11px] text-amber-300">
                                            ⚠ {w.message}
                                        </p>
                                    ))}
                                </div>
                            ) : null}

                            {/* Recipients List */}
                            <div className="pt-2 border-t border-white/[0.08] space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="inline-flex items-center gap-1.5 font-bold text-slate-200">
                                        <Users size={14} className="text-[#38BDF8]" />
                                        Recipients ({m.recipients.length} / max {m.maxRecipients})
                                    </span>
                                    {m.isOverLimit && (
                                        <span className="text-rose-400 font-bold">
                                            Remove {m.recipients.length - m.maxRecipients} recipient(s)
                                        </span>
                                    )}
                                </div>

                                {m.recipients.length === 0 ? (
                                    <p className="text-xs text-slate-500">No recipients resolved yet.</p>
                                ) : (
                                    <div className="max-h-40 overflow-y-auto space-y-1.5">
                                        {m.recipients.map((r) => (
                                            <div
                                                key={r.email}
                                                className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#0B0F1A] border border-white/[0.05] text-xs"
                                            >
                                                <div className="min-w-0">
                                                    <span className="font-bold text-slate-200">{r.name || r.email}</span>
                                                    <span className="text-slate-500 ml-2">{r.email}</span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => m.removeRecipient(r.email)}
                                                    className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                                                    title="Remove recipient"
                                                >
                                                    <Trash2 size={13} />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end gap-3 px-6 py-4 bg-[#131C2E] border-t border-white/[0.08]">
                    <button
                        type="button"
                        onClick={handleCancelAndClose}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-slate-300 bg-white/[0.05] hover:bg-white/[0.1] cursor-pointer"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        disabled={
                            status !== 'ready' ||
                            m.isSending ||
                            m.recipients.length === 0 ||
                            m.isOverLimit
                        }
                        onClick={m.confirmAndSend}
                        className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-[#1E5A7A] to-[#38BDF8] text-slate-950 text-xs font-black disabled:opacity-40 cursor-pointer"
                    >
                        {m.isSending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                        Confirm & Send
                    </button>
                </div>
            </div>
        </div>
    );
}