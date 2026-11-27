'use client';

import React from 'react';
import { Bell, CheckCircle2, X, Loader2, Check } from 'lucide-react';
import { useNotifications } from '@/hooks/pmp/useNotifications';

interface Props {
    onInvitationResponded?: () => void;
}

export default function NotificationsPopover({ onInvitationResponded }: Props) {
    const {
        isOpen,
        setIsOpen,
        notifications,
        deletingId,
        respondingId,
        unreadCount,
        handleOpen,
        handleDelete,
        handleRespondInvitation,
    } = useNotifications({ onInvitationResponded });

    return (
        <div className="relative">
            <button
                type="button"
                onClick={handleOpen}
                className={`p-3 rounded-2xl transition-all duration-200 relative cursor-pointer ${
                    isOpen
                        ? 'bg-[#1E5A7A]/30 text-[#38BDF8] border border-[#38BDF8]/30'
                        : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-100 border border-transparent'
                }`}
                title="Notifications"
            >
                <Bell size={20} strokeWidth={2} />
                {unreadCount > 0 && (
                    <span className="absolute top-2.5 right-2.5 w-2.5 h-2.5 bg-[#F43F5E] rounded-full border-2 border-[#080C14] animate-pulse" />
                )}
            </button>

            {isOpen && (
                <>
                    <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
                    <div className="absolute top-0 left-14 w-80 bg-[#131C2E] border border-white/[0.1] rounded-2xl shadow-2xl shadow-black/70 z-50 overflow-hidden animate-fade-in-up">
                        <div className="p-4 border-b border-white/[0.08] bg-white/[0.02] flex justify-between items-center">
                            <h3 className="font-extrabold text-slate-100 text-sm">Notifications</h3>
                            {unreadCount > 0 && (
                                <span className="bg-[#1E5A7A] text-white text-[10px] px-2 py-0.5 rounded-full font-bold">
                                    {unreadCount} New
                                </span>
                            )}
                        </div>
                        <div className="max-h-80 overflow-y-auto">
                            {notifications.length === 0 ? (
                                <p className="text-center p-6 text-sm text-slate-500 font-medium">No notifications yet.</p>
                            ) : (
                                notifications.map((notif: any) => {
                                    const invitationId = notif.metadata?.invitation_id;
                                    const isInvite =
                                        notif.metadata?.type === 'workspace_invitation' && !!invitationId;
                                    const isResponding = respondingId === notif.id;

                                    return (
                                        <div
                                            key={notif.id}
                                            className={`p-4 border-b border-white/[0.05] last:border-b-0 relative group transition-colors hover:bg-white/[0.04] ${
                                                notif.is_read ? 'bg-transparent' : 'bg-[#1E5A7A]/10'
                                            }`}
                                        >
                                            <div className="flex gap-3 pr-6">
                                                <div className="mt-0.5 text-[#38BDF8] shrink-0"><CheckCircle2 size={16} /></div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm font-bold text-slate-100 mb-0.5">{notif.title}</p>
                                                    <p className="text-xs text-slate-400 font-medium leading-relaxed">{notif.message}</p>

                                                    {isInvite && (
                                                        <div className="flex items-center gap-2 mt-3">
                                                            <button
                                                                type="button"
                                                                disabled={isResponding}
                                                                onClick={(e) => handleRespondInvitation(e, notif.id, invitationId, 'accept')}
                                                                className="flex-1 px-3 py-1.5 rounded-lg bg-[#1E5A7A] hover:bg-[#2A6B8F] text-white text-xs font-bold transition-colors flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer"
                                                            >
                                                                {isResponding ? (
                                                                    <Loader2 size={13} className="animate-spin" />
                                                                ) : (
                                                                    <>
                                                                        <Check size={13} /> Accept
                                                                    </>
                                                                )}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={isResponding}
                                                                onClick={(e) => handleRespondInvitation(e, notif.id, invitationId, 'decline')}
                                                                className="flex-1 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-[#B03052]/20 text-slate-300 hover:text-[#F43F5E] border border-white/[0.08] text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                                                            >
                                                                Decline
                                                            </button>
                                                        </div>
                                                    )}

                                                    <p className="text-[10px] font-bold text-slate-500 mt-2">
                                                        {new Date(notif.created_at).toLocaleString('en-GB', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}
                                                    </p>
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={(e) => handleDelete(e, notif.id)}
                                                disabled={deletingId === notif.id}
                                                className="absolute top-4 right-4 p-1.5 text-slate-500 hover:text-[#F43F5E] hover:bg-[#B03052]/15 rounded-lg opacity-0 group-hover:opacity-100 transition-all focus:opacity-100 cursor-pointer"
                                                title="Delete notification"
                                            >
                                                {deletingId === notif.id ? <Loader2 size={14} className="animate-spin text-[#F43F5E]" /> : <X size={14} strokeWidth={2.5} />}
                                            </button>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}