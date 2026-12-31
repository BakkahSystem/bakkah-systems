import { PMP_API_URL } from '@/constants/site';
import { supabase } from '@/lib/supabase';

export type ExcelExportScope = 'all' | 'tasks' | 'gantt' | 'metrics' | 'cost';

export interface ExcelExportDownloadResult {
    fileName: string;
    costIncluded: boolean;
}

const INVALID_FILENAME_CHARS = /[\\/:*?"<>|\x00-\x1F]/g;

function buildFallbackFilename(projectName: string | null | undefined, scope: ExcelExportScope): string {
    const today = new Date().toISOString().split('T')[0];
    const cleaned = (projectName || '')
        .trim()
        .replace(INVALID_FILENAME_CHARS, ' ')
        .replace(/[\s_]+/g, '_')
        .replace(/^[._\-\s]+|[._\-\s]+$/g, '')
        .slice(0, 80);
    const label = scope === 'all' ? 'Report' : scope[0].toUpperCase() + scope.slice(1);
    return `${cleaned || 'Project'}_${label}_${today}.xlsx`;
}

function parseFilenameFromHeader(headerValue: string | null, fallback: string): string {
    if (!headerValue) return fallback;

    // Prefer RFC 5987 filename*=UTF-8''... for Arabic/Unicode names
    const utf8Match = headerValue.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
    if (utf8Match?.[1]) {
        try {
            const decoded = decodeURIComponent(utf8Match[1].trim());
            if (decoded && decoded.toLowerCase().endsWith('.xlsx')) {
                return decoded;
            }
        } catch {
            // Fall through to ASCII filename
        }
    }

    const asciiMatch = headerValue.match(/filename\s*=\s*"?([^";]+)"?/i);
    if (asciiMatch?.[1]) {
        const candidate = asciiMatch[1].trim();
        if (candidate) return candidate;
    }

    return fallback;
}

async function getAuthHeaders(): Promise<HeadersInit> {
    const { data, error } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (error || !token) {
        throw new Error('Your session has expired. Please sign in again to export this project.');
    }
    return { Authorization: `Bearer ${token}` };
}

export const excelExportService = {
    async downloadProjectExcel(
        projectId: string,
        projectName?: string | null,
        scope: ExcelExportScope = 'all'
    ): Promise<ExcelExportDownloadResult> {
        if (!projectId) {
            throw new Error('No project selected for export.');
        }

        const authHeaders = await getAuthHeaders();
        const url = new URL(`${PMP_API_URL}/projects/${encodeURIComponent(projectId)}/export/excel`);
        if (scope !== 'all') url.searchParams.set('scope', scope);

        let response: Response;
        try {
            response = await fetch(url, {
                method: 'GET',
                headers: authHeaders,
            });
        } catch {
            throw new Error('Network error while exporting the project. Please check your connection and try again.');
        }

        if (!response.ok) {
            let detail = '';
            try {
                const errPayload = await response.json();
                if (typeof errPayload?.detail === 'string') {
                    detail = errPayload.detail;
                }
            } catch {
                // Non-JSON error body
            }

            if (response.status === 401) {
                throw new Error(detail || 'Authentication required. Please sign in again.');
            }
            if (response.status === 403) {
                throw new Error(detail || 'You do not have permission to export this project.');
            }
            if (response.status === 404) {
                throw new Error(detail || 'This project could not be found.');
            }
            throw new Error(detail || 'Failed to generate Excel report. Please try again.');
        }

        // Older servers ignore unknown parameters and could return the entire financial report.
        if (scope !== 'all' && response.headers.get('X-Export-Scope') !== scope) {
            throw new Error('The server did not confirm the selected sheet. Please try again later.');
        }

        const blob = await response.blob();
        if (!blob || blob.size === 0) {
            throw new Error('The generated Excel file was empty. Please try again.');
        }

        const fallbackName = buildFallbackFilename(projectName, scope);
        const fileName = parseFilenameFromHeader(
            response.headers.get('Content-Disposition'),
            fallbackName
        );
        const costIncludedHeader = response.headers.get('X-Cost-Included');
        const costIncluded = costIncludedHeader !== 'false';

        // Trigger automatic client download without page reload
        const objectUrl = window.URL.createObjectURL(blob);
        try {
            const link = document.createElement('a');
            link.href = objectUrl;
            link.download = fileName;
            link.style.display = 'none';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } finally {
            window.setTimeout(() => {
                window.URL.revokeObjectURL(objectUrl);
            }, 1000);
        }

        return { fileName, costIncluded };
    },
};
