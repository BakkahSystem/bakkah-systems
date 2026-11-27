'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { Save, Loader2, Phone, Mail, Settings } from 'lucide-react';
import { AdminContactService } from '@/services/admin.service';
import { ServiceContact } from '@/types/admin.types';
import { supabase } from '@/lib/supabase';
import { pmpCache } from '@/lib/pmpCache';
import { useToast } from '@/hooks/shared/useToast';
import Toast from '@/components/ui/Toast';

export default function SingleContactPage() {
    const params = useParams();
    const serviceName = params.service as string;
    const cacheKey = `admin_contact_${serviceName}`;
    const cached = pmpCache.get<ServiceContact>(cacheKey);

    const [contact, setContact] = useState<ServiceContact>(cached || { service_name: serviceName, email: '', phone: '' });
    const [isLoading, setIsLoading] = useState(!cached);
    const [isSaving, setIsSaving] = useState(false);
    const [token, setToken] = useState<string>('');
    const { toast, showToast } = useToast(3000);

    useEffect(() => {
        const loadData = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.access_token) {
                setToken(session.access_token);
                try {
                    const data = await AdminContactService.getAdminContacts(session.access_token);
                    const found = data.find(d => d.service_name === serviceName);
                    if (found) {
                        setContact(found);
                        pmpCache.set(cacheKey, found);
                    }
                } catch (error) {
                    console.error(error);
                }
            }
            setIsLoading(false);
        };
        loadData();
    }, [serviceName, cacheKey]);

    const handleSave = async () => {
        if (!token) return;
        setIsSaving(true);
        try {
            await AdminContactService.updateContact(token, contact);
            pmpCache.set(cacheKey, contact);
            showToast('Settings saved successfully!', 'success');
        } catch (error) {
            console.error(error);
            showToast('Failed to save settings. Please try again.', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) {
        return (
            <div className="flex justify-center p-20">
                <Loader2 className="animate-spin text-[#38BDF8] w-8 h-8" strokeWidth={1.75} />
            </div>
        );
    }

    const pageTitle = serviceName === 'fullstack' ? 'Fullstack Team Contacts' : 'AI Solutions Contacts';

    return (
        <div className="p-8 max-w-4xl mx-auto animate-fade-in-up relative">
            <Toast toast={toast} />

            <div className="mb-8 border-b border-white/[0.07] pb-6">
                <h2 className="text-2xl sm:text-3xl font-black text-slate-100 flex items-center gap-3 capitalize tracking-tight">
                    <Settings className="text-[#38BDF8]" size={28} strokeWidth={1.75} />
                    {pageTitle}
                </h2>
                <p className="text-slate-400 mt-1.5 text-sm font-medium">
                    Update the public contact information for the {serviceName} department.
                </p>
            </div>

            <div className="bg-[#111827] border border-white/[0.08] rounded-3xl p-8 md:p-10 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 left-0 w-1.5 h-full bg-gradient-to-b from-[#38BDF8] to-[#1E5A7A]" />

                <div className="space-y-6">
                    <div>
                        <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                            Public Email Address
                        </label>
                        <div className="relative">
                            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} strokeWidth={1.75} />
                            <input
                                type="email"
                                value={contact.email}
                                onChange={(e) => setContact({ ...contact, email: e.target.value })}
                                className="w-full pl-12 pr-4 py-3.5 bg-[#0B0F1A] border border-white/[0.1] rounded-xl text-sm font-bold text-slate-100 focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/15 transition-all"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                            Public Phone Number
                        </label>
                        <div className="relative">
                            <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} strokeWidth={1.75} />
                            <input
                                type="text"
                                value={contact.phone}
                                onChange={(e) => setContact({ ...contact, phone: e.target.value })}
                                className="w-full pl-12 pr-4 py-3.5 bg-[#0B0F1A] border border-white/[0.1] rounded-xl text-sm font-bold text-slate-100 focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/15 transition-all"
                            />
                        </div>
                    </div>
                </div>

                <div className="mt-10 pt-6 border-t border-white/[0.07] flex justify-end">
                    <button
                        onClick={handleSave}
                        disabled={isSaving}
                        className="px-7 py-3.5 bg-gradient-to-r from-[#1E5A7A] to-[#2B7A9F] hover:brightness-110 text-white rounded-xl text-sm font-bold shadow-lg shadow-[#1E5A7A]/25 transition-all flex items-center gap-2 disabled:opacity-60"
                    >
                        {isSaving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                        Save Settings
                    </button>
                </div>
            </div>
        </div>
    );
}