'use client';

import React from 'react';
import { X, Users, MailPlus, Loader2, ShieldCheck, AlertTriangle, Layers, CheckCircle2 } from 'lucide-react';
import { Space } from '@/types/pmp.types';
import { useSpaceSettings } from '@/hooks/pmp/useSpaceSettings';
import SpaceSettingsMembers from './SpaceSettingsMembers';
import SpaceSettingsTeams from './SpaceSettingsTeams';
import SpaceSettingsInvites from './SpaceSettingsInvites';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    space: Space | null;
}

export default function SpaceSettingsModal({ isOpen, onClose, space }: Props) {
    const s = useSpaceSettings(isOpen, space);

    if (!isOpen || !space) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity" onClick={onClose} />
            <div className="relative bg-[#0E1422] border border-white/[0.1] rounded-3xl shadow-2xl w-full max-w-2xl animate-fade-in-up z-10 flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-white/[0.08] bg-[#131C2E] rounded-t-3xl shrink-0">
                    <div>
                        <h2 className="text-xl font-extrabold text-slate-100 flex items-center gap-2.5">
                            <ShieldCheck className="text-[#38BDF8]" size={22} />
                            {space.name} Settings
                        </h2>
                        <p className="text-xs text-slate-400 font-medium mt-1">Manage team members, teams, and permissions.</p>
                    </div>
                    <button onClick={onClose} className="p-2 text-slate-400 hover:text-[#F43F5E] rounded-xl hover:bg-[#B03052]/15 transition-colors">
                        <X size={18} strokeWidth={2.5} />
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex items-center gap-2 px-6 pt-3 border-b border-white/[0.08] shrink-0">
                    <button onClick={() => s.setActiveTab('members')} className={`flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 transition-colors ${s.activeTab === 'members' ? 'border-[#38BDF8] text-[#38BDF8]' : 'border-transparent text-slate-400 hover:text-slate-100'}`}>
                        <Users size={15} /> Members
                    </button>
                    <button onClick={() => s.setActiveTab('teams')} className={`flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 transition-colors ${s.activeTab === 'teams' ? 'border-[#38BDF8] text-[#38BDF8]' : 'border-transparent text-slate-400 hover:text-slate-100'}`}>
                        <Layers size={15} /> Teams
                    </button>
                    <button onClick={() => s.setActiveTab('invites')} className={`flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 transition-colors ${s.activeTab === 'invites' ? 'border-[#38BDF8] text-[#38BDF8]' : 'border-transparent text-slate-400 hover:text-slate-100'}`}>
                        <MailPlus size={15} /> Invitations
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6 pb-32 bg-[#0B0F1A]/50">
                    {s.message.text && (
                        <div className={`mb-6 p-4 rounded-xl text-xs font-bold border flex items-center gap-3 animate-fade-in-up ${
                            s.message.type === 'error'
                                ? 'bg-[#B03052]/15 text-[#F43F5E] border-[#B03052]/30'
                                : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                        }`}>
                            {s.message.type === 'error' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
                            {s.message.text}
                        </div>
                    )}

                    {s.isLoading ? (
                        <div className="flex justify-center p-10"><Loader2 className="w-8 h-8 text-[#38BDF8] animate-spin" /></div>
                    ) : (
                        <>
                            {s.activeTab === 'members' && <SpaceSettingsMembers spaceId={space.id} members={s.members} setMembers={s.setMembers} setMessage={s.setMessage} />}
                            {s.activeTab === 'teams' && <SpaceSettingsTeams spaceId={space.id} teams={s.teams} setTeams={s.setTeams} members={s.members} setMessage={s.setMessage} />}
                            {s.activeTab === 'invites' && <SpaceSettingsInvites spaceId={space.id} invitations={s.invitations} setInvitations={s.setInvitations} setMessage={s.setMessage} />}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}