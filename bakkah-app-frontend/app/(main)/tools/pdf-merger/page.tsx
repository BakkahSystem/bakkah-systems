'use client';

import React, { useState, useRef, useEffect } from 'react';
import { UploadCloud, FileText, Settings, Loader2, Download, Trash2, ChevronDown, MonitorDown, AlertCircle, Sparkles } from 'lucide-react';
import { usePdfMerger } from '@/hooks/tools/usePdfMerger';

const CustomDropdown = ({
    label,
    options,
    value,
    onChange
}: {
    label: string;
    options: { label: string; value: string }[];
    value: string;
    onChange: (val: string) => void;
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className="relative" ref={dropdownRef}>
            <label className="block text-[11px] font-extrabold text-slate-400 uppercase tracking-widest mb-2">
                {label}
            </label>
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex justify-between items-center p-3.5 bg-[#0B0F1A] border border-white/[0.1] rounded-xl font-bold text-slate-100 hover:border-[#38BDF8]/50 transition-all outline-none focus:ring-2 focus:ring-[#38BDF8]/20 text-sm"
            >
                <span className="truncate">{options.find(o => o.value === value)?.label || value}</span>
                <ChevronDown size={17} className={`text-slate-400 transition-transform duration-200 shrink-0 ${isOpen ? 'rotate-180 text-[#38BDF8]' : ''}`} />
            </button>

            {isOpen && (
                <div className="absolute z-50 w-full mt-2 bg-[#151F33] border border-white/[0.1] rounded-xl shadow-2xl shadow-black/70 overflow-hidden animate-fade-in-up">
                    <div className="max-h-60 overflow-y-auto p-1.5 space-y-1">
                        {options.map((opt) => (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                    onChange(opt.value);
                                    setIsOpen(false);
                                }}
                                className={`w-full text-left px-3 py-2.5 text-sm font-bold transition-all rounded-lg ${
                                    value === opt.value
                                        ? 'bg-[#1E5A7A]/30 text-[#38BDF8]'
                                        : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                                }`}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default function PdfMergerPage() {
    const pdf = usePdfMerger();

    const paperSizeOptions = ['A4', 'Letter', 'A3', 'A2', 'A1', 'A0'].map(s => ({ label: s, value: s }));
    const orientationOptions = [
        { label: 'Portrait (Vertical)', value: 'Portrait' },
        { label: 'Landscape (Horizontal)', value: 'Landscape' }
    ];
    const resizeModeOptions = [
        { label: 'Fit-to-Page (Smart Fit)', value: 'Fit-to-Page' },
        { label: 'Normalize (Stretch to edges)', value: 'Normalize' },
        { label: 'Fast Merge (Keep original)', value: 'Fast Merge' }
    ];

    const formatSize = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

    return (
        <div className="relative min-h-[85vh] bg-[#0B0F1A] py-14 px-4 sm:px-6 overflow-hidden animate-fade-in-up">
            {/* Ambient Glows */}
            <div className="pointer-events-none absolute top-0 left-1/4 w-[500px] h-[260px] bg-[#1E5A7A]/20 blur-[130px] rounded-full" />
            <div className="pointer-events-none absolute bottom-0 right-1/4 w-[400px] h-[260px] bg-[#B03052]/15 blur-[130px] rounded-full" />

            <div className="max-w-5xl mx-auto space-y-10 relative z-10">
                {/* Header */}
                <div className="text-center space-y-5">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#1E5A7A]/20 border border-[#38BDF8]/25 text-[#38BDF8] text-xs font-bold uppercase tracking-widest">
                        <Sparkles size={13} /> Bakkah Smart Utility
                    </div>
                    <div>
                        <h1 className="text-4xl sm:text-5xl font-black text-slate-100 tracking-tight mb-3">
                            PDF Studio <span className="text-[#38BDF8]">Hub</span>
                        </h1>
                        <p className="text-base sm:text-lg text-slate-400 font-medium max-w-2xl mx-auto">
                            Merge, resize, and normalize multiple PDF documents instantly. Powered by Bakkah Systems AI Engine.
                        </p>
                    </div>

                    <div className="flex justify-center pt-1">
                        <a
                            href="/downloads/Bakkah-PDF-Merger.exe"
                            download
                            className="inline-flex items-center gap-2.5 px-6 py-3 bg-[#131C2E] border border-white/[0.1] hover:border-[#38BDF8]/40 text-slate-200 hover:text-[#38BDF8] font-bold text-sm rounded-xl shadow-lg transition-all duration-200 group"
                        >
                            <MonitorDown className="text-slate-400 group-hover:text-[#38BDF8] transition-colors" size={18} strokeWidth={1.75} />
                            Download Desktop App for Windows
                        </a>
                    </div>
                </div>

                {pdf.error && (
                    <div className="p-4 rounded-2xl bg-[#B03052]/15 border border-[#B03052]/35 text-[#F43F5E] text-sm font-bold flex items-center gap-3 animate-fade-in-up">
                        <AlertCircle size={18} />
                        {pdf.error}
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-7">
                    {/* Left Column: Settings */}
                    <div className="bg-[#111827] p-6 rounded-3xl border border-white/[0.08] shadow-xl h-fit space-y-6">
                        <h3 className="font-extrabold text-slate-100 flex items-center gap-2.5 text-base border-b border-white/[0.08] pb-4">
                            <Settings size={18} className="text-[#38BDF8]" strokeWidth={1.75} /> Output Settings
                        </h3>

                        <div className="space-y-5">
                            <CustomDropdown
                                label="Paper Size"
                                options={paperSizeOptions}
                                value={pdf.paperSize}
                                onChange={pdf.setPaperSize}
                            />
                            <CustomDropdown
                                label="Orientation"
                                options={orientationOptions}
                                value={pdf.orientation}
                                onChange={pdf.setOrientation}
                            />
                            <CustomDropdown
                                label="Resize Mode"
                                options={resizeModeOptions}
                                value={pdf.resizeMode}
                                onChange={pdf.setResizeMode}
                            />
                        </div>
                    </div>

                    {/* Right Column: Uploader & List */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Drag & Drop Area */}
                        <div
                            onClick={() => pdf.fileInputRef.current?.click()}
                            onDragOver={pdf.handleDragOver}
                            onDragLeave={pdf.handleDragLeave}
                            onDrop={pdf.handleDrop}
                            className={`rounded-3xl p-10 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200 border-2 border-dashed group ${
                                pdf.isDragging
                                    ? 'bg-[#1E5A7A]/20 border-[#38BDF8] scale-[1.01] shadow-[0_0_30px_rgba(56,189,248,0.18)]'
                                    : 'bg-[#111827] border-white/[0.12] hover:bg-[#131C2E] hover:border-[#38BDF8]/50'
                            }`}
                        >
                            <div className="w-16 h-16 bg-[#1E5A7A]/25 border border-[#38BDF8]/25 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                                <UploadCloud className="text-[#38BDF8] w-8 h-8" strokeWidth={1.75} />
                            </div>
                            <h4 className="text-lg font-extrabold text-slate-100 mb-1.5">
                                {pdf.isDragging ? 'Drop your PDFs here' : 'Click or Drag PDFs here'}
                            </h4>
                            <p className="text-xs font-medium text-slate-400">
                                You can select or drop multiple PDF files at once.
                            </p>
                            <input
                                type="file"
                                multiple
                                accept=".pdf"
                                className="hidden"
                                ref={pdf.fileInputRef}
                                onChange={pdf.handleFileSelect}
                            />
                        </div>

                        {/* File List */}
                        {pdf.files.length > 0 && (
                            <div className="bg-[#111827] p-6 rounded-3xl border border-white/[0.08] shadow-xl animate-fade-in-up">
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="font-extrabold text-slate-100 text-sm flex items-center gap-2">
                                        Selected Files
                                        <span className="bg-[#1E5A7A]/30 text-[#38BDF8] border border-[#38BDF8]/25 text-xs px-2.5 py-0.5 rounded-full">
                                            {pdf.files.length}
                                        </span>
                                    </h3>
                                    <button
                                        onClick={pdf.clearFiles}
                                        className="text-xs font-bold text-slate-400 hover:text-[#F43F5E] transition-colors"
                                    >
                                        Clear all
                                    </button>
                                </div>

                                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                                    {pdf.files.map((file, idx) => (
                                        <div
                                            key={`${file.name}-${idx}`}
                                            className="flex items-center justify-between p-3.5 bg-[#0B0F1A]/80 rounded-xl border border-white/[0.06] hover:border-white/[0.12] transition-colors"
                                        >
                                            <div className="flex items-center gap-3 overflow-hidden">
                                                <div className="p-2 bg-[#B03052]/15 border border-[#B03052]/25 rounded-lg shrink-0">
                                                    <FileText className="text-[#F43F5E]" size={18} strokeWidth={1.75} />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="font-bold text-sm text-slate-200 truncate">{file.name}</p>
                                                    <p className="text-[11px] font-medium text-slate-500">{formatSize(file.size)}</p>
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => pdf.removeFile(idx)}
                                                className="text-slate-500 hover:text-[#F43F5E] p-2 hover:bg-[#B03052]/15 rounded-lg transition-colors shrink-0"
                                            >
                                                <Trash2 size={16} strokeWidth={1.75} />
                                            </button>
                                        </div>
                                    ))}
                                </div>

                                <button
                                    onClick={pdf.handleMerge}
                                    disabled={pdf.isProcessing}
                                    className="w-full mt-6 py-4 bg-gradient-to-r from-[#1E5A7A] to-[#2B7A9F] hover:brightness-110 text-white font-extrabold text-base rounded-xl flex items-center justify-center gap-3 shadow-lg shadow-[#1E5A7A]/30 transition-all disabled:opacity-60"
                                >
                                    {pdf.isProcessing ? <Loader2 className="animate-spin" size={20} /> : <Download size={20} strokeWidth={2} />}
                                    {pdf.isProcessing ? 'Processing & Merging...' : 'Merge & Download PDF'}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}