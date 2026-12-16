'use client';

import { useState, useCallback } from 'react';
import {
    excelImportService,
    ExcelImportResult,
} from '@/services/excel-import.service';

interface UseExcelImportOptions {
    projectId?: string;
    onSuccess?: (result: ExcelImportResult) => Promise<void> | void;
}

export function useExcelImport({ projectId, onSuccess }: UseExcelImportOptions) {
    const [isImporting, setIsImporting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<ExcelImportResult | null>(null);

    const importFile = useCallback(
        async (file: File) => {
            if (!projectId) {
                const msg = 'Project ID is missing.';
                setError(msg);
                throw new Error(msg);
            }

            setIsImporting(true);
            setError(null);

            try {
                const res = await excelImportService.importProjectTasks(
                    projectId,
                    file
                );
                setResult(res);
                if (onSuccess) {
                    await onSuccess(res);
                }
                return res;
            } catch (err: any) {
                const msg = err?.message || 'Unexpected error during import.';
                setError(msg);
                throw err;
            } finally {
                setIsImporting(false);
            }
        },
        [projectId, onSuccess]
    );

    const resetImportState = useCallback(() => {
        setError(null);
        setResult(null);
    }, []);

    return {
        isImporting,
        error,
        result,
        importFile,
        resetImportState,
    };
}