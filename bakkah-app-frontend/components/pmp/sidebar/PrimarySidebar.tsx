'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { pmpCache } from '@/lib/pmpCache';
import { LayoutDashboard, FolderKanban, CheckSquare, LogOut } from 'lucide-react';
import NotificationsPopover from '@/components/pmp/sidebar/NotificationsPopover';

interface Props {
    isSidebarOpen: boolean;
    setIsSidebarOpen: (val: boolean) => void;
    pathname: string;
}

export default function PrimarySidebar({ isSidebarOpen, setIsSidebarOpen, pathname }: Props) {
    const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
    const router = useRouter();

    const handleConfirmLogout = async () => {
        pmpCache.clear();
        await supabase.auth.signOut();
        router.push('/signin');
    };

    const navItemClass = (active: boolean) =>
        `relative group p-3 rounded-2xl transition-all duration-200 flex items-center justify-center ${
            active
                ? 'bg-gradient-to-br from-[#1E5A7A]/40 to-[#1E5A7A]/15 text-[#38BDF8] border border-[#38BDF8]/30 shadow-[0_0_20px_rgba(56,189,248,0.18)]'
                : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-100 border border-transparent'
        }`;

    return (
        <>
            <aside className="w-[74px] bg-gradient-to-b from-[#0A101F] via-[#080D18] to-[#060911] flex flex-col items-center py-5 border-r border-white/[0.07] shrink-0 z-30 relative">
                {/* Brand Logo */}
                <Link
                    href="/"
                    className="mb-7 p-2 rounded-2xl bg-gradient-to-br from-white/[0.06] to-white/[0.01] border border-white/[0.08] hover:border-[#38BDF8]/40 transition-all hover:scale-105 shadow-lg"
                    title="Company Home"
                >
                    <Image src="/logo.png" alt="Bakkah" width={30} height={30} className="object-contain" />
                </Link>

                {/* Main Navigation */}
                <nav className="flex flex-col gap-3 w-full items-center">
                    <Link href="/pmp" className={navItemClass(pathname === '/pmp')}>
                        {pathname === '/pmp' && (
                            <span className="absolute -left-[13px] top-1/2 -translate-y-1/2 w-1 h-6 bg-[#38BDF8] rounded-r-full shadow-[0_0_10px_#38BDF8]" />
                        )}
                        <LayoutDashboard size={20} strokeWidth={1.75} />
                        <span className="pointer-events-none absolute left-16 px-2.5 py-1 rounded-lg bg-[#151F33] border border-white/10 text-xs font-bold text-slate-100 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-xl z-50">
                            Dashboard
                        </span>
                    </Link>

                    <Link href="/pmp/my-tasks" className={navItemClass(pathname === '/pmp/my-tasks')}>
                        {pathname === '/pmp/my-tasks' && (
                            <span className="absolute -left-[13px] top-1/2 -translate-y-1/2 w-1 h-6 bg-[#38BDF8] rounded-r-full shadow-[0_0_10px_#38BDF8]" />
                        )}
                        <CheckSquare size={20} strokeWidth={1.75} />
                        <span className="pointer-events-none absolute left-16 px-2.5 py-1 rounded-lg bg-[#151F33] border border-white/10 text-xs font-bold text-slate-100 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-xl z-50">
                            My Tasks
                        </span>
                    </Link>

                    <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className={navItemClass(isSidebarOpen)}>
                        {isSidebarOpen && (
                            <span className="absolute -left-[13px] top-1/2 -translate-y-1/2 w-1 h-6 bg-[#38BDF8] rounded-r-full shadow-[0_0_10px_#38BDF8]" />
                        )}
                        <FolderKanban size={20} strokeWidth={1.75} />
                        <span className="pointer-events-none absolute left-16 px-2.5 py-1 rounded-lg bg-[#151F33] border border-white/10 text-xs font-bold text-slate-100 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-xl z-50">
                            Workspaces
                        </span>
                    </button>

                    <div className="w-8 h-px bg-white/[0.07] my-1" />

                    <NotificationsPopover />
                </nav>

                {/* Bottom Actions */}
                <div className="mt-auto flex flex-col gap-3 w-full items-center pb-2">
                    <button
                        onClick={() => setIsLogoutModalOpen(true)}
                        className="relative group p-3 rounded-2xl transition-all duration-200 flex items-center justify-center text-slate-400 hover:bg-[#B03052]/20 hover:text-[#F43F5E]"
                    >
                        <LogOut size={20} strokeWidth={1.75} className="group-hover:scale-110 transition-transform" />
                        <span className="pointer-events-none absolute left-16 px-2.5 py-1 rounded-lg bg-[#151F33] border border-white/10 text-xs font-bold text-rose-300 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-xl z-50">
                            Log Out
                        </span>
                    </button>

                    <div className="relative mt-1 cursor-pointer group">
                        <div className="w-10 h-10 bg-gradient-to-tr from-[#B03052] via-[#6B3E68] to-[#1E5A7A] rounded-2xl flex items-center justify-center font-black text-white shadow-lg border border-white/15 group-hover:scale-105 transition-transform text-xs">
                            US
                        </div>
                        <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border-2 border-[#060911]" />
                    </div>
                </div>
            </aside>

            {isLogoutModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity" onClick={() => setIsLogoutModalOpen(false)} />

                    <div className="relative bg-[#131C2E] border border-white/[0.1] rounded-3xl shadow-2xl w-full max-w-sm p-8 text-center animate-fade-in-up z-10">
                        <div className="w-16 h-16 bg-[#B03052]/15 text-[#F43F5E] rounded-2xl flex items-center justify-center mx-auto mb-5 border border-[#B03052]/30">
                            <LogOut size={30} strokeWidth={1.75} className="ml-1" />
                        </div>
                        <h3 className="text-2xl font-black text-slate-100 mb-2">Log Out?</h3>
                        <p className="text-sm text-slate-400 font-medium mb-8 leading-relaxed">
                            Are you sure you want to log out of your account?
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setIsLogoutModalOpen(false)}
                                className="flex-1 px-5 py-3.5 bg-white/[0.05] text-slate-300 font-bold rounded-xl hover:bg-white/[0.1] transition-colors border border-white/[0.08]"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmLogout}
                                className="flex-1 px-5 py-3.5 bg-[#B03052] text-white font-bold rounded-xl hover:bg-[#932643] transition-colors shadow-lg shadow-[#B03052]/20"
                            >
                                Yes, Log Out
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}