'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { StickyNote, Plus, Trash2, X, Loader2 } from 'lucide-react';
import {
    LearnedLessonNote,
    learnedLessonsService,
    StickyNoteColor,
} from '@/services/learned-lessons.service';

interface LearnedLessonsDrawerProps {
    projectId: string;
    projectName?: string;
    isOpen: boolean;
    onClose: () => void;
}

const COLOR_STYLES: Record<StickyNoteColor, { card: string; dot: string }> = {
    amber: {
        card: 'bg-amber-300/15 border-amber-400/35 text-amber-100',
        dot: 'bg-amber-400',
    },
    sky: {
        card: 'bg-sky-300/15 border-sky-400/35 text-sky-100',
        dot: 'bg-sky-400',
    },
    emerald: {
        card: 'bg-emerald-300/15 border-emerald-400/35 text-emerald-100',
        dot: 'bg-emerald-400',
    },
    rose: {
        card: 'bg-rose-300/15 border-rose-400/35 text-rose-100',
        dot: 'bg-rose-400',
    },
    violet: {
        card: 'bg-violet-300/15 border-violet-400/35 text-violet-100',
        dot: 'bg-violet-400',
    },
};

export default function LearnedLessonsDrawer({
    projectId,
    projectName,
    isOpen,
    onClose,
}: LearnedLessonsDrawerProps) {
    const [mounted, setMounted] = useState(false);
    const [notes, setNotes] = useState<LearnedLessonNote[]>([]);
    const [content, setContent] = useState('');
    const [color, setColor] = useState<StickyNoteColor>('amber');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        setMounted(true);
    }, []);

    const loadNotes = useCallback(async () => {
        if (!projectId) return;
        setLoading(true);
        setError(null);
        try {
            const data = await learnedLessonsService.list(projectId);
            setNotes(data);
        } catch (err: any) {
            setError(err?.message || 'Could not load learned lessons.');
        } finally {
            setLoading(false);
        }
    }, [projectId]);

    useEffect(() => {
        if (isOpen) loadNotes();
    }, [isOpen, loadNotes]);

    if (!isOpen || !mounted) return null;

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = content.trim();
        if (!trimmed || saving) return;
        setSaving(true);
        setError(null);
        try {
            const created = await learnedLessonsService.create(projectId, trimmed, color);
            setNotes((prev) => [created, ...prev]);
            setContent('');
        } catch (err: any) {
            setError(err?.message || 'Failed to add note.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (noteId: string) => {
        try {
            await learnedLessonsService.remove(projectId, noteId);
            setNotes((prev) => prev.filter((n) => n.id !== noteId));
        } catch (err: any) {
            setError(err?.message || 'Failed to delete note.');
        }
    };

    return createPortal(
        <div className="fixed inset-0 z-[9999] flex justify-end">
            <div
                className="fixed inset-0 bg-[#040710]/60 backdrop-blur-[2px]"
                onClick={onClose}
            />

            <aside className="relative z-10 w-full max-w-md h-full bg-[#0C1220] border-l border-white/[0.1] shadow-[-20px_0_60px_rgba(0,0,0,0.6)] flex flex-col">
                <div className="flex items-center justify-between gap-3 px-5 py-4 bg-[#111A2C] border-b border-white/[0.08]">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
                            <StickyNote size={20} />
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-sm font-black text-slate-100 truncate">
                                Learned Lessons
                            </h2>
                            <p className="text-[11px] text-slate-400 truncate">
                                {projectName || 'Sticky notes for future projects'}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                        <X size={18} />
                    </button>
                </div>

                <form
                    onSubmit={handleAdd}
                    className="p-4 border-b border-white/[0.08] bg-[#111A2C]/60 space-y-3"
                >
                    <textarea
                        rows={3}
                        dir="auto"
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        placeholder="Write a lesson learned from this project so you get notified on future projects..."
                        className="w-full rounded-xl bg-[#090E1A] border border-white/[0.1] p-3 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-amber-400/60 resize-none"
                    />
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                            {(Object.keys(COLOR_STYLES) as StickyNoteColor[]).map((c) => (
                                <button
                                    key={c}
                                    type="button"
                                    onClick={() => setColor(c)}
                                    className={`w-5 h-5 rounded-full ${COLOR_STYLES[c].dot} cursor-pointer transition-transform ${
                                        color === c ? 'ring-2 ring-white scale-110' : 'opacity-60 hover:opacity-100'
                                    }`}
                                    aria-label={`Color ${c}`}
                                />
                            ))}
                        </div>
                        <button
                            type="submit"
                            disabled={!content.trim() || saving}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black disabled:opacity-40 cursor-pointer"
                        >
                            {saving ? <Loader2 size={13} className="animate-spin" /> : <Plus size={14} />}
                            Add Note
                        </button>
                    </div>
                </form>

                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {error && (
                        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                            {error}
                        </div>
                    )}

                    {loading ? (
                        <div className="flex items-center justify-center gap-2 text-xs text-slate-400 py-10">
                            <Loader2 size={15} className="animate-spin text-amber-300" />
                            Loading notes...
                        </div>
                    ) : notes.length === 0 ? (
                        <div className="text-center py-12 space-y-2">
                            <StickyNote size={28} className="mx-auto text-slate-600" />
                            <p className="text-xs font-semibold text-slate-400">
                                No learned lessons yet.
                            </p>
                            <p className="text-[11px] text-slate-500">
                                Notes you add here will be sent to you as a notification when you create a new project.
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-3">
                            {notes.map((note) => {
                                const style = COLOR_STYLES[note.color] || COLOR_STYLES.amber;
                                return (
                                    <div
                                        key={note.id}
                                        className={`relative rounded-2xl border p-4 shadow-md ${style.card}`}
                                    >
                                        <p
                                            dir="auto"
                                            className="text-xs leading-relaxed whitespace-pre-wrap pr-6"
                                        >
                                            {note.content}
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => handleDelete(note.id)}
                                            className="absolute top-3 right-3 p-1 rounded-lg text-slate-300/60 hover:text-rose-300 hover:bg-black/20 cursor-pointer"
                                            title="Delete note"
                                        >
                                            <Trash2 size={13} />
                                        </button>
                                        <p className="text-[10px] opacity-60 mt-2.5">
                                            {new Date(note.created_at).toLocaleDateString()}
                                        </p>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </aside>
        </div>,
        document.body
    );
}
