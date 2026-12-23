export type MeetingTargetType = 'task' | 'project';

export type MeetingDraftStatus = 'ready' | 'needs_clarification' | 'invalid';

export interface MeetingTargetInput {
    type: MeetingTargetType;
    id?: string | null;
    reference?: string | null;
}

export interface MeetingQuestion {
    field: string;
    question: string;
    code?: string | null;
}

export interface MeetingIssue {
    code: string;
    message: string;
    field?: string | null;
}

export interface MeetingPendingDetails {
    date?: string | null;
    time?: string | null;
    time_hint?: string | null;
    target_type?: MeetingTargetType | null;
    target_references?: string[];
}

export interface MeetingDraft {
    title?: string | null;
    description?: string | null;
    start_at?: string | null;
    end_at?: string | null;
    duration_minutes?: number | null;
    timezone?: string | null;
    meeting_link?: string | null;
    target?: MeetingTargetInput | null;
    targets?: MeetingTargetInput[];
    pending?: MeetingPendingDetails | null;
    language?: 'ar' | 'en';
}

export interface MeetingRecipient {
    user_id?: string | null;
    name?: string | null;
    email: string;
    source?: 'assignee' | 'team_member' | 'space_member' | string | null;
}

export interface MeetingRecipientsResult {
    target: {
        type: MeetingTargetType;
        id: string;
        name?: string | null;
    };
    recipients: MeetingRecipient[];
    total: number;
    max_recipients: number;
    over_limit: boolean;
}

export interface MeetingDraftApiRequest {
    message: string;
    timezone?: string;
    context?: MeetingTargetInput | null;
    previous_draft?: MeetingDraft | null;
}

export interface MeetingDraftApiResponse {
    contract_version: string;
    status: MeetingDraftStatus;
    draft: MeetingDraft;
    questions: MeetingQuestion[];
    errors: MeetingIssue[];
    warnings: MeetingIssue[];
    recipients_preview: MeetingRecipientsResult[];
    recipients: MeetingRecipient[];
    over_limit: boolean;
    max_recipients: number;
}

export interface MeetingSendApiRequest {
    request_id: string;
    draft: MeetingDraft;
    recipients: MeetingRecipient[];
    confirmed: true;
}

export interface MeetingRecipientDeliveryResult {
    email: string;
    name?: string | null;
    status: 'sent' | 'failed' | 'skipped';
    provider_message_id?: string | null;
    error?: string | null;
}

export interface MeetingSendApiResponse {
    contract_version: string;
    request_id: string;
    status: 'sent' | 'partial' | 'failed' | 'rejected';
    total_recipients: number;
    sent_count: number;
    failed_count: number;
    skipped_count: number;
    results: MeetingRecipientDeliveryResult[];
    questions: MeetingQuestion[];
    errors: MeetingIssue[];
}