'use client';

import React, { useState, useEffect } from 'react';
import { AlignLeft, Save, Loader2 } from 'lucide-react';

interface Props {
    taskId: string;
    initialDescription: string | null;
    onUpdate: (taskId: string, field: string, value: any) => Promise<void>;
}

export default function TaskDescription({ taskId, initialDescription, onUpdate }: Props) {
    const [description, setDescription] = useState(initialDescription || '');
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        setDescription(initialDescription || '');
    }, [initialDescription]);

    const handleSaveDescription = async () => {
        if (description === initialDescription) return;
        setIsSaving(true);
        try {
            await onUpdate(taskId, 'description', description);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div>
            <div className="flex items-center gap-2 mb-3">
                <AlignLeft size={16} className="text-[#38BDF8]" />
                <h3 className="font-extrabold text-sm text-slate-200">Description</h3>
            </div>
            <div className="relative">
                <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Add a more detailed description..."
                    className="w-full min-h-[150px] p-4 bg-[#131C2E]/70 border border-white/[0.08] rounded-2xl text-sm text-slate-200 placeholder-slate-500 focus:bg-[#131C2E] focus:outline-none focus:ring-4 focus:ring-[#38BDF8]/10 focus:border-[#38BDF8]/50 transition-all resize-y"
                />
                <button
                    onClick={handleSaveDescription}
                    disabled={isSaving || description === initialDescription}
                    className="absolute bottom-4 right-4 bg-[#1E5A7A] hover:bg-[#2A6B8F] disabled:bg-white/[0.06] disabled:text-slate-500 disabled:cursor-not-allowed text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-sm transition-all flex items-center gap-1.5"
                >
                    {isSaving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Save
                </button>
            </div>
        </div>
    );
}