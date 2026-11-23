'use client';

import { useState, useEffect } from 'react';
import { PmpService } from '@/services/pmp.service';
import { SpaceTeam } from '@/types/pmp.types';
import { pmpCache } from '@/lib/pmpCache';

export function useProjectAssignees(projectId?: string) {
    const cacheKey = `assignees_${projectId}`;
    const cached = projectId ? pmpCache.get<{ members: any[]; teams: SpaceTeam[] }>(cacheKey) : undefined;

    const [members, setMembers] = useState<any[]>(cached?.members || []);
    const [teams, setTeams] = useState<SpaceTeam[]>(cached?.teams || []);
    const [isLoading, setIsLoading] = useState(!cached && !!projectId);

    useEffect(() => {
        if (!projectId) {
            setIsLoading(false);
            return;
        }

        const fetchAssignees = async () => {
            try {
                if (!pmpCache.has(cacheKey)) setIsLoading(true);
                const projects = await PmpService.getProjects();
                const project = projects.find(p => p.id === projectId);

                if (project) {
                    const [fetchedMembers, fetchedTeams] = await Promise.all([
                        PmpService.getWorkspaceUsers(project.space_id),
                        PmpService.getSpaceTeams(project.space_id)
                    ]);
                    const m = fetchedMembers || [];
                    const t = fetchedTeams || [];
                    setMembers(m);
                    setTeams(t);
                    pmpCache.set(cacheKey, { members: m, teams: t });
                }
            } catch (error) {
                console.error("Failed to fetch assignees:", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchAssignees();
    }, [projectId]);

    return { members, teams, isLoading };
}