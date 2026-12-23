'use client';

import { useCallback, useRef, useState } from 'react';
import {
    MeetingDraft,
    MeetingDraftApiResponse,
    MeetingRecipient,
    MeetingSendApiResponse,
    MeetingTargetInput,
} from '@/types/meetings.types';
import { requestMeetingDraft, sendConfirmedMeeting } from '@/services/meetings.service';

export function getBrowserTimezone(): string {
    try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        return tz && tz.trim() ? tz : 'Africa/Cairo';
    } catch {
        return 'Africa/Cairo';
    }
}

function generateRequestId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return `mtg_${crypto.randomUUID().replace(/-/g, '')}`.slice(0, 48);
    }
    return `mtg_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

export function useMeetingInvite(defaultContext?: MeetingTargetInput | null) {
    const [message, setMessage] = useState('');
    const [timezone, setTimezone] = useState<string>(() => getBrowserTimezone());
    const [draftResponse, setDraftResponse] = useState<MeetingDraftApiResponse | null>(null);
    const [previousDraft, setPreviousDraft] = useState<MeetingDraft | null>(null);
    const [recipients, setRecipients] = useState<MeetingRecipient[]>([]);
    const [sendResult, setSendResult] = useState<MeetingSendApiResponse | null>(null);
    const [isDrafting, setIsDrafting] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const activeRequestIdRef = useRef<string | null>(null);

    const submitMessage = useCallback(
        async (overrideMessage?: string, contextOverride?: MeetingTargetInput | null) => {
            const text = (overrideMessage ?? message).trim();
            if (!text) return;

            setIsDrafting(true);
            setError(null);
            setSendResult(null);
            activeRequestIdRef.current = null;

            try {
                const res = await requestMeetingDraft({
                    message: text,
                    timezone: timezone || 'Africa/Cairo',
                    context: contextOverride !== undefined ? contextOverride : defaultContext ?? null,
                    previous_draft: previousDraft,
                });

                setDraftResponse(res);
                setPreviousDraft(res.draft ?? null);
                setRecipients(Array.isArray(res.recipients) ? res.recipients : []);
                setMessage('');
            } catch (err: any) {
                setError(err?.message || 'Failed to generate meeting draft.');
            } finally {
                setIsDrafting(false);
            }
        },
        [message, timezone, defaultContext, previousDraft]
    );

    const removeRecipient = useCallback((email: string) => {
        const target = email.trim().toLowerCase();
        setRecipients((prev) => prev.filter((r) => r.email.trim().toLowerCase() !== target));
    }, []);

    const confirmAndSend = useCallback(async () => {
        const activeDraft = draftResponse?.draft || previousDraft;
        if (!activeDraft || recipients.length === 0) return;

        setIsSending(true);
        setError(null);

        const requestId = activeRequestIdRef.current || generateRequestId();
        activeRequestIdRef.current = requestId;

        try {
            const res = await sendConfirmedMeeting({
                request_id: requestId,
                draft: activeDraft,
                recipients,
                confirmed: true,
            });

            setSendResult(res);
            if (res.status === 'sent' || res.status === 'partial') {
                setPreviousDraft(null);
                activeRequestIdRef.current = null;
            }
        } catch (err: any) {
            setError(err?.message || 'Failed to send meeting invitations.');
        } finally {
            setIsSending(false);
        }
    }, [draftResponse, previousDraft, recipients]);

    const cancelInvite = useCallback(() => {
        setMessage('');
        setDraftResponse(null);
        setPreviousDraft(null);
        setRecipients([]);
        setSendResult(null);
        setError(null);
        activeRequestIdRef.current = null;
    }, []);

    const maxRecipients = draftResponse?.max_recipients ?? 50;
    const isOverLimit = recipients.length > maxRecipients;

    return {
        message,
        setMessage,
        timezone,
        setTimezone,
        draftResponse,
        previousDraft,
        recipients,
        removeRecipient,
        sendResult,
        isDrafting,
        isSending,
        error,
        maxRecipients,
        isOverLimit,
        submitMessage,
        confirmAndSend,
        cancelInvite,
    };
}