'use client';

import React, { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { PmpService } from '@/services/pmp.service';
import { Check, X, Loader2, MailOpen } from 'lucide-react';
import Link from 'next/link';

export default function InvitationPage() {
    const params = useParams();
    const router = useRouter();
    const tokenId = params.id as string;

    const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
    const [message, setMessage] = useState('');

    const handleResponse = async (action: 'accept' | 'decline') => {
        setStatus('loading');
        try {
            await PmpService.respondToInvitation(tokenId, action);
            setStatus('success');
            setMessage(action === 'accept' ? 'Welcome to the workspace!' : 'Invitation declined.');

            if (action === 'accept') {
                setTimeout(() => router.push('/pmp'), 2000);
            }
        } catch (error: any) {
            setStatus('error');
            setMessage(error.message || 'Something went wrong.');
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#0B0F1A] p-4">
            <div className="bg-[#131C2E] rounded-3xl shadow-2xl w-full max-w-md p-8 text-center border border-white/[0.1] animate-fade-in-up">
                <div className="w-20 h-20 bg-[#1E5A7A]/25 border border-[#38BDF8]/30 text-[#38BDF8] rounded-full flex items-center justify-center mx-auto mb-6 shadow-[0_0_25px_rgba(56,189,248,0.2)]">
                    <MailOpen size={36} strokeWidth={2} />
                </div>

                <h1 className="text-2xl font-black text-slate-100 mb-2">Workspace Invitation</h1>
                <p className="text-slate-400 text-sm font-medium mb-8">
                    You have been invited to collaborate on Bakkah PMP.
                </p>

                {status === 'idle' && (
                    <div className="flex flex-col gap-3">
                        <button
                            onClick={() => handleResponse('accept')}
                            className="w-full py-3.5 bg-[#1E5A7A] hover:bg-[#2A6B8F] text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-colors shadow-lg"
                        >
                            <Check size={18} strokeWidth={3} /> Accept Invitation
                        </button>
                        <button
                            onClick={() => handleResponse('decline')}
                            className="w-full py-3.5 bg-[#B03052]/15 hover:bg-[#B03052]/25 text-[#F43F5E] border border-[#B03052]/30 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors"
                        >
                            <X size={18} strokeWidth={3} /> Decline
                        </button>
                    </div>
                )}

                {status === 'loading' && (
                    <div className="py-8 flex flex-col items-center justify-center gap-3">
                        <Loader2 className="w-8 h-8 text-[#38BDF8] animate-spin" />
                        <p className="text-slate-400 font-bold text-sm">Processing...</p>
                    </div>
                )}

                {status === 'success' && (
                    <div className="py-6">
                        <div className="w-12 h-12 bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 rounded-full flex items-center justify-center mx-auto mb-4">
                            <Check size={24} strokeWidth={3} />
                        </div>
                        <p className="text-lg font-bold text-slate-100">{message}</p>
                        <p className="text-sm text-slate-400 mt-2">Redirecting you shortly...</p>
                    </div>
                )}

                {status === 'error' && (
                    <div className="py-6">
                        <div className="w-12 h-12 bg-[#B03052]/15 border border-[#B03052]/30 text-[#F43F5E] rounded-full flex items-center justify-center mx-auto mb-4">
                            <X size={24} strokeWidth={3} />
                        </div>
                        <p className="text-lg font-bold text-slate-100 mb-4">{message}</p>
                        <Link href="/pmp" className="text-[#38BDF8] font-bold hover:underline">
                            Return to Dashboard
                        </Link>
                    </div>
                )}
            </div>
        </div>
    );
}