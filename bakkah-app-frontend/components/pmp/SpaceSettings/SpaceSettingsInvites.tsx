'use client';

import React, { useState, useMemo } from 'react';
import { Mail, ChevronDown, Send, Loader2, Clock } from 'lucide-react';
import { PmpService } from '@/services/pmp.service';
import { Invitation } from '@/types/pmp.types';

interface Props {
    spaceId: string;
    invitations: Invitation[];
    setInvitations: React.Dispatch<React.SetStateAction<Invitation[]>>;
    setMessage: React.Dispatch<React.SetStateAction<{ type: string; text: string }>>;
}

export default function SpaceSettingsInvites({ spaceId, invitations, setInvitations, setMessage }: Props) {
    const [email, setEmail] = useState('');
    const [role, setRole] = useState('member');
    const [isRoleOpen, setIsRoleOpen] = useState(false);
    const [isInviting, setIsInviting] = useState(false);

    const uniqueInvitations = useMemo(() => {
        const seen = new Set<string>();
        return (invitations || []).filter((inv) => {
            const id = String(inv.id || '').trim();
            if (!id || seen.has(id)) return false;
            seen.add(id);
            return true;
        });
    }, [invitations]);

    const handleInvite = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email.trim()) return;
        setIsInviting(true);
        setMessage({ type: '', text: '' });
        try {
            const newInvite = await PmpService.inviteUser({ space_id: spaceId, email: email.trim(), role });
            setInvitations(prev => [newInvite, ...prev]);
            setEmail('');
            setRole('member');
            setMessage({ type: 'success', text: 'Invitation sent successfully!' });
        } catch (error: any) {
            setMessage({ type: 'error', text: error.message || 'Failed to send invite.' });
        } finally {
            setIsInviting(false);
        }
    };

    return (
        <div className="space-y-6 animate-fade-in-up">
            <form onSubmit={handleInvite} className="bg-[#131C2E] p-5 rounded-2xl border border-white/[0.08] flex flex-col sm:flex-row items-end gap-3 relative z-20">
                <div className="flex-1 w-full">
                    <label className="block text-[11px] font-extrabold text-slate-400 uppercase tracking-wider mb-2">Email Address</label>
                    <div className="relative">
                        <Mail className="absolute left-3.5 top-3 text-slate-500" size={16} />
                        <input
                            type="email"
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                            placeholder="colleague@bakkah.com"
                            className="w-full pl-10 pr-4 py-2.5 bg-[#0B0F1A] border border-white/[0.1] rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#38BDF8] transition-all font-medium
    [&:-webkit-autofill]:shadow-[inset_0_0_0px_1000px_#0B0F1A]
    [&:-webkit-autofill]:[-webkit-text-fill-color:#f1f5f9]
    [&:-webkit-autofill:hover]:shadow-[inset_0_0_0px_1000px_#0B0F1A]
    [&:-webkit-autofill:focus]:shadow-[inset_0_0_0px_1000px_#0B0F1A]
    [color-scheme:dark]"
                            required
                        />
                    </div>
                </div>
                <div className="w-full sm:w-1/3 relative">
                    <label className="block text-[11px] font-extrabold text-slate-400 uppercase tracking-wider mb-2">Role</label>
                    <div onClick={() => setIsRoleOpen(!isRoleOpen)} className="flex items-center justify-between w-full px-4 py-2.5 bg-[#0B0F1A] border border-white/[0.1] rounded-xl text-sm font-bold text-slate-100 hover:border-[#38BDF8]/50 transition-all cursor-pointer select-none">
                        <span className="capitalize">{role}</span>
                        <ChevronDown size={15} className={`text-slate-400 transition-transform ${isRoleOpen ? 'rotate-180' : ''}`} />
                    </div>
                    {isRoleOpen && (
                        <>
                            <div className="fixed inset-0 z-30" onClick={() => setIsRoleOpen(false)} />
                            <div className="absolute top-full left-0 mt-2 w-full bg-[#151F33] border border-white/[0.1] rounded-xl shadow-2xl shadow-black/70 z-50 py-1.5 animate-fade-in-up">
                                {['admin', 'manager', 'member', 'guest'].map((r) => (
                                    <div key={r} onClick={() => { setRole(r); setIsRoleOpen(false); }} className={`px-4 py-2.5 cursor-pointer hover:bg-white/[0.06] transition-colors text-sm font-bold capitalize ${role === r ? 'text-[#38BDF8] bg-[#1E5A7A]/20' : 'text-slate-200'}`}>{r}</div>
                                ))}
                            </div>
                        </>
                    )}
                </div>
                <button type="submit" disabled={isInviting || !email.trim()} className="w-full sm:w-auto px-6 py-2.5 bg-[#1E5A7A] hover:bg-[#2A6B8F] text-white rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-60">
                    {isInviting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Invite
                </button>
            </form>

            <div className="relative z-10">
                <h3 className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider mb-3">Pending Invitations</h3>
                {uniqueInvitations.length === 0 ? (
                    <p className="text-sm text-slate-500 font-medium p-4 text-center border border-dashed border-white/[0.1] rounded-xl bg-[#131C2E]/40">No pending invitations.</p>
                ) : (
                    <div className="bg-[#131C2E] border border-white/[0.08] rounded-2xl">
                        {uniqueInvitations.map((inv, idx) => (
                            <div key={`inv-${inv.id}-${idx}`} className="flex items-center justify-between p-4 border-b border-white/[0.06] last:border-b-0 hover:bg-white/[0.03] transition-colors">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-amber-500/15 flex items-center justify-center text-amber-400 border border-amber-500/25"><Clock size={18} /></div>
                                    <div>
                                        <p className="text-sm font-bold text-slate-100">{inv.email}</p>
                                        <p className="text-[11px] font-bold text-slate-400">Invited as <span className="capitalize text-slate-300">{inv.role}</span></p>
                                    </div>
                                </div>
                                <span className="px-3 py-1 bg-amber-500/15 text-amber-400 text-xs font-bold rounded-lg border border-amber-500/25">Pending</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}