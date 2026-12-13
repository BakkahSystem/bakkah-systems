import { PMP_API_URL } from '@/constants/site';
import { supabase } from '@/lib/supabase';
import { AiDashboardData, AiHealthScope } from '@/types/ai-health.types';

export interface FetchAiHealthDashboardParams {
    projectId: string;
    scope?: AiHealthScope;
    teamId?: string;
    memberId?: string;
    forceRefresh?: boolean;
    signal?: AbortSignal;
}

export async function fetchAiHealthDashboard({
    projectId,
    scope = 'project',
    teamId,
    memberId,
    forceRefresh = false,
    signal,
}: FetchAiHealthDashboardParams): Promise<AiDashboardData> {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;

    const params = new URLSearchParams();
    params.set('scope', scope);
    if (teamId) params.set('team_id', teamId);
    if (scope === 'member' && memberId) params.set('member_id', memberId);
    if (forceRefresh) params.set('force_refresh', 'true');

    const response = await fetch(
        `${PMP_API_URL}/projects/${projectId}/ai-health/dashboard?${params.toString()}`,
        {
            method: 'GET',
            signal,
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
        }
    );

    const payload = await response.json();
    if (!response.ok) {
        throw new Error(payload?.detail || 'Failed to load AI Health dashboard');
    }

    return payload as AiDashboardData;
}