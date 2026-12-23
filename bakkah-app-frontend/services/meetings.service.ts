import { supabase } from '@/lib/supabase';
import {
    MeetingDraftApiRequest,
    MeetingDraftApiResponse,
    MeetingSendApiRequest,
    MeetingSendApiResponse,
} from '@/types/meetings.types';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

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

export async function requestMeetingDraft(
    payload: MeetingDraftApiRequest
): Promise<MeetingDraftApiResponse> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`${API_BASE}/api/pmp/meetings/draft`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
    });

    if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(errText || `Draft request failed (${res.status})`);
    }
    return res.json();
}

export async function sendConfirmedMeeting(
    payload: MeetingSendApiRequest
): Promise<MeetingSendApiResponse> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`${API_BASE}/api/pmp/meetings/send`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
    });

    if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(errText || `Send request failed (${res.status})`);
    }
    return res.json();
}