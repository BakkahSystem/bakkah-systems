import { PMP_API_URL } from '@/constants/site';
import { supabase } from '@/lib/supabase';
import { AiDashboardData } from '@/types/ai-health.types';

export type AiDashboardScope = 'project' | 'team' | 'member';

export const AiHealthService = {
    async getDashboard(
        projectId: string,
        options?: {
            scope?: AiDashboardScope;
            teamId?: string;
            memberId?: string;
        }
    ): Promise<AiDashboardData> {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;

        const params = new URLSearchParams();
        params.set('scope', options?.scope || 'project');
        if (options?.teamId) params.set('team_id', options.teamId);
        if (options?.memberId) params.set('member_id', options.memberId);

        const url = `${PMP_API_URL}/projects/${projectId}/ai-health/dashboard?${params.toString()}`;
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
        });

        const payload = await response.json();
        if (!response.ok) {
            throw new Error(payload?.detail || 'Failed to load AI Health dashboard');
        }

        return payload as AiDashboardData;
    },
};