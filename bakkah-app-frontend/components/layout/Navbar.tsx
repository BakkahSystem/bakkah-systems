'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, ShieldCheck, User, LogOut } from 'lucide-react';
import Sidebar from './Sidebar';
import { SITE_DATA } from '@/constants/site';
import { useNavbarAuth } from '@/hooks/auth/useNavbarAuth';
import ConfirmModal from '@/components/ui/ConfirmModal';

export default function Navbar() {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [showLogoutModal, setShowLogoutModal] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const { user, isAdmin, isLoading, handleLogout } = useNavbarAuth();
    const pathname = usePathname();

    const confirmLogout = async () => {
        setIsLoggingOut(true);
        try {
            await handleLogout();
        } finally {
            setIsLoggingOut(false);
        }
    };

    const navLinkClass = (href: string) => {
        const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href);
        return `text-sm transition-colors ${
            isActive ? 'font-bold text-[#38BDF8]' : 'font-semibold text-slate-400 hover:text-slate-100'
        }`;
    };

    return (
        <>
            <header className="sticky top-0 z-40 w-full bg-[#0B0F1A]/85 backdrop-blur-xl border-b border-white/[0.07] transition-all duration-300">
                <div className="w-full px-6 sm:px-10 lg:px-16 h-20 flex items-center justify-between">
                    {/* Left: Menu + Logo */}
                    <div className="flex-1 flex items-center justify-start gap-4">
                        <button
                            onClick={() => setIsSidebarOpen(true)}
                            aria-label="Open menu"
                            className="p-2.5 rounded-xl text-slate-300 bg-white/[0.04] hover:bg-[#1E5A7A]/25 hover:text-[#38BDF8] transition-colors border border-white/[0.08]"
                        >
                            <Menu size={20} strokeWidth={1.75} />
                        </button>
                        <Link href={SITE_DATA.links.home} className="flex items-center transition-transform hover:scale-105">
                            <Image
                                src="/bakkah-logo.png"
                                alt={SITE_DATA.name}
                                width={160}
                                height={50}
                                className="h-9 sm:h-11 w-auto object-contain"
                                priority
                            />
                        </Link>
                    </div>

                    {/* Center: Nav Links */}
                    <nav className="hidden lg:flex items-center justify-center gap-9">
                        <Link href={SITE_DATA.links.home} className={navLinkClass(SITE_DATA.links.home)}>
                            Home
                        </Link>
                        <Link href={SITE_DATA.links.about} className={navLinkClass(SITE_DATA.links.about)}>
                            About Us
                        </Link>
                        <Link href={SITE_DATA.links.services} className={navLinkClass('/services')}>
                            Services
                        </Link>
                        <Link href={SITE_DATA.links.contact} className={navLinkClass(SITE_DATA.links.contact)}>
                            Contact
                        </Link>
                    </nav>

                    {/* Right: Auth / Profile */}
                    <div className="flex-1 flex items-center justify-end gap-4">
                        {!isLoading && (
                            user ? (
                                <div className="flex items-center gap-4 animate-fade-in-up">
                                    {isAdmin && (
                                        <Link
                                            href="/dashboard"
                                            className="hidden lg:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-[#F43F5E] bg-[#B03052]/15 hover:bg-[#B03052]/25 rounded-xl transition-colors border border-[#B03052]/30"
                                        >
                                            <ShieldCheck size={15} strokeWidth={2} /> Dashboard
                                        </Link>
                                    )}

                                    <div className="hidden sm:flex flex-col items-end">
                                        <span className="text-sm font-bold text-slate-100 leading-none mb-1">
                                            {user.user_metadata?.username || 'Welcome'}
                                        </span>
                                        <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest leading-none flex items-center gap-1">
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Online
                                        </span>
                                    </div>

                                    <div className="relative group cursor-pointer ml-1">
                                        <div className="w-10 h-10 bg-gradient-to-tr from-[#B03052] via-[#6B3E68] to-[#1E5A7A] text-white rounded-2xl flex items-center justify-center text-sm font-black shadow-lg border border-white/15 transition-transform group-hover:scale-105">
                                            {user.user_metadata?.username?.charAt(0).toUpperCase() || 'U'}
                                        </div>

                                        <div className="absolute right-0 mt-2 w-52 bg-[#131C2E] rounded-2xl shadow-2xl shadow-black/70 border border-white/[0.1] opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 origin-top-right scale-95 group-hover:scale-100">
                                            <div className="p-2">
                                                <div className="px-3 py-2.5 border-b border-white/[0.07] mb-1">
                                                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-0.5">Signed in as</p>
                                                    <p className="text-xs font-bold text-[#38BDF8] truncate">{user.email}</p>
                                                </div>

                                                <Link
                                                    href="/profile"
                                                    className="flex items-center gap-2.5 w-full text-left px-3 py-2 text-xs font-bold text-slate-300 hover:text-[#38BDF8] hover:bg-white/[0.05] rounded-xl transition-colors mb-1"
                                                >
                                                    <User size={14} strokeWidth={1.75} /> My Profile
                                                </Link>

                                                {isAdmin && (
                                                    <Link
                                                        href="/dashboard"
                                                        className="flex items-center gap-2.5 w-full text-left px-3 py-2 text-xs font-bold text-[#F43F5E] hover:bg-[#B03052]/15 rounded-xl transition-colors mb-1 lg:hidden"
                                                    >
                                                        <ShieldCheck size={14} strokeWidth={1.75} /> Dashboard
                                                    </Link>
                                                )}

                                                <button
                                                    onClick={() => setShowLogoutModal(true)}
                                                    className="flex items-center gap-2.5 w-full text-left px-3 py-2 text-xs font-bold text-slate-400 hover:text-[#F43F5E] hover:bg-[#B03052]/15 rounded-xl transition-colors cursor-pointer"
                                                >
                                                    <LogOut size={14} strokeWidth={1.75} /> Sign Out
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-center gap-3 animate-fade-in-up">
                                    <Link
                                        href={SITE_DATA.links.signIn}
                                        className="px-4 py-2 text-sm font-bold text-slate-300 hover:text-[#38BDF8] transition-colors hidden sm:block"
                                    >
                                        Sign In
                                    </Link>
                                    <Link
                                        href={SITE_DATA.links.signUp}
                                        className="px-5 py-2.5 text-sm font-bold text-white bg-gradient-to-r from-[#1E5A7A] to-[#2B7A9F] hover:brightness-110 rounded-xl shadow-lg shadow-[#1E5A7A]/25 transition-all hover:-translate-y-0.5"
                                    >
                                        Get Started
                                    </Link>
                                </div>
                            )
                        )}
                    </div>
                </div>
            </header>

            <Sidebar
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
                user={user}
                onLogout={() => {
                    setIsSidebarOpen(false);
                    setShowLogoutModal(true);
                }}
            />

            <ConfirmModal
                isOpen={showLogoutModal}
                onClose={() => setShowLogoutModal(false)}
                onConfirm={confirmLogout}
                title="Sign Out?"
                description="Are you sure you want to sign out of your Bakkah Systems account?"
                confirmText="Yes, Sign Out"
                variant="danger"
                icon={<LogOut size={24} strokeWidth={1.75} />}
                isLoading={isLoggingOut}
            />
        </>
    );
}