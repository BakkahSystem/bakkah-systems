'use client';

import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';

interface Props {
    taskId: string;
    onDelete: (taskId: string) => void;
    onClose: () => void;
}

export default function TaskDeleteZone({ taskId, onDelete, onClose }: Props) {
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    return (
        <div className="pt-5 border-t border-[#B03052]/25 pb-8">
            {!showDeleteConfirm ? (
                <button
                    onClick={() => setShowDeleteConfirm(true)}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[#B03052]/10 border border-[#B03052]/30 text-[#F43F5E] hover:bg-[#B03052]/20 rounded-xl text-sm font-bold transition-all"
                >
                    <Trash2 size={15} /> Delete Task
                </button>
            ) : (
                <div className="p-4 bg-[#B03052]/15 border border-[#B03052]/35 rounded-2xl animate-fade-in-up">
                    <p className="text-xs font-bold text-rose-200 mb-4 text-center">Are you sure? This action cannot be undone.</p>
                    <div className="flex gap-3">
                        <button
                            onClick={() => setShowDeleteConfirm(false)}
                            className="flex-1 px-4 py-2.5 bg-white/[0.06] text-slate-200 border border-white/[0.1] rounded-xl text-xs font-bold hover:bg-white/[0.1] transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={() => { setShowDeleteConfirm(false); onDelete(taskId); onClose(); }}
                            className="flex-1 px-4 py-2.5 bg-[#B03052] text-white rounded-xl text-xs font-bold hover:bg-[#932643] transition-colors flex items-center justify-center gap-1.5"
                        >
                            <Trash2 size={13} /> Yes, Delete
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}