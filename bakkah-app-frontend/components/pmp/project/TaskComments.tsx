'use client';

import React, { useState, useEffect } from 'react';
import { Send, Loader2, MessageSquare, Trash2, AlertTriangle } from 'lucide-react';
import { PmpService } from '@/services/pmp.service';
import { pmpCache } from '@/lib/pmpCache';

export default function TaskComments({ taskId }: { taskId: string }) {
    const cacheKey = `comments_${taskId}`;
    const cached = pmpCache.get<any[]>(cacheKey);

    const [comments, setComments] = useState<any[]>(cached || []);
    const [newComment, setNewComment] = useState('');
    const [isLoading, setIsLoading] = useState(!cached);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [commentToDelete, setCommentToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        const currentCache = pmpCache.get<any[]>(cacheKey);
        if (currentCache) {
            setComments(currentCache);
            setIsLoading(false);
        } else {
            setIsLoading(true);
        }

        const fetchComments = async () => {
            try {
                const data = await PmpService.getTaskComments(taskId);
                const list = data || [];
                setComments(list);
                pmpCache.set(cacheKey, list);
            } catch (error) {
                console.error("Error fetching comments:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchComments();
    }, [taskId, cacheKey]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newComment.trim()) return;

        setIsSubmitting(true);
        try {
            const addedComment = await PmpService.addComment(taskId, newComment.trim());
            setComments((prev) => {
                const updated = [...prev, addedComment];
                pmpCache.set(cacheKey, updated);
                return updated;
            });
            setNewComment('');
        } catch (error) {
            console.error("Error adding comment:", error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!commentToDelete) return;
        setIsDeleting(true);
        try {
            await PmpService.deleteComment(commentToDelete);
            setComments(prev => {
                const updated = prev.filter(c => c.id !== commentToDelete);
                pmpCache.set(cacheKey, updated);
                return updated;
            });
            setCommentToDelete(null);
        } catch (error) {
            console.error("Error deleting comment:", error);
        } finally {
            setIsDeleting(false);
        }
    };

    const getUserInfo = (comment: any) => {
        const p = comment.profiles || {};
        const name = p.username || p.email || 'System';
        const initials = name.substring(0, 2).toUpperCase();
        const colors = [
            'bg-purple-500/25 text-purple-300',
            'bg-sky-500/25 text-sky-300',
            'bg-emerald-500/25 text-emerald-300',
            'bg-amber-500/25 text-amber-300',
            'bg-rose-500/25 text-rose-300'
        ];
        const color = colors[(comment.user_id?.charCodeAt(0) || 0) % colors.length];
        return { name, initials, color };
    };

    return (
        <div className="pt-6 border-t border-white/[0.08]">
            <div className="flex items-center gap-2 mb-4">
                <MessageSquare size={16} className="text-[#38BDF8]" />
                <h3 className="font-extrabold text-sm text-slate-200">Comments</h3>
            </div>

            <div className="space-y-3.5 mb-5">
                {isLoading ? (
                    <div className="flex justify-center py-4"><Loader2 size={20} className="animate-spin text-[#38BDF8]" /></div>
                ) : comments.length === 0 ? (
                    <p className="text-xs text-slate-500 font-medium text-center py-4">No comments yet. Start the conversation!</p>
                ) : (
                    comments.map((comment) => {
                        const user = getUserInfo(comment);
                        return (
                            <div key={comment.id} className="flex gap-3 animate-fade-in-up group">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${user.color}`}>
                                    {user.initials}
                                </div>
                                <div className="flex-1 bg-[#131C2E]/80 rounded-2xl rounded-tl-none p-3 border border-white/[0.07] relative">
                                    <div className="flex justify-between items-center mb-1">
                                        <span className="text-xs font-bold text-slate-200">{user.name}</span>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[10px] font-bold text-slate-500">
                                                {new Date(comment.created_at).toLocaleString('en-GB', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}
                                            </span>
                                            <button
                                                onClick={() => setCommentToDelete(comment.id)}
                                                className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-[#F43F5E] transition-all p-1"
                                                title="Delete comment"
                                            >
                                                <Trash2 size={12} />
                                            </button>
                                        </div>
                                    </div>
                                    <p className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">{comment.content}</p>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            <form onSubmit={handleSubmit} className="relative">
                <textarea
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Ask a question or post an update..."
                    className="w-full min-h-[80px] p-3 pr-12 bg-[#0B0F1A] border border-white/[0.1] rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/10 transition-all resize-y"
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleSubmit(e);
                        }
                    }}
                />
                <button
                    type="submit"
                    disabled={!newComment.trim() || isSubmitting}
                    className="absolute bottom-3 right-3 p-2 bg-[#1E5A7A] hover:bg-[#2A6B8F] disabled:bg-white/[0.06] disabled:text-slate-500 text-white rounded-lg transition-colors"
                >
                    {isSubmitting ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                </button>
            </form>

            {commentToDelete && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity" onClick={() => setCommentToDelete(null)} />
                    <div className="relative bg-[#131C2E] border border-white/[0.1] rounded-3xl shadow-2xl w-full max-w-sm p-8 text-center animate-fade-in-up z-10">
                        <div className="w-16 h-16 bg-[#B03052]/15 text-[#F43F5E] rounded-2xl flex items-center justify-center mx-auto mb-5 border border-[#B03052]/30">
                            <AlertTriangle size={30} strokeWidth={2.5} />
                        </div>
                        <h3 className="text-xl font-black text-slate-100 mb-2">Delete Comment?</h3>
                        <p className="text-sm text-slate-400 font-medium mb-8">This action cannot be undone.</p>
                        <div className="flex gap-3">
                            <button onClick={() => setCommentToDelete(null)} disabled={isDeleting} className="flex-1 px-4 py-3 bg-white/[0.05] text-slate-300 font-bold rounded-xl hover:bg-white/[0.1]">Cancel</button>
                            <button onClick={handleConfirmDelete} disabled={isDeleting} className="flex-1 px-4 py-3 bg-[#B03052] text-white font-bold rounded-xl hover:bg-[#932643] flex justify-center items-center gap-2">
                                {isDeleting ? <Loader2 size={16} className="animate-spin" /> : 'Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}