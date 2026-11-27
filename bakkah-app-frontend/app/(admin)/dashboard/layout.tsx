'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Users, Code2, Cpu, Home, ShieldCheck, Loader2, Image as ImageIcon, LayoutDashboard } from 'lucide-react';
import { supabase } from '@/lib/supabase';

export default function AdminDashboardLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const router = useRouter();
    const [isAuthorized, setIsAuthorized] = useState(false);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const checkAuth = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session?.user) {
                router.push('/');
                return;
            }
            const { data: profile } = await supabase
                .from('profiles')
                .select('role')
                .eq('id', session.user.id)
                .single();

            if (profile?.role !== 'admin') {
                router.push('/');
                return;
            }
            setIsAuthorized(true);
            setIsLoading(false);
        };
        checkAuth();
    }, [router]);

    if (isLoading) {
        return (
            <div className="pmp-dark min-h-screen bg-[#0B0F1A] flex items-center justify-center">
                <Loader2 className="w-9 h-9 animate-spin text-[#38BDF8]" strokeWidth={1.75} />
            </div>
        );
    }

    if (!isAuthorized) return null;

    const navItems = [
        { name: 'Overview', href: '/dashboard', icon: <LayoutDashboard size={18} strokeWidth={1.75} /> },
        { name: 'Users Management', href: '/dashboard/users', icon: <Users size={18} strokeWidth={1.75} /> },
        { name: 'Fullstack Contacts', href: '/dashboard/contacts/fullstack', icon: <Code2 size={18} strokeWidth={1.75} /> },
        { name: 'AI Contacts', href: '/dashboard/contacts/ai', icon: <Cpu size={18} strokeWidth={1.75} /> },
        { name: 'Furniture Portfolio', href: '/dashboard/furniture', icon: <ImageIcon size={18} strokeWidth={1.75} /> },
    ];

    return (
        <div className="pmp-dark h-screen overflow-hidden bg-[#0B0F1A] text-slate-200 flex font-sans selection:bg-[#1E5A7A] selection:text-white">
            {/* Sidebar */}
            <aside className="w-64 h-full bg-[#0E1422] border-r border-white/[0.07] flex flex-col shrink-0">
                <div className="h-20 flex items-center gap-3 px-6 border-b border-white/[0.07] shrink-0">
                    <div className="w-9 h-9 rounded-xl bg-[#B03052]/20 border border-[#B03052]/30 flex items-center justify-center text-[#F43F5E]">
                        <ShieldCheck size={20} strokeWidth={2} />
                    </div>
                    <span className="font-black text-slate-100 text-base uppercase tracking-wider">Admin Panel</span>
                </div>

                <nav className="flex-1 py-6 px-3.5 space-y-1.5 overflow-y-auto">
                    {navItems.map((item) => {
                        const isActive = pathname === item.href;
                        return (
                            <Link
                                key={item.name}
                                href={item.href}
                                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${
                                    isActive
                                        ? 'bg-[#1E5A7A]/25 text-[#38BDF8] border border-[#38BDF8]/30 shadow-[0_0_20px_rgba(56,189,248,0.12)]'
                                        : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100 border border-transparent'
                                }`}
                            >
                                {item.icon}
                                {item.name}
                            </Link>
                        );
                    })}
                </nav>

                <div className="p-4 border-t border-white/[0.07] shrink-0 mt-auto">
                    <Link
                        href="/"
                        className="flex items-center justify-center gap-2 w-full py-3 px-4 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 rounded-xl text-sm font-bold transition-colors border border-white/[0.08]"
                    >
                        <Home size={17} strokeWidth={1.75} />
                        Back to Website
                    </Link>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 h-full overflow-y-auto bg-[#0B0F1A] relative">
                <div className="pointer-events-none absolute -top-24 left-1/3 w-[500px] h-[220px] bg-[#1E5A7A]/15 blur-[130px] rounded-full" />
                <div className="relative z-10">{children}</div>
            </main>
        </div>
    );
}