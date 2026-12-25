import { PMP_API_URL } from '@/constants/site';
import { supabase } from '@/lib/supabase';
import { MeetingDraftApiResponse } from '@/types/meetings.types';

export interface ChatToolCitation {
    tool: string;
    label: string;
    summary?: string | null;
}

export interface ChatUsageMetrics {
    input_tokens: number;
    output_tokens: number;
    total_tokens: number;
}

export interface ProjectChatRequest {
    message: string;
    conversation_id?: string | null;
    timezone?: string;
    previous_meeting_draft?: Record<string, any> | null;
}

export interface ProjectChatResponse {
    conversation_id: string;
    project_id: string;
    role: 'owner' | 'admin' | 'member';
    can_view_budget: boolean;
    reply: string;
    tools_used: ChatToolCitation[];
    usage: ChatUsageMetrics;
    meeting_draft?: MeetingDraftApiResponse | null;
    tasks_mutated?: boolean;
    storage: 'supabase' | 'memory';
}

async function buildAuthHeaders(): Promise<Record<string, string>> {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
    };
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }
    return headers;
}

export async function sendProjectChatMessage(
    projectId: string,
    payload: ProjectChatRequest
): Promise<ProjectChatResponse> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`${PMP_API_URL}/projects/${projectId}/chat`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
    });

    const raw = await res.text().catch(() => '');
    if (!res.ok) {
        try {
            const parsed = JSON.parse(raw);
            if (typeof parsed?.detail === 'string') throw new Error(parsed.detail);
        } catch (err) {
            if (err instanceof Error && err.message && !err.message.startsWith('{')) throw err;
        }
        throw new Error(raw || `Chat request failed (${res.status})`);
    }
    return JSON.parse(raw) as ProjectChatResponse;
}

export interface ChatAttachmentUploadResponse {
    uploaded: boolean;
    task_id: string;
    task_title: string;
    attachment: Record<string, any> | null;
}

export async function uploadChatTaskAttachment(
    projectId: string,
    file: File,
    taskTitle: string
): Promise<ChatAttachmentUploadResponse> {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};

    const formData = new FormData();
    formData.append('file', file);
    formData.append('task_title', taskTitle);

    const res = await fetch(`${PMP_API_URL}/projects/${projectId}/chat/attachments`, {
        method: 'POST',
        headers,
        body: formData,
    });

    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(
            typeof payload?.detail === 'string'
                ? payload.detail
                : `Attachment upload failed (${res.status})`
        );
    }
    return payload as ChatAttachmentUploadResponse;
}
