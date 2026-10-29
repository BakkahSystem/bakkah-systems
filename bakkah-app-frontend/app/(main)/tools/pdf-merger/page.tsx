'use client';

import React, { useState, useRef, useEffect } from 'react';
import { UploadCloud, FileText, Settings, Loader2, Download, Trash2, ChevronDown, MonitorDown } from 'lucide-react';
import { BASE_API_URL } from '@/constants/site';

// 🌟 مكون Custom Dropdown شيك جداً بدل الـ Select العادي بتاع المتصفح
const CustomDropdown = ({ label, options, value, onChange }: { label: string, options: { label: string, value: string }[], value: string, onChange: (val: string) => void }) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <div className="relative" ref={dropdownRef}>
            <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">{label}</label>
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex justify-between items-center p-3.5 bg-gray-50 border border-gray-200 rounded-xl font-bold text-[#1F2937] hover:bg-white hover:border-[#1E5A7A] transition-all outline-none focus:ring-2 focus:ring-[#1E5A7A]/10 text-sm"
            >
                <span className="truncate">{options.find(o => o.value === value)?.label || value}</span>
                <ChevronDown size={18} className={`text-gray-400 transition-transform duration-300 flex-shrink-0 ${isOpen ? 'rotate-180 text-[#1E5A7A]' : ''}`} />
            </button>

            {isOpen && (
                <div className="absolute z-50 w-full mt-2 bg-white border border-gray-100 rounded-xl shadow-xl overflow-hidden animate-fade-in-up">
                    <div className="max-h-60 overflow-y-auto p-1.5 space-y-1">
                        {options.map((opt) => (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                    onChange(opt.value);
                                    setIsOpen(false);
                                }}
                                className={`w-full text-left px-3 py-2.5 text-sm font-bold transition-all rounded-lg ${value === opt.value ? 'bg-blue-50 text-[#1E5A7A]' : 'text-gray-600 hover:bg-gray-50 hover:text-[#1E5A7A]'}`}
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
    const [files, setFiles] = useState<File[]>([]);
    const [isProcessing, setIsProcessing] = useState(false);

    // States for Settings
    const [paperSize, setPaperSize] = useState('A4');
    const [orientation, setOrientation] = useState('Portrait');
    const [resizeMode, setResizeMode] = useState('Fit-to-Page');

    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            const selectedFiles = Array.from(e.target.files).filter(f => f.type === 'application/pdf');
            setFiles(prev => [...prev, ...selectedFiles]);
        }
    };

    const removeFile = (index: number) => {
        setFiles(files.filter((_, i) => i !== index));
    };

    const handleMerge = async () => {
        if (files.length === 0) return;
        setIsProcessing(true);

        const formData = new FormData();
        files.forEach(file => formData.append('files', file));
        formData.append('paper_size', paperSize);
        formData.append('orientation', orientation);
        formData.append('mode', resizeMode);

        try {
            const response = await fetch(`${BASE_API_URL}/tools/pdf-merge`, {
                method: 'POST',
                body: formData,
            });

            if (!response.ok) throw new Error('Failed to merge PDFs');

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'Bakkah_Merged_Report.pdf';
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);

        } catch (error) {
            alert('Error processing PDFs. Please try again.');
            console.error(error);
        } finally {
            setIsProcessing(false);
        }
    };

    // خيارات القوائم المنسدلة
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

    return (
        <div className="min-h-[80vh] bg-[#F8FAFC] py-12 px-4 sm:px-6 animate-fade-in-up">
            <div className="max-w-5xl mx-auto space-y-8">

                {/* Header */}
                <div className="text-center space-y-6 mb-10">
                    <div>
                        <h1 className="text-4xl sm:text-5xl font-black text-[#1F2937] mb-4">PDF Studio Hub</h1>
                        <p className="text-lg text-gray-500 font-medium max-w-2xl mx-auto">Merge, resize, and normalize multiple PDF documents instantly. Powered by Bakkah Systems AI Engine.</p>
                    </div>

                    {/* 🌟 زرار تحميل نسخة الديسكتوب */}
                    <div className="flex justify-center">
                        <a
                            href="/downloads/Bakkah-PDF-Merger.exe"
                            download
                            className="inline-flex items-center gap-2 px-6 py-3 bg-white border border-gray-200 hover:border-[#1E5A7A] text-[#1F2937] hover:text-[#1E5A7A] font-bold rounded-xl shadow-sm hover:shadow-md transition-all duration-300 group"
                        >
                            <MonitorDown className="text-gray-400 group-hover:text-[#1E5A7A] transition-colors" size={20} />
                            Download Desktop App for Windows
                        </a>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

                    {/* Left Column: Settings */}
                    <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm h-fit space-y-6">
                        <h3 className="font-black text-[#1E5A7A] flex items-center gap-2 text-lg border-b border-gray-100 pb-4">
                            <Settings size={20} /> Output Settings
                        </h3>

                        <div className="space-y-5">
                            <CustomDropdown
                                label="Paper Size"
                                options={paperSizeOptions}
                                value={paperSize}
                                onChange={setPaperSize}
                            />

                            <CustomDropdown
                                label="Orientation"
                                options={orientationOptions}
                                value={orientation}
                                onChange={setOrientation}
                            />

                            <CustomDropdown
                                label="Resize Mode"
                                options={resizeModeOptions}
                                value={resizeMode}
                                onChange={setResizeMode}
                            />
                        </div>
                    </div>

                    {/* Right Column: Uploader & List */}
                    <div className="lg:col-span-2 space-y-6">

                        {/* Drag & Drop Area */}
                        <div
                            onClick={() => fileInputRef.current?.click()}
                            className="bg-white border-2 border-dashed border-[#1E5A7A]/30 rounded-3xl p-10 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-blue-50/50 hover:border-[#1E5A7A] transition-all duration-300 group"
                        >
                            <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
                                <UploadCloud className="text-[#1E5A7A] w-8 h-8" />
                            </div>
                            <h4 className="text-xl font-black text-[#1F2937] mb-2">Click or Drag PDFs here</h4>
                            <p className="text-sm font-medium text-gray-400">You can select multiple files at once.</p>
                            <input type="file" multiple accept=".pdf" className="hidden" ref={fileInputRef} onChange={handleFileSelect} />
                        </div>

                        {/* File List */}
                        {files.length > 0 && (
                            <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm animate-fade-in-up">
                                <h3 className="font-black text-[#1F2937] mb-4 flex items-center justify-between">
                                    Selected Files
                                    <span className="bg-blue-50 text-[#1E5A7A] text-xs px-3 py-1 rounded-full">{files.length}</span>
                                </h3>
                                <div className="space-y-3 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                                    {files.map((file, idx) => (
                                        <div key={idx} className="flex items-center justify-between p-3.5 bg-gray-50 rounded-xl border border-gray-100 hover:border-gray-200 transition-colors">
                                            <div className="flex items-center gap-3 overflow-hidden">
                                                <div className="p-2 bg-white rounded-lg shadow-sm">
                                                    <FileText className="text-[#B03052] flex-shrink-0" size={20} />
                                                </div>
                                                <span className="font-bold text-sm text-gray-700 truncate">{file.name}</span>
                                            </div>
                                            <button onClick={() => removeFile(idx)} className="text-gray-400 hover:text-red-500 p-2 hover:bg-red-50 rounded-lg transition-colors">
                                                <Trash2 size={18} />
                                            </button>
                                        </div>
                                    ))}
                                </div>

                                <button
                                    onClick={handleMerge}
                                    disabled={isProcessing}
                                    className="w-full mt-6 py-4 bg-[#1E5A7A] text-white font-black text-lg rounded-xl flex items-center justify-center gap-3 shadow-lg hover:bg-[#154560] hover:-translate-y-1 transition-all duration-300 disabled:opacity-70 disabled:hover:translate-y-0"
                                >
                                    {isProcessing ? <Loader2 className="animate-spin" size={24} /> : <Download size={24} />}
                                    {isProcessing ? 'Processing & Merging...' : 'Merge & Download PDF'}
                                </button>
                            </div>
                        )}
                    </div>

                </div>
            </div>
        </div>
    );
}