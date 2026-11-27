'use client';

import { useState, useRef } from 'react';
import { BASE_API_URL } from '@/constants/site';

export function usePdfMerger() {
    const [files, setFiles] = useState<File[]>([]);
    const [isProcessing, setIsProcessing] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [paperSize, setPaperSize] = useState('A4');
    const [orientation, setOrientation] = useState('Portrait');
    const [resizeMode, setResizeMode] = useState('Fit-to-Page');

    const fileInputRef = useRef<HTMLInputElement>(null);

    const addPdfFiles = (incoming: FileList | File[]) => {
        setError(null);
        const validPdfs = Array.from(incoming).filter(f => f.type === 'application/pdf');
        if (validPdfs.length === 0) {
            setError('Please select valid PDF files only.');
            return;
        }
        setFiles(prev => [...prev, ...validPdfs]);
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            addPdfFiles(e.target.files);
            e.target.value = '';
        }
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files) {
            addPdfFiles(e.dataTransfer.files);
        }
    };

    const removeFile = (index: number) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
    };

    const clearFiles = () => {
        setFiles([]);
        setError(null);
    };

    const handleMerge = async () => {
        if (files.length === 0) return;
        setIsProcessing(true);
        setError(null);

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
            a.remove();
            window.URL.revokeObjectURL(url);
        } catch (err) {
            setError('Error processing PDFs. Please try again.');
            console.error(err);
        } finally {
            setIsProcessing(false);
        }
    };

    return {
        files,
        isProcessing,
        isDragging,
        error,
        paperSize, setPaperSize,
        orientation, setOrientation,
        resizeMode, setResizeMode,
        fileInputRef,
        handleFileSelect,
        handleDragOver,
        handleDragLeave,
        handleDrop,
        removeFile,
        clearFiles,
        handleMerge,
    };
}