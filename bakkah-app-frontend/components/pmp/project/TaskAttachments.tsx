'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Paperclip, Loader2, FileText, Image as ImageIcon, Download, Plus, Trash2, AlertTriangle } from 'lucide-react';
import { PmpService } from '@/services/pmp.service';
import { pmpCache } from '@/lib/pmpCache';

interface Attachment {
    id: string;
    file_name: string;
    file_url: string;
    file_size: number;
    created_at: string;
}

export default function TaskAttachments({ taskId }: { taskId: string }) {
    const cacheKey = `attachments_${taskId}`;
    const cached = pmpCache.get<Attachment[]>(cacheKey);

    const [attachments, setAttachments] = useState<Attachment[]>(cached || []);
    const [isLoading, setIsLoading] = useState(!cached);
    const [isUploading, setIsUploading] = useState(false);

    const [attachmentToDelete, setAttachmentToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const currentCache = pmpCache.get<Attachment[]>(cacheKey);
        if (currentCache) {
            setAttachments(currentCache);
            setIsLoading(false);
        } else {
            setIsLoading(true);
        }

        const fetchAttachments = async () => {
            try {
                const data = await PmpService.getTaskAttachments(taskId);
                const list = data || [];
                setAttachments(list);
                pmpCache.set(cacheKey, list);
            } catch (error) {
                console.error("Error fetching attachments:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchAttachments();
    }, [taskId, cacheKey]);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploading(true);
        try {
            const newAttachment = await PmpService.uploadAttachment(taskId, file);
            setAttachments(prev => {
                const updated = [...prev, newAttachment];
                pmpCache.set(cacheKey, updated);
                return updated;
            });
        } catch (error) {
            console.error("Error uploading file:", error);
        } finally {
            setIsUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleConfirmDelete = async () => {
        if (!attachmentToDelete) return;

        setIsDeleting(true);
        try {
            await PmpService.deleteAttachment(attachmentToDelete);
            setAttachments(prev => {
                const updated = prev.filter(att => att.id !== attachmentToDelete);
                pmpCache.set(cacheKey, updated);
                return updated;
            });
            setAttachmentToDelete(null);
        } catch (error) {
            console.error("Error deleting attachment:", error);
        } finally {
            setIsDeleting(false);
        }
    };

    const formatFileSize = (bytes: number) => {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    const getFileIcon = (fileName: string) => {
        const ext = fileName.split('.').pop()?.toLowerCase();
        if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext || '')) {
            return <ImageIcon size={18} className="text-[#38BDF8]" />;
        }
        return <FileText size={18} className="text-slate-400" />;
    };

    return (
        <div className="pt-6 border-t border-white/[0.08]">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <Paperclip size={16} className="text-[#38BDF8]" />
                    <h3 className="font-extrabold text-sm text-slate-200">Attachments</h3>
                </div>

                <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="flex items-center gap-1.5 text-xs font-bold text-[#38BDF8] bg-[#1E5A7A]/25 border border-[#38BDF8]/25 hover:bg-[#1E5A7A]/40 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
                >
                    {isUploading ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                    Add File
                </button>
                <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
            </div>

            <div className="space-y-2.5">
                {isLoading ? (
                    <div className="flex justify-center py-4"><Loader2 size={20} className="animate-spin text-[#38BDF8]" /></div>
                ) : attachments.length === 0 ? (
                    <p className="text-xs text-slate-500 font-medium text-center py-4">No attachments yet.</p>
                ) : (
                    attachments.map(att => (
                        <div key={att.id} className="flex items-center justify-between p-3 bg-[#131C2E]/70 border border-white/[0.07] rounded-xl hover:bg-[#131C2E] transition-colors group animate-fade-in-up">
                            <div className="flex items-center gap-3 overflow-hidden">
                                <div className="p-2 bg-[#0B0F1A] border border-white/[0.06] rounded-lg shrink-0">
                                    {getFileIcon(att.file_name)}
                                </div>
                                <div className="truncate">
                                    <p className="text-xs font-bold text-slate-200 truncate">{att.file_name}</p>
                                    <p className="text-[10px] font-bold text-slate-500">{formatFileSize(att.file_size)} • {new Date(att.created_at).toLocaleDateString()}</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-1">
                                <a
                                    href={att.file_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-2 text-slate-400 hover:text-[#38BDF8] hover:bg-white/[0.06] rounded-lg transition-colors"
                                >
                                    <Download size={15} />
                                </a>
                                <button
                                    onClick={() => setAttachmentToDelete(att.id)}
                                    className="p-2 text-slate-400 hover:text-[#F43F5E] hover:bg-[#B03052]/15 rounded-lg transition-colors"
                                >
                                    <Trash2 size={15} />
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {attachmentToDelete && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity" onClick={() => setAttachmentToDelete(null)} />
                    <div className="relative bg-[#131C2E] border border-white/[0.1] rounded-3xl shadow-2xl w-full max-w-sm p-8 text-center animate-fade-in-up z-10">
                        <div className="w-16 h-16 bg-[#B03052]/15 text-[#F43F5E] rounded-2xl flex items-center justify-center mx-auto mb-5 border border-[#B03052]/30">
                            <AlertTriangle size={30} strokeWidth={2.5} />
                        </div>
                        <h3 className="text-xl font-black text-slate-100 mb-2">Delete File?</h3>
                        <p className="text-sm text-slate-400 font-medium mb-8 leading-relaxed">
                            Are you sure you want to delete this attachment? This action cannot be undone.
                        </p>
                        <div className="flex gap-3">
                            <button onClick={() => setAttachmentToDelete(null)} disabled={isDeleting} className="flex-1 px-4 py-3 bg-white/[0.05] text-slate-300 font-bold rounded-xl hover:bg-white/[0.1] transition-colors border border-white/[0.08]">
                                Cancel
                            </button>
                            <button onClick={handleConfirmDelete} disabled={isDeleting} className="flex-1 px-4 py-3 bg-[#B03052] text-white font-bold rounded-xl hover:bg-[#932643] transition-colors flex items-center justify-center gap-2">
                                {isDeleting ? <Loader2 size={16} className="animate-spin" /> : 'Yes, Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}