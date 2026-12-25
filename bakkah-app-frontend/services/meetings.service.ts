import { PMP_API_URL } from '@/constants/site';
import { supabase } from '@/lib/supabase';
import {
    MeetingDraftApiRequest,
    MeetingDraftApiResponse,
    MeetingSendApiRequest,
    MeetingSendApiResponse,
} from '@/types/meetings.types';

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

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
    const raw = await res.text().catch(() => '');
    if (!raw) return `${fallback} (${res.status})`;
    try {
        const parsed = JSON.parse(raw);
        if (typeof parsed?.detail === 'string' && parsed.detail.trim()) {
            return parsed.detail.trim();
        }
        if (Array.isArray(parsed?.detail) && parsed.detail.length > 0) {
            return parsed.detail.map((item: any) => item?.msg || JSON.stringify(item)).join('; ');
        }
    } catch {
        // plain text response
    }
    return raw;
}

export async function requestMeetingDraft(
    payload: MeetingDraftApiRequest
): Promise<MeetingDraftApiResponse> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`${PMP_API_URL}/meetings/draft`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
    });

    if (!res.ok) {
        throw new Error(await parseErrorMessage(res, 'Draft request failed'));
    }
    return res.json();
}

export async function sendConfirmedMeeting(
    payload: MeetingSendApiRequest
): Promise<MeetingSendApiResponse> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`${PMP_API_URL}/meetings/send`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
    });

    if (!res.ok) {
        throw new Error(await parseErrorMessage(res, 'Send request failed'));
    }
    return res.json();
}
