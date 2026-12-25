'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    Bot,
    Send,
    X,
    Sparkles,
    Loader2,
    Trash2,
    Calendar,
    Clock,
    Link2,
    Users,
    CheckCircle2,
    AlertTriangle,
    RotateCcw,
    ShieldCheck,
    Database,
    ExternalLink,
    Paperclip,
} from 'lucide-react';
import {
    sendProjectChatMessage,
    uploadChatTaskAttachment,
    ChatToolCitation,
    ChatUsageMetrics,
} from '@/services/project-chat.service';
import { sendConfirmedMeeting } from '@/services/meetings.service';
import {
    MeetingDraftApiResponse,
    MeetingRecipient,
    MeetingSendApiResponse,
} from '@/types/meetings.types';

interface ChatMessageItem {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    toolsUsed?: ChatToolCitation[];
    usage?: ChatUsageMetrics;
    meetingDraft?: MeetingDraftApiResponse | null;
    sendResult?: MeetingSendApiResponse | null;
    isError?: boolean;
}

interface ProjectCopilotDrawerProps {
    projectId: string;
    projectName?: string;
    canViewBudget: boolean;
    isOpen: boolean;
    onClose: () => void;
    onTasksMutated?: () => void;
}

function getBrowserTimezone(): string {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
    } catch {
        return 'Africa/Cairo';
    }
}

function generateRequestId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return `mtg_${crypto.randomUUID().replace(/-/g, '')}`.slice(0, 48);
    }
    return `mtg_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

function formatStart(iso?: string | null, tz?: string | null): string {
    if (!iso) return 'Pending';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    try {
        return new Intl.DateTimeFormat(undefined, {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            ...(tz ? { timeZone: tz } : {}),
        }).format(d);
    } catch {
        return d.toLocaleString();
    }
}

export default function ProjectCopilotDrawer({
    projectId,
    projectName,
    canViewBudget,
    isOpen,
    onClose,
    onTasksMutated,
}: ProjectCopilotDrawerProps) {
    const [mounted, setMounted] = useState(false);
    const [messages, setMessages] = useState<ChatMessageItem[]>([]);
    const [input, setInput] = useState('');
    const [conversationId, setConversationId] = useState<string | null>(null);
    const [isSending, setIsSending] = useState(false);
    const [sendingMeetingMsgId, setSendingMeetingMsgId] = useState<string | null>(null);
    const [previousMeetingDraft, setPreviousMeetingDraft] = useState<Record<string, any> | null>(null);
    const [userRole, setUserRole] = useState<'owner' | 'admin' | 'member'>(
        canViewBudget ? 'admin' : 'member'
    );
    const [pendingFile, setPendingFile] = useState<File | null>(null);
    const bottomRef = useRef<HTMLDivElement | null>(null);
    const inputRef = useRef<HTMLTextAreaElement | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (isOpen) {
            setTimeout(() => inputRef.current?.focus(), 120);
        }
    }, [isOpen]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isSending]);

    useEffect(() => {
        setMessages([]);
        setConversationId(null);
        setPreviousMeetingDraft(null);
    }, [projectId]);

    if (!isOpen || !mounted) return null;

    const suggestions = [
        { label: 'فاضل كام تاسك؟', text: 'فاضل كام تاسك ونسبة الإنجاز كام؟' },
        { label: 'Delayed tasks', text: 'List the most urgent delayed tasks' },
        { label: 'Team workload', text: 'Show team and member workload summary' },
        { label: 'Schedule meeting', text: 'ابعت دعوة اجتماع بكرة الساعة 6 مساءً ' },
        ...(canViewBudget
            ? [{ label: 'Budget status', text: 'What is the remaining budget and paid expenses?' }]
            : []),
    ];

    const handleSend = async (overrideText?: string) => {
        const text = (overrideText ?? input).trim();

        // If a file is attached, upload it to the specified task/subtask title
        if (pendingFile) {
            if (!text) {
                setMessages((prev) => [
                    ...prev,
                    {
                        id: `att_hint_${Date.now()}`,
                        role: 'assistant',
                        content: `اكتبي اسم التاسك أو الساب تاسك اللي عايزة ترفعي عليها الملف "${pendingFile.name}" وبعدين اضغطي إرسال.`,
                    },
                ]);
                return;
            }
            const fileToUpload = pendingFile;
            setMessages((prev) => [
                ...prev,
                {
                    id: `u_${Date.now()}`,
                    role: 'user',
                    content: `📎 ${fileToUpload.name} → ${text}`,
                },
            ]);
            setInput('');
            setIsSending(true);
            try {
                const upRes = await uploadChatTaskAttachment(projectId, fileToUpload, text);
                setPendingFile(null);
                if (fileInputRef.current) fileInputRef.current.value = '';
                onTasksMutated?.();
                setMessages((prev) => [
                    ...prev,
                    {
                        id: `a_${Date.now()}`,
                        role: 'assistant',
                        content: `تم رفع الملف "${fileToUpload.name}" بنجاح على "${upRes.task_title}".`,
                        toolsUsed: [
                            {
                                tool: 'upload_attachment',
                                label: 'Attachment Uploaded',
                                summary: upRes.task_title,
                            },
                        ],
                    },
                ]);
            } catch (err: any) {
                setMessages((prev) => [
                    ...prev,
                    {
                        id: `e_${Date.now()}`,
                        role: 'assistant',
                        content: err?.message || 'Failed to upload attachment.',
                        isError: true,
                    },
                ]);
            } finally {
                setIsSending(false);
            }
            return;
        }

        if (!text || isSending) return;

        const userMsg: ChatMessageItem = {
            id: `u_${Date.now()}`,
            role: 'user',
            content: text,
        };
        setMessages((prev) => [...prev, userMsg]);
        setInput('');
        setIsSending(true);

        try {
            const resp = await sendProjectChatMessage(projectId, {
                message: text,
                conversation_id: conversationId,
                timezone: getBrowserTimezone(),
                previous_meeting_draft: previousMeetingDraft,
            });

            setConversationId(resp.conversation_id);
            setUserRole(resp.role);
            if (resp.meeting_draft?.draft) {
                setPreviousMeetingDraft(resp.meeting_draft.draft as Record<string, any>);
            }
            if (resp.tasks_mutated) {
                onTasksMutated?.();
            }

            const assistantMsg: ChatMessageItem = {
                id: `a_${Date.now()}`,
                role: 'assistant',
                content: resp.reply,
                toolsUsed: resp.tools_used,
                usage: resp.usage,
                meetingDraft: resp.meeting_draft || null,
            };
            setMessages((prev) => [...prev, assistantMsg]);
        } catch (err: any) {
            setMessages((prev) => [
                ...prev,
                {
                    id: `e_${Date.now()}`,
                    role: 'assistant',
                    content: err?.message || 'Something went wrong. Please try again.',
                    isError: true,
                },
            ]);
        } finally {
            setIsSending(false);
        }
    };

    const handleRemoveRecipient = (msgId: string, email: string) => {
        const target = email.trim().toLowerCase();
        setMessages((prev) =>
            prev.map((msg) => {
                if (msg.id !== msgId || !msg.meetingDraft) return msg;
                return {
                    ...msg,
                    meetingDraft: {
                        ...msg.meetingDraft,
                        recipients: (msg.meetingDraft.recipients || []).filter(
                            (r) => r.email.trim().toLowerCase() !== target
                        ),
                    },
                };
            })
        );
    };

    const handleConfirmMeeting = async (msg: ChatMessageItem) => {
        const md = msg.meetingDraft;
        if (!md || !md.draft || !md.recipients?.length) return;
        setSendingMeetingMsgId(msg.id);

        try {
            const res = await sendConfirmedMeeting({
                request_id: generateRequestId(),
                draft: md.draft,
                recipients: md.recipients as MeetingRecipient[],
                confirmed: true,
            });
            setMessages((prev) =>
                prev.map((m) => (m.id === msg.id ? { ...m, sendResult: res } : m))
            );
            if (res.status === 'sent' || res.status === 'partial') {
                setPreviousMeetingDraft(null);
            }
        } catch (err: any) {
            setMessages((prev) => [
                ...prev,
                {
                    id: `me_${Date.now()}`,
                    role: 'assistant',
                    content: err?.message || 'Failed to send meeting invitations.',
                    isError: true,
                },
            ]);
        } finally {
            setSendingMeetingMsgId(null);
        }
    };

    const handleResetChat = () => {
        setMessages([]);
        setConversationId(null);
        setPreviousMeetingDraft(null);
        setInput('');
    };

    return createPortal(
        <div className="fixed inset-0 z-[9999] flex justify-end">
            <div
                className="fixed inset-0 bg-[#040710]/60 backdrop-blur-[2px] transition-opacity"
                onClick={onClose}
            />

            <aside className="relative z-10 w-full max-w-md h-full bg-[#0C1220] border-l border-white/[0.1] shadow-[-20px_0_60px_rgba(0,0,0,0.6)] flex flex-col">
                {/* Ambient top glow */}
                <div className="pointer-events-none absolute top-0 right-0 w-64 h-40 bg-[#38BDF8]/12 blur-[70px] rounded-full" />

                {/* Header */}
                <div className="relative flex items-center justify-between gap-3 px-5 py-4 bg-[#111A2C]/95 border-b border-white/[0.08]">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#1E5A7A] to-[#38BDF8] flex items-center justify-center text-white shadow-lg shadow-[#38BDF8]/20 shrink-0">
                            <Bot size={20} strokeWidth={2.2} />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <h2 className="text-sm font-black text-slate-100 truncate">
                                    Project Copilot
                                </h2>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider bg-white/[0.07] text-slate-300 border border-white/[0.08]">
                                    <ShieldCheck size={10} className="text-[#38BDF8]" />
                                    {userRole}
                                </span>
                            </div>
                            <p className="text-[11px] text-slate-400 truncate">
                                {projectName || 'Live project assistant'}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                        {messages.length > 0 && (
                            <button
                                type="button"
                                onClick={handleResetChat}
                                className="p-2 rounded-xl text-slate-400 hover:text-slate-100 hover:bg-white/[0.06] transition-colors cursor-pointer"
                                title="New conversation"
                            >
                                <RotateCcw size={15} />
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            className="p-2 rounded-xl text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                            aria-label="Close Copilot"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* Messages Area */}
                <div className="relative flex-1 overflow-y-auto px-4 py-4 space-y-4">
                    {messages.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-5">
                            <div className="w-14 h-14 rounded-3xl bg-[#111A2C] border border-[#38BDF8]/25 flex items-center justify-center text-[#38BDF8] shadow-xl">
                                <Sparkles size={26} />
                            </div>
                            <div className="space-y-1.5">
                                <h3 className="text-base font-black text-slate-100">
                                    Ask anything about this project
                                </h3>
                                <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
                                    Live answers from the database for tasks, delays, workload,
                                    {canViewBudget ? ' budget & expenses,' : ''} and meeting invitations.
                                </p>
                            </div>

                            <div className="w-full space-y-2">
                                {suggestions.map((s) => (
                                    <button
                                        key={s.label}
                                        type="button"
                                        onClick={() => {
                                            if (s.label === 'Schedule meeting') {
                                                setInput(s.text);
                                                inputRef.current?.focus();
                                            } else {
                                                handleSend(s.text);
                                            }
                                        }}
                                        className="w-full text-left px-3.5 py-2.5 rounded-xl bg-[#111A2C]/80 hover:bg-[#162238] border border-white/[0.07] hover:border-[#38BDF8]/35 text-xs font-semibold text-slate-200 transition-all flex items-center justify-between gap-2 cursor-pointer"
                                    >
                                        <span dir="auto">{s.label}</span>
                                        <Sparkles size={12} className="text-[#38BDF8] shrink-0" />
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        messages.map((msg) => (
                            <div
                                key={msg.id}
                                className={`flex flex-col ${
                                    msg.role === 'user' ? 'items-end' : 'items-start'
                                } space-y-2`}
                            >
                                <div
                                    dir="auto"
                                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap break-words ${
                                        msg.role === 'user'
                                            ? 'bg-gradient-to-br from-[#1E5A7A] to-[#256E96] text-white rounded-br-md shadow-md'
                                            : msg.isError
                                                ? 'bg-rose-500/10 border border-rose-500/30 text-rose-200 rounded-bl-md'
                                                : 'bg-[#111A2C] border border-white/[0.08] text-slate-100 rounded-bl-md'
                                    }`}
                                >
                                    {msg.content}
                                </div>

                                {/* Tool citations & usage */}
                                {msg.role === 'assistant' &&
                                    ((msg.toolsUsed && msg.toolsUsed.length > 0) ||
                                        (msg.usage && msg.usage.total_tokens > 0)) && (
                                        <div className="flex flex-wrap items-center gap-1.5 px-1">
                                            {msg.toolsUsed?.map((c, idx) => (
                                                <span
                                                    key={`${c.tool}-${idx}`}
                                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#38BDF8]/10 text-[#38BDF8] border border-[#38BDF8]/20"
                                                >
                                                    <Database size={10} />
                                                    {c.label}
                                                    {c.summary ? ` · ${c.summary}` : ''}
                                                </span>
                                            ))}
                                            {msg.usage && msg.usage.total_tokens > 0 && (
                                                <span className="text-[9px] text-slate-500 tabular-nums">
                                                    {msg.usage.total_tokens} tok
                                                </span>
                                            )}
                                        </div>
                                    )}

                                {/* Inline Meeting Invitation Card */}
                                {msg.meetingDraft?.draft && !msg.sendResult && (
                                    <div className="w-full max-w-[96%] rounded-2xl bg-[#111A2C] border border-[#38BDF8]/25 p-3.5 space-y-3 shadow-lg">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-black text-slate-100 truncate">
                                                {msg.meetingDraft.draft.title || 'Meeting Invitation Draft'}
                                            </span>
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase ${
                                                    msg.meetingDraft.status === 'ready'
                                                        ? 'bg-emerald-500/15 text-emerald-300'
                                                        : 'bg-amber-500/15 text-amber-300'
                                                }`}
                                            >
                                                {msg.meetingDraft.status === 'ready' ? 'Ready' : 'Needs info'}
                                            </span>
                                        </div>

                                        <div className="space-y-1 text-[11px] text-slate-300">
                                            <div className="flex items-center gap-1.5">
                                                <Calendar size={12} className="text-[#38BDF8]" />
                                                <span>
                                                    {formatStart(
                                                        msg.meetingDraft.draft.start_at,
                                                        msg.meetingDraft.draft.timezone
                                                    )}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <Clock size={12} className="text-[#38BDF8]" />
                                                <span>
                                                    {msg.meetingDraft.draft.duration_minutes
                                                        ? `${msg.meetingDraft.draft.duration_minutes} min`
                                                        : 'Pending'}
                                                </span>
                                            </div>
                                            {msg.meetingDraft.draft.meeting_link && (
                                                <a
                                                    href={msg.meetingDraft.draft.meeting_link}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="flex items-center gap-1.5 text-[#38BDF8] hover:underline truncate"
                                                >
                                                    <Link2 size={12} className="shrink-0" />
                                                    <span className="truncate">{msg.meetingDraft.draft.meeting_link}</span>
                                                    <ExternalLink size={10} className="shrink-0" />
                                                </a>
                                            )}
                                        </div>

                                        {msg.meetingDraft.recipients?.length > 0 && (
                                            <div className="pt-2 border-t border-white/[0.07] space-y-1.5">
                                                <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400">
                                                    <Users size={11} className="text-[#38BDF8]" />
                                                    Recipients ({msg.meetingDraft.recipients.length})
                                                </div>
                                                <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                                                    {msg.meetingDraft.recipients.map((r) => (
                                                        <div
                                                            key={r.email}
                                                            className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-[#090E1A] text-[11px]"
                                                        >
                                                            <span className="text-slate-200 truncate">
                                                                {r.name || r.email}
                                                            </span>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRemoveRecipient(msg.id, r.email)}
                                                                className="text-slate-500 hover:text-rose-400 cursor-pointer"
                                                                title="Remove"
                                                            >
                                                                <Trash2 size={11} />
                                                            </button>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {msg.meetingDraft.status === 'ready' &&
                                            msg.meetingDraft.recipients?.length > 0 && (
                                                <button
                                                    type="button"
                                                    disabled={sendingMeetingMsgId === msg.id}
                                                    onClick={() => handleConfirmMeeting(msg)}
                                                    className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-xl bg-gradient-to-r from-[#1E5A7A] to-[#38BDF8] text-slate-950 text-xs font-black disabled:opacity-50 cursor-pointer"
                                                >
                                                    {sendingMeetingMsgId === msg.id ? (
                                                        <Loader2 size={13} className="animate-spin" />
                                                    ) : (
                                                        <Send size={13} />
                                                    )}
                                                    {sendingMeetingMsgId === msg.id
                                                        ? 'Sending...'
                                                        : 'Confirm & Send Invite'}
                                                </button>
                                            )}
                                    </div>
                                )}

                                {/* Meeting Sent Receipt */}
                                {msg.sendResult && (
                                    <div className="w-full max-w-[96%] rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-xs space-y-1">
                                        <div className="flex items-center gap-2 font-extrabold text-emerald-300">
                                            <CheckCircle2 size={15} />
                                            <span>Invitation {msg.sendResult.status.toUpperCase()}</span>
                                        </div>
                                        <p className="text-[11px] text-slate-300">
                                            Sent: {msg.sendResult.sent_count} · Failed: {msg.sendResult.failed_count} · Skipped: {msg.sendResult.skipped_count}
                                        </p>
                                    </div>
                                )}
                            </div>
                        ))
                    )}

                    {isSending && (
                        <div className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-[#111A2C] border border-white/[0.08] text-xs text-[#38BDF8] w-fit">
                            <Loader2 size={14} className="animate-spin" />
                            <span>Checking live project data...</span>
                        </div>
                    )}
                    <div ref={bottomRef} />
                </div>

                {/* Composer */}
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        handleSend();
                    }}
                    className="relative p-3.5 bg-[#111A2C]/95 border-t border-white/[0.08] space-y-2"
                >
                    {pendingFile && (
                        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#38BDF8]/10 border border-[#38BDF8]/30 text-[11px] text-[#38BDF8]">
                            <span className="inline-flex items-center gap-1.5 truncate font-semibold">
                                <Paperclip size={12} className="shrink-0" />
                                <span className="truncate">{pendingFile.name}</span>
                            </span>
                            <button
                                type="button"
                                onClick={() => {
                                    setPendingFile(null);
                                    if (fileInputRef.current) fileInputRef.current.value = '';
                                }}
                                className="text-slate-400 hover:text-rose-400 cursor-pointer shrink-0"
                                title="Remove file"
                            >
                                <X size={13} />
                            </button>
                        </div>
                    )}
                    <div className="flex items-end gap-2 bg-[#090E1A] border border-white/[0.1] focus-within:border-[#38BDF8]/60 rounded-2xl p-2 transition-colors">
                        <input
                            ref={fileInputRef}
                            type="file"
                            className="hidden"
                            onChange={(e) => {
                                const f = e.target.files?.[0] || null;
                                setPendingFile(f);
                                inputRef.current?.focus();
                            }}
                        />
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="w-9 h-9 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                            title="Attach file to a task or subtask"
                            aria-label="Attach file"
                        >
                            <Paperclip size={15} />
                        </button>
                        <textarea
                            ref={inputRef}
                            rows={2}
                            dir="auto"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    handleSend();
                                }
                            }}
                            placeholder={
                                pendingFile
                                    ? 'Write the task or subtask title to attach this file to...'
                                    : 'Ask about tasks, add comments/descriptions, or attach a file...'
                            }
                            className="flex-1 bg-transparent text-xs text-slate-100 placeholder-slate-500 outline-none resize-none px-1.5 py-1"
                        />
                        <button
                            type="submit"
                            disabled={isSending || (!input.trim() && !pendingFile)}
                            className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#1E5A7A] to-[#38BDF8] text-slate-950 flex items-center justify-center shrink-0 disabled:opacity-40 cursor-pointer"
                            aria-label="Send message"
                        >
                            {isSending ? (
                                <Loader2 size={15} className="animate-spin" />
                            ) : (
                                <Send size={15} />
                            )}
                        </button>
                    </div>
                    {!canViewBudget && (
                        <p className="flex items-center gap-1.5 text-[10px] text-slate-500 px-1">
                            <AlertTriangle size={10} />
                            Budget & expense data is hidden for non-admin members.
                        </p>
                    )}
                </form>
            </aside>
        </div>,
        document.body
    );
}
