'use client';

import React from 'react';
import { FileSpreadsheet, Loader2 } from 'lucide-react';
import { useProjectExcelExport } from '@/hooks/pmp/useProjectExcelExport';

interface ExportExcelButtonProps {
    projectId?: string | null;
    projectName?: string | null;
    onNotify?: (message: string, type: 'success' | 'error') => void;
    disabled?: boolean;
}

export default function ExportExcelButton({
    projectId,
    projectName,
    onNotify,
    disabled = false,
}: ExportExcelButtonProps) {
    const { isExporting, exportExcel } = useProjectExcelExport({
        projectId,
        projectName,
        onNotify,
    });

    const isDisabled = disabled || !projectId || isExporting;

    return (
        <button
            type="button"
            onClick={exportExcel}
            disabled={isDisabled}
            aria-label={isExporting ? 'Exporting project report to Excel' : 'Export project report to Excel'}
            aria-busy={isExporting}
            title="Download Tasks, Gantt Timeline, Metrics & Cost report (.xlsx)"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#111827] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
        >
            {isExporting ? (
                <Loader2 size={14} className="animate-spin shrink-0" />
            ) : (
                <FileSpreadsheet size={14} className="shrink-0" />
            )}
            <span>{isExporting ? 'Exporting...' : 'Export Excel'}</span>
        </button>
    );
}
