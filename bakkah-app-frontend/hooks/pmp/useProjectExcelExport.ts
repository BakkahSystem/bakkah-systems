'use client';

import { useCallback, useRef, useState } from 'react';
import { excelExportService } from '@/services/excel-export.service';

interface UseProjectExcelExportOptions {
    projectId?: string | null;
    projectName?: string | null;
    onNotify?: (message: string, type: 'success' | 'error') => void;
}

export function useProjectExcelExport({
    projectId,
    projectName,
    onNotify,
}: UseProjectExcelExportOptions) {
    const [isExporting, setIsExporting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const inFlightRef = useRef(false);

    const exportExcel = useCallback(async () => {
        if (!projectId || inFlightRef.current) return;

        inFlightRef.current = true;
        setIsExporting(true);
        setError(null);

        try {
            const result = await excelExportService.downloadProjectExcel(projectId, projectName);
            const message = result.costIncluded
                ? `Exported "${result.fileName}" successfully.`
                : `Exported "${result.fileName}" (Cost sheet restricted for your role).`;
            onNotify?.(message, 'success');
        } catch (err: unknown) {
            const message =
                err instanceof Error && err.message
                    ? err.message
                    : 'Failed to export Excel report. Please try again.';
            setError(message);
            onNotify?.(message, 'error');
        } finally {
            inFlightRef.current = false;
            setIsExporting(false);
        }
    }, [projectId, projectName, onNotify]);

    return {
        isExporting,
        error,
        exportExcel,
    };
}
