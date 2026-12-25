'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
    X,
    FileSpreadsheet,
    UploadCloud,
    CheckCircle2,
    AlertTriangle,
    Loader2,
    Sparkles,
    FolderKanban,
    Folder,
    Layers,
    ArrowRight,
} from 'lucide-react';
import {
    AutoCreateExcelResult,
    excelImportService,
} from '@/services/excel-import.service';

interface AutoCreateFromExcelModalProps {
    isOpen: boolean;
    onClose: () => void;
    onCreated?: (result: AutoCreateExcelResult) => void;
}

export default function AutoCreateFromExcelModal({
    isOpen,
    onClose,
    onCreated,
}: AutoCreateFromExcelModalProps) {
    const router = useRouter();
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [mounted, setMounted] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [isImporting, setIsImporting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<AutoCreateExcelResult | null>(null);

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!isOpen || !mounted) return null;

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] || null;
        setError(null);
        setResult(null);
        setSelectedFile(file);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedFile || isImporting) return;

        setIsImporting(true);
        setError(null);
        try {
            const res = await excelImportService.autoCreateFromExcel(selectedFile);
            setResult(res);
            onCreated?.(res);
        } catch (err: any) {
            setError(err?.message || 'Failed to import Excel file.');
        } finally {
            setIsImporting(false);
        }
    };

    const handleClose = () => {
        if (isImporting) return;
        setSelectedFile(null);
        setError(null);
        setResult(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        onClose();
    };

    const handleOpenProject = () => {
        if (!result?.project_id) return;
        const pid = result.project_id;
        handleClose();
        router.push(`/pmp/projects/${pid}`);
    };

    return createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6">
            <div
                className="fixed inset-0 bg-[#050811]/80 backdrop-blur-md"
                onClick={handleClose}
            />

            <div className="relative z-10 w-full max-w-lg max-h-[calc(100vh-2.5rem)] overflow-y-auto rounded-3xl bg-[#0D1321] border border-white/[0.1] shadow-[0_24px_80px_rgba(0,0,0,0.65)] p-6 sm:p-7 space-y-5 animate-fade-in-up">
                {/* Header */}
                <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#1E5A7A] to-[#38BDF8] flex items-center justify-center text-white shadow-lg shadow-[#38BDF8]/20 shrink-0">
                            <FileSpreadsheet size={22} />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="text-base sm:text-lg font-black text-slate-100">
                                    Auto-Create from Excel (AI)
                                </h3>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/25">
                                    <Sparkles size={10} />
                                    Groq
                                </span>
                            </div>
                            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                                Upload any WBS/schedule sheet — no fixed template needed. AI detects columns and creates the Workspace, Folder, Project, Tasks & Subtasks automatically.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleClose}
                        disabled={isImporting}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Upload Form */}
                <form onSubmit={handleSubmit} className="space-y-4">
                    {!result && (
                        <div
                            onClick={() => !isImporting && fileInputRef.current?.click()}
                            className="cursor-pointer rounded-2xl border-2 border-dashed border-white/[0.12] hover:border-[#38BDF8]/60 bg-[#090E1A]/80 p-7 text-center transition-all group"
                        >
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".xlsx,.csv"
                                onChange={handleFileChange}
                                className="hidden"
                                disabled={isImporting}
                            />

                            <div className="w-12 h-12 rounded-2xl bg-[#38BDF8]/10 text-[#38BDF8] flex items-center justify-center mx-auto mb-3 group-hover:scale-105 transition-transform">
                                <UploadCloud size={26} />
                            </div>

                            {selectedFile ? (
                                <div className="space-y-1">
                                    <p className="text-sm font-bold text-slate-100 truncate">
                                        {selectedFile.name}
                                    </p>
                                    <p className="text-[11px] text-slate-400">
                                        {(selectedFile.size / 1024).toFixed(1)} KB · Click to change file
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-1">
                                    <p className="text-sm font-bold text-slate-200">
                                        Choose an <span className="text-[#38BDF8]">.xlsx</span> or <span className="text-[#38BDF8]">.csv</span> file
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                        Any column layout supported · Max 10 MB
                                    </p>
                                </div>
                            )}
                        </div>
                    )}

                    {error && (
                        <div className="flex items-start gap-2.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 p-3.5 text-xs text-rose-200">
                            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-rose-400" />
                            <span>{error}</span>
                        </div>
                    )}

                    {result && (
                        <div className="rounded-2xl bg-emerald-500/[0.08] border border-emerald-500/30 p-5 space-y-4">
                            <div className="flex items-center gap-2 text-sm font-black text-emerald-300">
                                <CheckCircle2 size={18} />
                                Workspace & Project Created Successfully
                            </div>

                            <div className="space-y-2 text-xs">
                                <div className="flex items-center justify-between gap-2 bg-[#090E1A]/80 border border-white/[0.06] rounded-xl px-3.5 py-2.5">
                                    <span className="inline-flex items-center gap-2 text-slate-400">
                                        <Layers size={14} className="text-[#38BDF8]" />
                                        Workspace
                                    </span>
                                    <span className="font-bold text-slate-100 truncate">
                                        {result.space_name}
                                        <span className="ml-2 text-[10px] font-bold text-emerald-400">
                                            {result.space_created ? '(new)' : '(existing)'}
                                        </span>
                                    </span>
                                </div>

                                {result.folder_name && (
                                    <div className="flex items-center justify-between gap-2 bg-[#090E1A]/80 border border-white/[0.06] rounded-xl px-3.5 py-2.5">
                                        <span className="inline-flex items-center gap-2 text-slate-400">
                                            <Folder size={14} className="text-[#38BDF8]" />
                                            Folder
                                        </span>
                                        <span className="font-bold text-slate-100 truncate">
                                            {result.folder_name}
                                            <span className="ml-2 text-[10px] font-bold text-emerald-400">
                                                {result.folder_created ? '(new)' : '(existing)'}
                                            </span>
                                        </span>
                                    </div>
                                )}

                                <div className="flex items-center justify-between gap-2 bg-[#090E1A]/80 border border-white/[0.06] rounded-xl px-3.5 py-2.5">
                                    <span className="inline-flex items-center gap-2 text-slate-400">
                                        <FolderKanban size={14} className="text-[#38BDF8]" />
                                        Project
                                    </span>
                                    <span className="font-bold text-slate-100 truncate">
                                        {result.project_name}
                                    </span>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2.5 text-center">
                                <div className="bg-[#090E1A]/80 rounded-xl p-2.5 border border-white/[0.05]">
                                    <div className="text-lg font-black text-slate-100 tabular-nums">
                                        {result.created_tasks_count}
                                    </div>
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                        Tasks Created
                                    </div>
                                </div>
                                <div className="bg-[#090E1A]/80 rounded-xl p-2.5 border border-white/[0.05]">
                                    <div className="text-lg font-black text-[#38BDF8] tabular-nums">
                                        {result.linked_parents_count}
                                    </div>
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                        Subtask Links
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="flex items-center justify-end gap-2.5 pt-1">
                        <button
                            type="button"
                            onClick={handleClose}
                            disabled={isImporting}
                            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-300 bg-white/[0.06] hover:bg-white/[0.1] transition-colors disabled:opacity-50 cursor-pointer"
                        >
                            {result ? 'Close' : 'Cancel'}
                        </button>

                        {result ? (
                            <button
                                type="button"
                                onClick={handleOpenProject}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black text-slate-950 bg-gradient-to-r from-[#38BDF8] to-[#22D3EE] hover:brightness-110 transition-all cursor-pointer"
                            >
                                Open Project
                                <ArrowRight size={15} />
                            </button>
                        ) : (
                            <button
                                type="submit"
                                disabled={!selectedFile || isImporting}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black text-slate-950 bg-gradient-to-r from-[#1E5A7A] to-[#38BDF8] hover:brightness-110 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                            >
                                {isImporting ? (
                                    <>
                                        <Loader2 size={15} className="animate-spin" />
                                        Analyzing & Creating...
                                    </>
                                ) : (
                                    <>
                                        <Sparkles size={15} />
                                        Auto-Create Project
                                    </>
                                )}
                            </button>
                        )}
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
}
