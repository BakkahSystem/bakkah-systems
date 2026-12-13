'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { UserPlus, Check, Search, Loader2, Layers } from 'lucide-react';
import { useProjectAssignees } from '@/hooks/pmp/useProjectAssignees';

interface Props {
    taskId: string;
    projectId: string;
    currentAssigneeId?: string | null;
    currentTeamId?: string | null;
    onUpdate: (taskId: string, field: string, value: string | null) => void;
}

interface NormalizedMember {
    user_id: string;
    name: string;
    role: string;
}

const resolveMemberName = (u: any): string => {
    const candidate = u?.name || u?.full_name || u?.username || u?.email;
    return typeof candidate === 'string' && candidate.trim() ? candidate.trim() : 'Member';
};

export default function AssigneeSelect({ taskId, projectId, currentAssigneeId, currentTeamId, onUpdate }: Props) {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState('');
    const dropdownRef = useRef<HTMLDivElement>(null);

    const { members, teams, isLoading } = useProjectAssignees(projectId);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setIsOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const uniqueMembers = useMemo<NormalizedMember[]>(() => {
        const map = new Map<string, { user_id: string; name: string; roles: string[] }>();

        for (const raw of members || []) {
            const uid = String(raw?.user_id || raw?.id || '').trim();
            if (!uid) continue;

            const resolvedName = resolveMemberName(raw);
            const roleStr = typeof raw?.role === 'string' && raw.role.trim() ? raw.role.trim() : '';

            const existing = map.get(uid);
            if (!existing) {
                map.set(uid, {
                    user_id: uid,
                    name: resolvedName,
                    roles: roleStr ? [roleStr] : [],
                });
            } else {
                if (existing.name === 'Member' && resolvedName !== 'Member') {
                    existing.name = resolvedName;
                }
                if (roleStr && !existing.roles.some(r => r.toLowerCase() === roleStr.toLowerCase())) {
                    existing.roles.push(roleStr);
                }
            }
        }

        return Array.from(map.values()).map(item => ({
            user_id: item.user_id,
            name: item.name,
            role: item.roles.join(' • '),
        }));
    }, [members]);

    const uniqueTeams = useMemo(() => {
        const seen = new Set<string>();
        return (teams || []).filter((t: any) => {
            const id = String(t?.id || '').trim();
            if (!id || seen.has(id)) return false;
            seen.add(id);
            return true;
        });
    }, [teams]);

    const getAvatarProps = (name: string, userId: string) => {
        const colors = [
            'bg-purple-500/25 text-purple-300',
            'bg-sky-500/25 text-sky-300',
            'bg-emerald-500/25 text-emerald-300',
            'bg-amber-500/25 text-amber-300',
            'bg-rose-500/25 text-rose-300'
        ];
        const charCode = userId?.charCodeAt(0) || 0;
        const color = colors[charCode % colors.length];
        const initials = name?.split(' ').filter(Boolean).map(n => n[0]).slice(0, 2).join('').toUpperCase() || 'U';
        return { color, initials };
    };

    const q = search.trim().toLowerCase();
    const filteredMembers = uniqueMembers.filter(u => u.name.toLowerCase().includes(q));
    const filteredTeams = uniqueTeams.filter((t: any) => (t.name || '').toLowerCase().includes(q));

    const selectedMember = uniqueMembers.find(u => u.user_id === currentAssigneeId);
    const selectedTeam = uniqueTeams.find((t: any) => t.id === currentTeamId);

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-white/[0.15] bg-[#0B0F1A] hover:border-[#38BDF8]/50 hover:bg-[#1E5A7A]/15 transition-all group w-full sm:w-auto min-w-[140px]"
            >
                {isLoading ? (
                    <Loader2 size={14} className="animate-spin text-slate-400" />
                ) : selectedTeam ? (
                    <>
                        <div className="w-5 h-5 rounded-md bg-[#1E5A7A]/30 text-[#38BDF8] flex items-center justify-center">
                            <Layers size={12} />
                        </div>
                        <span className="text-xs font-bold text-slate-200 truncate">{selectedTeam.name}</span>
                    </>
                ) : selectedMember ? (
                    <>
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${getAvatarProps(selectedMember.name, selectedMember.user_id).color}`}>
                            {getAvatarProps(selectedMember.name, selectedMember.user_id).initials}
                        </div>
                        <span className="text-xs font-bold text-slate-200 truncate">{selectedMember.name}</span>
                    </>
                ) : (
                    <>
                        <UserPlus size={14} className="text-slate-400 group-hover:text-[#38BDF8]" />
                        <span className="text-xs font-bold text-slate-400 group-hover:text-[#38BDF8]">Assign to...</span>
                    </>
                )}
            </button>

            {isOpen && (
                <div className="absolute top-full left-0 mt-2 w-64 bg-[#151F33] border border-white/[0.1] rounded-2xl shadow-2xl shadow-black/70 z-50 animate-fade-in-up overflow-hidden">
                    <div className="p-3 border-b border-white/[0.06] relative">
                        <Search size={14} className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-500" />
                        <input
                            autoFocus
                            type="text"
                            placeholder="Search team or member..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="w-full pl-9 pr-3 py-2 bg-[#0B0F1A] border border-white/[0.1] rounded-xl text-xs font-medium text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#38BDF8] transition-all"
                        />
                    </div>

                    <div className="max-h-64 overflow-y-auto p-2 hide-scrollbar">
                        {isLoading ? (
                            <div className="flex justify-center p-4"><Loader2 size={16} className="animate-spin text-[#38BDF8]" /></div>
                        ) : (
                            <>
                                {filteredTeams.length > 0 && (
                                    <div className="mb-3">
                                        <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-wider px-3 mb-1">Teams</h4>
                                        {filteredTeams.map((team: any, idx: number) => (
                                            <div
                                                key={`team-${team.id}-${idx}`}
                                                onClick={() => {
                                                    onUpdate(taskId, 'team_id', team.id);
                                                    setIsOpen(false);
                                                }}
                                                className="flex items-center justify-between p-2 hover:bg-white/[0.06] rounded-xl cursor-pointer transition-colors group"
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div className="w-7 h-7 rounded-md bg-[#1E5A7A]/30 text-[#38BDF8] flex items-center justify-center">
                                                        <Layers size={14} />
                                                    </div>
                                                    <span className="text-xs font-bold text-slate-200 group-hover:text-[#38BDF8]">{team.name}</span>
                                                </div>
                                                {currentTeamId === team.id && <Check size={14} className="text-[#38BDF8]" />}
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {filteredMembers.length > 0 && (
                                    <div>
                                        <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-wider px-3 mb-1">Members</h4>
                                        {filteredMembers.map((user, idx) => {
                                            const { color, initials } = getAvatarProps(user.name, user.user_id);
                                            return (
                                                <div
                                                    key={`member-${user.user_id}-${idx}`}
                                                    onClick={() => {
                                                        onUpdate(taskId, 'assignee_id', user.user_id);
                                                        setIsOpen(false);
                                                    }}
                                                    className="flex items-center justify-between p-2 hover:bg-white/[0.06] rounded-xl cursor-pointer transition-colors"
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black ${color}`}>
                                                            {initials}
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span className="text-xs font-bold text-slate-200">{user.name}</span>
                                                            {user.role && (
                                                                <span className="text-[10px] font-bold text-slate-500 capitalize">{user.role}</span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    {currentAssigneeId === user.user_id && <Check size={14} className="text-[#38BDF8]" />}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                {filteredTeams.length === 0 && filteredMembers.length === 0 && (
                                    <div className="text-center p-4 text-xs font-bold text-slate-500">No results found.</div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}