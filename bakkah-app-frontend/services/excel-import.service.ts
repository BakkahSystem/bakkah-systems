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

const API_BASE_URL = (
    process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000'
).replace(/\/+$/, '');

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
            `${API_BASE_URL}/api/pmp/projects/${encodeURIComponent(projectId)}/import/tasks`,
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
};