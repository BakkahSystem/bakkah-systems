'use client';

import { useState, useEffect } from 'react';
import { PmpService } from '@/services/pmp.service';
import { Space, SpaceMember, Invitation, SpaceTeam } from '@/types/pmp.types';
import { pmpCache } from '@/lib/pmpCache';

export function useSpaceSettings(isOpen: boolean, space: Space | null) {
    const cacheKey = space ? `space_settings_${space.id}` : '';
    const cached = cacheKey ? pmpCache.get<{ members: SpaceMember[]; invitations: Invitation[]; teams: SpaceTeam[] }>(cacheKey) : undefined;

    const [activeTab, setActiveTab] = useState<'members' | 'teams' | 'invites'>('members');
    const [members, setMembers] = useState<SpaceMember[]>(cached?.members || []);
    const [invitations, setInvitations] = useState<Invitation[]>(cached?.invitations || []);
    const [teams, setTeams] = useState<SpaceTeam[]>(cached?.teams || []);
    const [isLoading, setIsLoading] = useState(!cached);
    const [message, setMessage] = useState({ type: '', text: '' });

    useEffect(() => {
        if (isOpen && space) {
            const currentCache = pmpCache.get<{ members: SpaceMember[]; invitations: Invitation[]; teams: SpaceTeam[] }>(`space_settings_${space.id}`);
            if (currentCache) {
                setMembers(currentCache.members);
                setInvitations(currentCache.invitations);
                setTeams(currentCache.teams);
                setIsLoading(false);
            }
            fetchData();
        } else {
            setMessage({ type: '', text: '' });
            setActiveTab('members');
        }
    }, [isOpen, space]);

    const fetchData = async () => {
        if (!space) return;
        const key = `space_settings_${space.id}`;
        if (!pmpCache.has(key)) setIsLoading(true);
        try {
            const [membersData, invitesData, teamsData] = await Promise.all([
                PmpService.getSpaceMembers(space.id),
                PmpService.getSpaceInvitations(space.id),
                PmpService.getSpaceTeams(space.id)
            ]);
            setMembers(membersData);
            setInvitations(invitesData);
            setTeams(teamsData);
            pmpCache.set(key, { members: membersData, invitations: invitesData, teams: teamsData });
        } catch (error) {
            console.error("Failed to load settings data", error);
        } finally {
            setIsLoading(false);
        }
    };

    return {
        activeTab, setActiveTab,
        members, setMembers,
        invitations, setInvitations,
        teams, setTeams,
        isLoading,
        message, setMessage
    };
}