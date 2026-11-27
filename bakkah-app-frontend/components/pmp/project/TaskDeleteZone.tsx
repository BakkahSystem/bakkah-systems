'use client';

import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import ConfirmModal from '@/components/ui/ConfirmModal';

interface Props {
    taskId: string;
    onDelete: (taskId: string) => void;
    onClose: () => void;
}

export default function TaskDeleteZone({ taskId, onDelete, onClose }: Props) {
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    const handleConfirmDelete = () => {
        setShowDeleteConfirm(false);
        onDelete(taskId);
        onClose();
    };

    return (
        <div className="pt-5 border-t border-[#B03052]/25 pb-8">
            <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[#B03052]/10 border border-[#B03052]/30 text-[#F43F5E] hover:bg-[#B03052]/20 rounded-xl text-sm font-bold transition-all cursor-pointer"
            >
                <Trash2 size={15} /> Delete Task
            </button>

            <ConfirmModal
                isOpen={showDeleteConfirm}
                onClose={() => setShowDeleteConfirm(false)}
                onConfirm={handleConfirmDelete}
                title="Delete Task?"
                description="Are you sure you want to delete this task? This action cannot be undone."
                confirmText="Yes, Delete"
                variant="danger"
                icon={<Trash2 size={24} strokeWidth={1.75} />}
            />
        </div>
    );
}