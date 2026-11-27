'use client';

import React, { useState } from 'react';
import { Loader2, User, Lock, Save, Mail, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useProfile } from '@/hooks/auth/useProfile';
import Toast from '@/components/ui/Toast';

export default function ProfilePage() {
    const profile = useProfile();
    const [showPassword, setShowPassword] = useState(false);

    if (profile.isLoading) {
        return (
            <div className="bg-[#0B0F1A] min-h-[80vh] py-14 px-4 sm:px-6">
                <div className="max-w-4xl mx-auto space-y-8 animate-pulse">
                    <div className="h-32 bg-[#111827] rounded-3xl border border-white/[0.06]" />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
                        <div className="h-80 bg-[#111827] rounded-3xl border border-white/[0.06]" />
                        <div className="h-80 bg-[#111827] rounded-3xl border border-white/[0.06]" />
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="relative bg-[#0B0F1A] min-h-[85vh] py-14 px-4 sm:px-6 overflow-hidden">
            {/* Ambient Glows */}
            <div className="pointer-events-none absolute -top-24 left-1/4 w-[480px] h-[240px] bg-[#1E5A7A]/20 blur-[130px] rounded-full" />
            <div className="pointer-events-none absolute bottom-0 right-1/4 w-[400px] h-[240px] bg-[#B03052]/15 blur-[130px] rounded-full" />

            <Toast toast={profile.toast} />

            <div className="max-w-4xl mx-auto space-y-8 animate-fade-in-up relative z-10">
                {/* Header Banner */}
                <div className="bg-gradient-to-br from-[#131C2E] via-[#111827] to-[#0E1422] rounded-3xl p-7 sm:p-8 border border-white/[0.08] shadow-xl flex flex-col sm:flex-row sm:items-center gap-6">
                    <div className="relative shrink-0">
                        <div className="w-20 h-20 bg-gradient-to-tr from-[#B03052] via-[#6B3E68] to-[#1E5A7A] text-white rounded-3xl flex items-center justify-center text-3xl font-black shadow-lg border border-white/15">
                            {profile.username.charAt(0).toUpperCase() || 'U'}
                        </div>
                        <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-400 rounded-full border-2 border-[#111827]" />
                    </div>

                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <h1 className="text-2xl sm:text-3xl font-black text-slate-100 tracking-tight truncate">
                                {profile.username || 'My Profile'}
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                                <ShieldCheck size={11} /> Verified
                            </span>
                        </div>
                        <p className="text-slate-400 text-sm font-medium mt-1 truncate">
                            {profile.user?.email}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                            Manage your personal information and account security settings.
                        </p>
                    </div>
                </div>

                {/* Settings Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
                    {/* Personal Information */}
                    <div className="bg-[#111827] rounded-3xl p-7 sm:p-8 border border-white/[0.08] shadow-xl relative overflow-hidden flex flex-col">
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#38BDF8] to-[#1E5A7A]" />
                        <h2 className="text-lg font-extrabold text-slate-100 flex items-center gap-2.5 mb-6">
                            <div className="w-9 h-9 rounded-xl bg-[#1E5A7A]/25 border border-[#38BDF8]/25 text-[#38BDF8] flex items-center justify-center">
                                <User size={18} strokeWidth={1.75} />
                            </div>
                            Personal Information
                        </h2>

                        <form onSubmit={profile.handleUpdateProfile} className="space-y-5 flex-1 flex flex-col">
                            <div>
                                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                                    Email Address
                                </label>
                                <div className="relative">
                                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={16} strokeWidth={1.75} />
                                    <input
                                        type="email"
                                        disabled
                                        value={profile.user?.email || ''}
                                        className="w-full pl-10 pr-4 py-3.5 bg-[#0B0F1A]/60 border border-white/[0.06] rounded-xl text-sm text-slate-500 font-medium cursor-not-allowed"
                                    />
                                </div>
                                <p className="text-[11px] text-slate-500 mt-1.5">Email address cannot be changed.</p>
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                                    Username
                                </label>
                                <input
                                    type="text"
                                    value={profile.username}
                                    onChange={e => profile.setUsername(e.target.value)}
                                    className="w-full px-4 py-3.5 bg-[#0B0F1A] border border-white/[0.1] rounded-xl outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/15 transition-all text-sm font-bold text-slate-100"
                                />
                            </div>

                            <button
                                disabled={profile.isSavingUser || !profile.isProfileDirty}
                                type="submit"
                                className="w-full mt-auto py-3.5 bg-gradient-to-r from-[#1E5A7A] to-[#2B7A9F] hover:brightness-110 text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-[#1E5A7A]/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {profile.isSavingUser ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} strokeWidth={2} />}
                                Save Profile
                            </button>
                        </form>
                    </div>

                    {/* Security Settings */}
                    <div className="bg-[#111827] rounded-3xl p-7 sm:p-8 border border-white/[0.08] shadow-xl relative overflow-hidden flex flex-col">
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#F43F5E] to-[#B03052]" />
                        <h2 className="text-lg font-extrabold text-slate-100 flex items-center gap-2.5 mb-6">
                            <div className="w-9 h-9 rounded-xl bg-[#B03052]/20 border border-[#B03052]/30 text-[#F43F5E] flex items-center justify-center">
                                <Lock size={18} strokeWidth={1.75} />
                            </div>
                            Security Settings
                        </h2>

                        <form onSubmit={profile.handleUpdatePassword} className="space-y-5 flex-1 flex flex-col">
                            <div>
                                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                                    New Password
                                </label>
                                <div className="relative">
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        placeholder="Enter new password"
                                        value={profile.password}
                                        onChange={e => profile.setPassword(e.target.value)}
                                        className="w-full pl-4 pr-11 py-3.5 bg-[#0B0F1A] border border-white/[0.1] rounded-xl outline-none focus:border-[#F43F5E] focus:ring-2 focus:ring-[#F43F5E]/15 transition-all text-sm font-bold text-slate-100 placeholder-slate-500"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(prev => !prev)}
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                                    >
                                        {showPassword ? <EyeOff size={17} strokeWidth={1.75} /> : <Eye size={17} strokeWidth={1.75} />}
                                    </button>
                                </div>
                                <p className="text-[11px] text-slate-500 mt-1.5">Must be at least 6 characters long.</p>
                            </div>

                            <button
                                disabled={profile.isSavingPass || profile.password.length < 6}
                                type="submit"
                                className="w-full mt-auto py-3.5 bg-gradient-to-r from-[#B03052] to-[#C9385E] hover:brightness-110 text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-[#B03052]/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {profile.isSavingPass ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} strokeWidth={2} />}
                                Update Password
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}