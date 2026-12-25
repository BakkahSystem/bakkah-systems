import { PMP_API_URL } from '@/constants/site';
import { supabase } from '@/lib/supabase';

export interface ExcelImportWarningItem {
    code: string;
    message: string;
    severity?: string;
    field?: string | null;
    raw_value?: string | null;
    sheet_name?: string | null;
    row_number?: number | null;
    source_id?: string | null;
}

export interface ExcelImportResult {
    project_id: string;
    file_name: string;
    extraction_status: string;
    extracted_project_name?: string | null;
    extracted_project_description?: string | null;
    total_extracted_tasks: number;
    created_tasks_count: number;
    linked_parents_count: number;
    linked_dependencies_count: number;
    created_task_ids: string[];
    warnings: ExcelImportWarningItem[];
    sheet_reports: Record<string, any>[];
}

export interface AutoCreateExcelResult {
    space_id: string;
    space_name: string;
    space_created: boolean;
    folder_id?: string | null;
    folder_name?: string | null;
    folder_created: boolean;
    project_id: string;
    project_name: string;
    total_extracted_tasks: number;
    created_tasks_count: number;
    linked_parents_count: number;
    extraction_status: string;
}

async function getAuthHeaders(): Promise<HeadersInit> {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
}

export const excelImportService = {
    async importProjectTasks(
        projectId: string,
        file: File
    ): Promise<ExcelImportResult> {
        const authHeaders = await getAuthHeaders();
        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch(
            `${PMP_API_URL}/projects/${encodeURIComponent(projectId)}/import/tasks`,
            {
                method: 'POST',
                headers: authHeaders,
                body: formData,
            }
        );

        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
            const detail =
                typeof payload?.detail === 'string'
                    ? payload.detail
                    : 'Failed to import tasks from spreadsheet.';
            throw new Error(detail);
        }

        return payload as ExcelImportResult;
    },

    async autoCreateFromExcel(file: File): Promise<AutoCreateExcelResult> {
        const authHeaders = await getAuthHeaders();
        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch(`${PMP_API_URL}/import/auto-create`, {
            method: 'POST',
            headers: authHeaders,
            body: formData,
        });

        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
            const detail =
                typeof payload?.detail === 'string'
                    ? payload.detail
                    : 'Failed to auto-create workspace and project from spreadsheet.';
            throw new Error(detail);
        }

        return payload as AutoCreateExcelResult;
    },
};
