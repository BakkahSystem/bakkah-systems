'use client';

import React, { useState } from 'react';
import { Layers, Plus, Loader2, Trash2, ChevronDown } from 'lucide-react';
import { PmpService } from '@/services/pmp.service';
import { SpaceTeam, SpaceMember } from '@/types/pmp.types';

interface Props {
    spaceId: string;
    teams: SpaceTeam[];
    setTeams: React.Dispatch<React.SetStateAction<SpaceTeam[]>>;
    members: SpaceMember[];
    setMessage: React.Dispatch<React.SetStateAction<{ type: string; text: string }>>;
}

export default function SpaceSettingsTeams({ spaceId, teams, setTeams, members, setMessage }: Props) {
    const [processingId, setProcessingId] = useState<string | null>(null);
    const [newTeamName, setNewTeamName] = useState('');
    const [isCreatingTeam, setIsCreatingTeam] = useState(false);
    const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null);
    const [teamToDelete, setTeamToDelete] = useState<string | null>(null);

    const handleCreateTeam = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTeamName.trim()) return;
        setIsCreatingTeam(true);
        setMessage({ type: '', text: '' });
        try {
            const newTeam = await PmpService.createTeam({ space_id: spaceId, name: newTeamName.trim(), description: '' });
            newTeam.members = [];
            setTeams(prev => [...prev, newTeam]);
            setNewTeamName('');
            setMessage({ type: 'success', text: 'Team created successfully!' });
        } catch (error: any) {
            setMessage({ type: 'error', text: error.message || 'Failed to create team.' });
        } finally {
            setIsCreatingTeam(false);
        }
    };

    const confirmDeleteTeam = async () => {
        if (!teamToDelete) return;
        setProcessingId(`delete-team-${teamToDelete}`);
        try {
            await PmpService.deleteTeam(spaceId, teamToDelete);
            setTeams(prev => prev.filter(t => t.id !== teamToDelete));
            setMessage({ type: 'success', text: 'Team deleted successfully.' });
        } catch (error: any) {
            setMessage({ type: 'error', text: error.message || 'Failed to delete team.' });
        } finally {
            setProcessingId(null);
            setTeamToDelete(null);
        }
    };

    const toggleTeamMember = async (teamId: string, userId: string, isMember: boolean) => {
        setProcessingId(`toggle-${teamId}-${userId}`);
        setMessage({ type: '', text: '' });
        try {
            if (isMember) {
                await PmpService.removeTeamMember(spaceId, teamId, userId);
                setTeams(prev => prev.map(t => t.id === teamId ? { ...t, members: t.members.filter(m => m !== userId) } : t));
            } else {
                await PmpService.addTeamMember(spaceId, teamId, userId);
                setTeams(prev => prev.map(t => t.id === teamId ? { ...t, members: [...t.members, userId] } : t));
            }
        } catch (error: any) {
            setMessage({ type: 'error', text: error.message || 'Failed to update team member.' });
        } finally {
            setProcessingId(null);
        }
    };

    return (
        <div className="space-y-6 animate-fade-in-up">
            <form onSubmit={handleCreateTeam} className="bg-[#131C2E] p-5 rounded-2xl border border-white/[0.08] flex flex-col sm:flex-row items-end gap-3 relative z-20">
                <div className="flex-1 w-full">
                    <label className="block text-[11px] font-extrabold text-slate-400 uppercase tracking-wider mb-2">Team Name</label>
                    <div className="relative">
                        <Layers className="absolute left-3.5 top-3 text-slate-500" size={16} />
                        <input type="text" value={newTeamName} onChange={e => setNewTeamName(e.target.value)} placeholder="e.g. Design Team" className="w-full pl-10 pr-4 py-2.5 bg-[#0B0F1A] border border-white/[0.1] rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#38BDF8] transition-all font-medium" required />
                    </div>
                </div>
                <button type="submit" disabled={isCreatingTeam || !newTeamName.trim()} className="w-full sm:w-auto px-6 py-2.5 bg-[#1E5A7A] hover:bg-[#2A6B8F] text-white rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-60">
                    {isCreatingTeam ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Create Team
                </button>
            </form>

            <div className="relative z-10 space-y-4">
                {teams.length === 0 ? (
                    <p className="text-sm text-slate-500 font-medium p-6 text-center border border-dashed border-white/[0.1] rounded-xl bg-[#131C2E]/40">No teams created yet.</p>
                ) : (
                    teams.map(team => (
                        <div key={team.id} className="bg-[#131C2E] border border-white/[0.08] rounded-2xl overflow-hidden">
                            <div className="flex items-center justify-between p-4 bg-white/[0.02] border-b border-white/[0.06] cursor-pointer hover:bg-white/[0.04] transition-colors" onClick={() => setExpandedTeamId(expandedTeamId === team.id ? null : team.id)}>
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-[#1E5A7A]/25 border border-[#38BDF8]/20 text-[#38BDF8] flex items-center justify-center"><Layers size={19} /></div>
                                    <div>
                                        <input
                                            type="text"
                                            defaultValue={team.name}
                                            onClick={(e) => e.stopPropagation()}
                                            onBlur={async (e) => {
                                                const newName = e.target.value.trim();
                                                if (newName !== '' && newName !== team.name) {
                                                    try {
                                                        await PmpService.updateTeam(spaceId, team.id, newName);
                                                        setTeams(prev => prev.map(t => t.id === team.id ? { ...t, name: newName } : t));
                                                    } catch (error) {
                                                        console.error("Error renaming team:", error);
                                                    }
                                                }
                                            }}
                                            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                                            className="font-bold text-slate-100 bg-transparent border-none focus:ring-0 p-0 hover:bg-white/[0.06] rounded px-1 transition-colors outline-none w-full"
                                        />
                                        <p className="text-xs font-bold text-slate-500">{team.members.length} members</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <button onClick={(e) => { e.stopPropagation(); setTeamToDelete(team.id); }} disabled={processingId === `delete-team-${team.id}`} className="p-1.5 text-slate-400 hover:text-[#F43F5E] hover:bg-[#B03052]/15 rounded-lg transition-colors">
                                        {processingId === `delete-team-${team.id}` ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                                    </button>
                                    <ChevronDown size={18} className={`text-slate-400 transition-transform ${expandedTeamId === team.id ? 'rotate-180' : ''}`} />
                                </div>
                            </div>

                            {expandedTeamId === team.id && (
                                <div className="p-2 max-h-60 overflow-y-auto">
                                    {members.length === 0 ? (
                                        <p className="text-xs text-slate-500 p-4 text-center">No members available to add.</p>
                                    ) : (
                                        members.map(member => {
                                            const name = member.name || member.email || 'Unknown User';
                                            const initials = name.substring(0, 2).toUpperCase();
                                            const colors = [
                                                'bg-purple-500/25 text-purple-300',
                                                'bg-sky-500/25 text-sky-300',
                                                'bg-emerald-500/25 text-emerald-300',
                                                'bg-amber-500/25 text-amber-300',
                                                'bg-rose-500/25 text-rose-300'
                                            ];
                                            const color = colors[(member.user_id?.charCodeAt(0) || 0) % colors.length];
                                            const isMember = team.members.includes(member.user_id);
                                            const procId = `toggle-${team.id}-${member.user_id}`;

                                            return (
                                                <div key={member.user_id} className="flex items-center justify-between p-2 hover:bg-white/[0.04] rounded-xl transition-colors">
                                                    <div className="flex items-center gap-3">
                                                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black ${color}`}>{initials}</div>
                                                        <p className="text-sm font-bold text-slate-200">{name}</p>
                                                    </div>
                                                    <button onClick={() => toggleTeamMember(team.id, member.user_id, isMember)} disabled={processingId === procId} className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all border w-24 flex justify-center ${
                                                        isMember
                                                            ? 'bg-[#B03052]/15 text-[#F43F5E] border-[#B03052]/30 hover:bg-[#B03052]/25'
                                                            : 'bg-[#1E5A7A]/25 text-[#38BDF8] border-[#38BDF8]/30 hover:bg-[#1E5A7A]/40'
                                                    }`}>
                                                        {processingId === procId ? <Loader2 size={14} className="animate-spin" /> : isMember ? 'Remove' : 'Add'}
                                                    </button>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            )}
                        </div>
                    ))
                )}
            </div>

            {teamToDelete && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
                    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity" onClick={() => setTeamToDelete(null)} />
                    <div className="relative bg-[#131C2E] border border-white/[0.1] rounded-3xl shadow-2xl w-full max-w-sm p-8 text-center animate-fade-in-up z-10">
                        <div className="w-16 h-16 bg-[#B03052]/15 text-[#F43F5E] rounded-2xl flex items-center justify-center mx-auto mb-5 border border-[#B03052]/30">
                            <Trash2 size={30} strokeWidth={2.5} />
                        </div>
                        <h3 className="text-2xl font-black text-slate-100 mb-2">Delete Team?</h3>
                        <p className="text-sm text-slate-400 font-medium mb-8 leading-relaxed">Are you sure you want to delete this team? This action cannot be undone and will remove all members from it.</p>
                        <div className="flex gap-3">
                            <button onClick={() => setTeamToDelete(null)} disabled={processingId === `delete-team-${teamToDelete}`} className="flex-1 px-5 py-3.5 bg-white/[0.05] text-slate-300 font-bold rounded-xl hover:bg-white/[0.1] transition-colors border border-white/[0.08]">Cancel</button>
                            <button onClick={confirmDeleteTeam} disabled={processingId === `delete-team-${teamToDelete}`} className="flex-1 px-5 py-3.5 bg-[#B03052] text-white font-bold rounded-xl hover:bg-[#932643] transition-colors flex justify-center items-center gap-2">
                                {processingId === `delete-team-${teamToDelete}` ? <Loader2 size={18} className="animate-spin" /> : 'Yes, Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}