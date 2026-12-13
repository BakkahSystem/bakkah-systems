'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PMP_API_URL } from '@/constants/site';
import { supabase } from '@/lib/supabase';
import { AiDashboardData } from '@/types/ai-health.types';
import { DarkSelectOption } from '@/components/pmp/ai-health/AiHealthDarkSelect';

export type AiHealthScope = 'project' | 'team' | 'member';

function extractMemberId(raw: any): string {
    return String(raw?.id || raw?.user_id || raw || '').trim();
}

function extractMemberName(raw: any): string {
    return String(
        raw?.name ||
            raw?.username ||
            raw?.display_name ||
            raw?.email ||
            'Member'
    ).trim();
}

function buildCacheKey(
    projectId: string,
    nextScope: AiHealthScope,
    nextTeamId: string,
    nextMemberId: string
): string {
    return `${projectId}::${nextScope}::${nextTeamId || ''}::${nextScope === 'member' ? nextMemberId || '' : ''}`;
}

export function useAiHealthDashboard(projectId: string) {
    const [scope, setScope] = useState<AiHealthScope>('project');
    const [teamId, setTeamId] = useState<string>('');
    const [memberId, setMemberId] = useState<string>('');
    const [refreshTick, setRefreshTick] = useState<number>(0);
    const [forceNextFetch, setForceNextFetch] = useState<boolean>(false);

    const [data, setData] = useState<AiDashboardData | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    const dashboardCacheRef = useRef(new Map<string, AiDashboardData>());

    const teamOptions: DarkSelectOption[] = useMemo(() => {
        const rawTeams = Array.isArray(data?.teams) ? data.teams : [];
        const seen = new Set<string>();
        const list: DarkSelectOption[] = [];

        for (const t of rawTeams as any[]) {
            const id = String(t?.id || '').trim();
            if (!id || seen.has(id)) continue;
            seen.add(id);
            list.push({
                value: id,
                label: String(t?.name || 'Unnamed Team'),
            });
        }

        return list;
    }, [data?.teams]);

    const getMembersForTeam = useCallback(
        (targetTeamId: string, sourceData: AiDashboardData | null): DarkSelectOption[] => {
            const rawTeams = Array.isArray(sourceData?.teams) ? sourceData.teams : [];
            const rawMembers = Array.isArray(sourceData?.members) ? sourceData.members : [];

            const profileById = new Map<string, any>();
            for (const m of rawMembers as any[]) {
                const mid = extractMemberId(m);
                if (mid && !profileById.has(mid)) {
                    profileById.set(mid, m);
                }
            }
            for (const t of rawTeams as any[]) {
                for (const tm of t?.members || []) {
                    const mid = extractMemberId(tm);
                    if (mid && !profileById.has(mid) && typeof tm === 'object') {
                        profileById.set(mid, tm);
                    }
                }
            }

            const selectedTeamObj = rawTeams.find(
                (t: any) => String(t?.id || '') === String(targetTeamId || '')
            ) as any;

            const teamMemberIds = Array.isArray(selectedTeamObj?.members)
                ? selectedTeamObj.members.map((tm: any) => extractMemberId(tm)).filter(Boolean)
                : [];

            const candidateIds =
                targetTeamId && teamMemberIds.length > 0
                    ? teamMemberIds
                    : Array.from(profileById.keys());

            const seen = new Set<string>();
            const options: DarkSelectOption[] = [];

            for (const id of candidateIds) {
                if (!id || seen.has(id)) continue;
                seen.add(id);

                const obj = profileById.get(id) || { id };
                options.push({
                    value: id,
                    label: extractMemberName(obj),
                    sublabel: obj?.role ? String(obj.role) : undefined,
                });
            }

            return options;
        },
        []
    );

    const memberOptions: DarkSelectOption[] = useMemo(
        () => getMembersForTeam(teamId, data),
        [getMembersForTeam, teamId, data]
    );

    useEffect(() => {
        setScope('project');
        setTeamId('');
        setMemberId('');
        setError(null);
        const initialCached = dashboardCacheRef.current.get(
            buildCacheKey(projectId, 'project', '', '')
        );
        if (initialCached) {
            setData(initialCached);
            setLoading(false);
        } else {
            setData(null);
            setLoading(true);
        }
    }, [projectId]);

    useEffect(() => {
        if (!projectId) return;

        if (scope === 'member' && (!teamId || !memberId)) {
            if (!teamId && teamOptions.length > 0) {
                setTeamId(teamOptions[0].value);
                setLoading(false);
                return;
            }
            if (!memberId && memberOptions.length > 0) {
                setMemberId(memberOptions[0].value);
                setLoading(false);
                return;
            }
            setLoading(false);
            return;
        }

        const key = buildCacheKey(projectId, scope, teamId, memberId);
        const cachedItem = dashboardCacheRef.current.get(key);

        if (!forceNextFetch && cachedItem) {
            setData(cachedItem);
            setError(null);
            setLoading(false);
            setIsRefreshing(false);
            return;
        }

        const controller = new AbortController();
        let active = true;

        async function fetchDashboard() {
            setError(null);
            if (forceNextFetch) {
                setIsRefreshing(true);
            } else {
                setLoading(true);
            }

            try {
                const { data: sessionData } = await supabase.auth.getSession();
                const token = sessionData.session?.access_token;

                const params = new URLSearchParams();
                params.set('scope', scope);
                if (teamId) params.set('team_id', teamId);
                if (scope === 'member' && memberId) params.set('member_id', memberId);
                if (forceNextFetch) params.set('force_refresh', 'true');

                const response = await fetch(
                    `${PMP_API_URL}/projects/${projectId}/ai-health/dashboard?${params.toString()}`,
                    {
                        method: 'GET',
                        signal: controller.signal,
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
                if (!active) return;

                const typedPayload = payload as AiDashboardData;
                dashboardCacheRef.current.set(key, typedPayload);
                setData(typedPayload);

                const fetchedTeams = Array.isArray(typedPayload.teams) ? typedPayload.teams : [];
                let resolvedTeamId = teamId;

                if (scope !== 'project' && !resolvedTeamId && fetchedTeams.length > 0) {
                    resolvedTeamId = String((fetchedTeams[0] as any).id || '');
                    if (resolvedTeamId) {
                        setTeamId(resolvedTeamId);
                    }
                }

                if (scope === 'member' && !memberId) {
                    const availableMembers = getMembersForTeam(resolvedTeamId, typedPayload);
                    if (availableMembers.length > 0) {
                        setMemberId(availableMembers[0].value);
                    }
                }
            } catch (err: any) {
                if (err?.name === 'AbortError' || !active) return;
                setError(err?.message || 'Failed to load AI Health dashboard');
            } finally {
                if (active) {
                    setLoading(false);
                    setIsRefreshing(false);
                    if (forceNextFetch) {
                        setForceNextFetch(false);
                    }
                }
            }
        }

        fetchDashboard();
        return () => {
            active = false;
            controller.abort();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectId, scope, teamId, memberId, refreshTick]);

    const handleScopeChange = useCallback(
        (nextScope: AiHealthScope) => {
            setScope(nextScope);
            setError(null);

            if (nextScope === 'project') {
                return;
            }

            const nextTeam = teamId || teamOptions[0]?.value || '';
            if (nextTeam && nextTeam !== teamId) {
                setTeamId(nextTeam);
            }

            if (nextScope === 'member') {
                const candidateMembers = getMembersForTeam(nextTeam, data);
                const isCurrentMemberValid = candidateMembers.some((m) => m.value === memberId);
                if (!isCurrentMemberValid && candidateMembers.length > 0) {
                    setMemberId(candidateMembers[0].value);
                }
            }
        },
        [teamId, memberId, teamOptions, data, getMembersForTeam]
    );

    const handleTeamChange = useCallback(
        (nextTeamId: string) => {
            setTeamId(nextTeamId);
            setError(null);

            if (scope === 'member') {
                const candidateMembers = getMembersForTeam(nextTeamId, data);
                const isCurrentMemberValid = candidateMembers.some((m) => m.value === memberId);
                if (!isCurrentMemberValid && candidateMembers.length > 0) {
                    setMemberId(candidateMembers[0].value);
                }
            }
        },
        [scope, memberId, data, getMembersForTeam]
    );

    const handleMemberChange = useCallback((nextMemberId: string) => {
        setMemberId(nextMemberId);
        setError(null);
    }, []);

    const triggerRefresh = useCallback((force = true) => {
        setForceNextFetch(Boolean(force));
        setRefreshTick((prev) => prev + 1);
    }, []);

    return {
        scope,
        teamId,
        memberId,
        data,
        loading,
        isRefreshing,
        error,
        teamOptions,
        memberOptions,
        handleScopeChange,
        handleTeamChange,
        handleMemberChange,
        triggerRefresh,
    };
}