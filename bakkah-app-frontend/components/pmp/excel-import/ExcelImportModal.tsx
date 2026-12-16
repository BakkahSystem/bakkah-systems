'use client';

import React, { useRef, useState } from 'react';
import {
    X,
    FileSpreadsheet,
    UploadCloud,
    CheckCircle2,
    AlertTriangle,
    Loader2,
} from 'lucide-react';
import { useExcelImport } from '@/hooks/pmp/useExcelImport';

interface ExcelImportModalProps {
    isOpen: boolean;
    onClose: () => void;
    projectId?: string;
    onImported?: () => Promise<void> | void;
}

export default function ExcelImportModal({
    isOpen,
    onClose,
    projectId,
    onImported,
}: ExcelImportModalProps) {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);

    const { isImporting, error, result, importFile, resetImportState } =
        useExcelImport({
            projectId,
            onSuccess: onImported,
        });

    if (!isOpen) return null;

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] || null;
        resetImportState();
        setSelectedFile(file);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedFile || isImporting) return;
        try {
            await importFile(selectedFile);
        } catch {
            // error state is already handled in hook
        }
    };

    const handleClose = () => {
        if (isImporting) return;
        setSelectedFile(null);
        resetImportState();
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
        onClose();
    };

    return (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <div
                className="fixed inset-0 bg-black/75 backdrop-blur-sm"
                onClick={handleClose}
            />

            <div className="relative z-10 w-full max-w-lg rounded-3xl bg-[#111827] border border-white/[0.1] shadow-2xl p-6 sm:p-7 space-y-5 animate-fade-in-up">
                {/* Header */}
                <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-[#38BDF8]/15 border border-[#38BDF8]/30 flex items-center justify-center text-[#38BDF8]">
                            <FileSpreadsheet size={22} />
                        </div>
                        <div>
                            <h3 className="text-lg font-black text-slate-100">
                                Import Tasks from Excel / CSV
                            </h3>
                            <p className="text-xs text-slate-400">
                                Automatically extract hierarchy, tasks, subtasks, dates, and milestones into this project.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleClose}
                        disabled={isImporting}
                        className="p-2 rounded-xl text-slate-400 hover:text-slate-100 hover:bg-white/[0.06] transition-colors disabled:opacity-50"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Upload Form */}
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div
                        onClick={() => !isImporting && fileInputRef.current?.click()}
                        className="cursor-pointer rounded-2xl border-2 border-dashed border-white/[0.12] hover:border-[#38BDF8]/60 bg-[#0B0F1A]/80 p-6 text-center transition-colors"
                    >
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".xlsx,.csv"
                            onChange={handleFileChange}
                            className="hidden"
                            disabled={isImporting}
                        />

                        <UploadCloud
                            size={28}
                            className="mx-auto mb-2 text-[#38BDF8]"
                        />

                        {selectedFile ? (
                            <div className="space-y-1">
                                <p className="text-sm font-bold text-slate-100 truncate">
                                    {selectedFile.name}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                    {(selectedFile.size / 1024).toFixed(1)} KB • Click to change file
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-1">
                                <p className="text-sm font-bold text-slate-200">
                                    Click to choose an <span className="text-[#38BDF8]">.xlsx</span> or <span className="text-[#38BDF8]">.csv</span> file
                                </p>
                                <p className="text-[11px] text-slate-500">
                                    Max file size: 10 MB
                                </p>
                            </div>
                        )}
                    </div>

                    {error && (
                        <div className="flex items-start gap-2.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 p-3.5 text-xs text-rose-300">
                            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-rose-400" />
                            <span>{error}</span>
                        </div>
                    )}

                    {result && (
                        <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 space-y-3">
                            <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-300">
                                <CheckCircle2 size={17} />
                                Imported {result.created_tasks_count} of {result.total_extracted_tasks} extracted task(s)
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-xs text-slate-300">
                                <div className="bg-[#0B0F1A]/70 rounded-xl px-3 py-2">
                                    Hierarchy Links: <span className="font-bold text-slate-100">{result.linked_parents_count}</span>
                                </div>
                                <div className="bg-[#0B0F1A]/70 rounded-xl px-3 py-2">
                                    Dependencies: <span className="font-bold text-slate-100">{result.linked_dependencies_count}</span>
                                </div>
                            </div>

                            {Array.isArray(result.warnings) && result.warnings.length > 0 && (
                                <div className="max-h-36 overflow-y-auto space-y-1.5 pt-2 border-t border-white/[0.08]">
                                    <div className="text-[11px] font-bold text-amber-300">
                                        Warnings ({result.warnings.length}):
                                    </div>
                                    {result.warnings.map((w, i) => (
                                        <div
                                            key={i}
                                            className="text-[11px] text-amber-200/90 bg-amber-500/10 rounded-lg px-2.5 py-1.5"
                                        >
                                            {w.row_number ? `[Row ${w.row_number}] ` : ''}
                                            {w.message}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    <div className="flex items-center justify-end gap-2.5 pt-2">
                        <button
                            type="button"
                            onClick={handleClose}
                            disabled={isImporting}
                            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-300 bg-white/[0.06] hover:bg-white/[0.1] transition-colors disabled:opacity-50"
                        >
                            {result ? 'Close' : 'Cancel'}
                        </button>

                        {!result && (
                            <button
                                type="submit"
                                disabled={!selectedFile || isImporting}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold text-slate-950 bg-[#38BDF8] hover:bg-[#7DD3FC] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                {isImporting ? (
                                    <>
                                        <Loader2 size={15} className="animate-spin" />
                                        Importing...
                                    </>
                                ) : (
                                    <>
                                        <UploadCloud size={15} />
                                        Import Tasks
                                    </>
                                )}
                            </button>
                        )}
                    </div>
                </form>
            </div>
        </div>
    );
}