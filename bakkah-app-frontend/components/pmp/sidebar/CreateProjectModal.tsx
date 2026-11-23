'use client';

import React, { useState } from 'react';
import { X, Briefcase } from 'lucide-react';
import { PmpService } from '@/services/pmp.service';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    spaceId: string;
    folderId?: string | null;
    onProjectCreated: () => void;
}

export default function CreateProjectModal({ isOpen, onClose, spaceId, folderId, onProjectCreated }: Props) {
    const [name, setName] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!name.trim()) return setError('Project name is required');

        setIsLoading(true); setError('');
        try {
            await PmpService.createProject({ name, space_id: spaceId, folder_id: folderId });
            setName('');
            onProjectCreated();
            onClose();
        } catch (err: any) {
            setError(err.message || 'Something went wrong');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity" onClick={onClose} />
            <div className="relative bg-[#131C2E] border border-white/[0.1] rounded-3xl shadow-2xl w-full max-w-md p-8 animate-fade-in-up z-10">
                <button onClick={onClose} className="absolute top-6 right-6 text-slate-400 hover:text-[#F43F5E] p-1.5 rounded-lg hover:bg-[#B03052]/15 transition-colors">
                    <X size={18} strokeWidth={2.5} />
                </button>

                <div className="flex items-center gap-4 mb-8">
                    <div className="w-12 h-12 bg-emerald-500/15 border border-emerald-500/25 text-emerald-400 rounded-2xl flex items-center justify-center">
                        <Briefcase size={22} strokeWidth={2.5} />
                    </div>
                    <div>
                        <h2 className="text-xl font-extrabold text-slate-100">New Project</h2>
                        <p className="text-xs text-slate-400 font-medium mt-0.5">Add a new project to this {folderId ? 'folder' : 'workspace'}.</p>
                    </div>
                </div>

                {error && <div className="mb-6 p-3 bg-[#B03052]/15 text-[#F43F5E] text-xs font-bold rounded-xl border border-[#B03052]/30">{error}</div>}

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <label className="block text-xs font-bold text-slate-300 mb-2">Project Name</label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Website Redesign..."
                            className="w-full border border-white/[0.1] bg-[#0B0F1A] rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#38BDF8] focus:ring-4 focus:ring-[#38BDF8]/10 transition-all font-medium"
                            autoFocus
                        />
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-4">
                        <button type="button" onClick={onClose} className="px-5 py-2.5 text-sm font-bold text-slate-400 hover:text-slate-100 transition-colors">Cancel</button>
                        <button type="submit" disabled={isLoading} className="px-6 py-2.5 text-sm font-bold text-white bg-gradient-to-r from-[#1E5A7A] to-[#2A6B8F] rounded-xl shadow-lg hover:brightness-110 transition-all disabled:opacity-70 flex items-center justify-center min-w-[120px]">
                            {isLoading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Create Project'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}