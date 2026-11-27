'use client';

import { useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { X, Home, FolderKanban, FileStack, Code2, Cpu, Armchair, LogOut, ArrowRight } from 'lucide-react';
import { SITE_DATA } from '@/constants/site';



interface SidebarProps {
    isOpen: boolean;
    onClose: () => void;
    user: any;
    onLogout: () => void;
}

export default function Sidebar({ isOpen, onClose, user, onLogout }: SidebarProps) {
    useEffect(() => {
        if (!isOpen) return;
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const linkClass = "flex items-center gap-3 px-3.5 py-2.5 text-sm font-semibold text-slate-300 hover:text-[#38BDF8] hover:bg-white/[0.05] rounded-xl transition-colors";

    return (
        <div className="fixed inset-0 z-50 flex">
            <div className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity" onClick={onClose} />

            <aside className="relative w-80 bg-[#0E1422] border-r border-white/[0.08] h-full shadow-2xl flex flex-col z-10 animate-fade-in-up">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-5 border-b border-white/[0.07] bg-[#131C2E]">
                    <Image src="/bakkah-logo.png" alt={SITE_DATA.name} width={140} height={45} className="h-9 w-auto object-contain" />
                    <button
                        onClick={onClose}
                        aria-label="Close menu"
                        className="p-2 text-slate-400 hover:text-[#F43F5E] hover:bg-[#B03052]/15 rounded-xl transition-colors"
                    >
                        <X size={18} strokeWidth={2} />
                    </button>
                </div>

                {/* Profile Banner */}
                {user && (
                    <Link
                        href="/profile"
                        onClick={onClose}
                        className="block p-5 border-b border-white/[0.07] bg-gradient-to-br from-[#1E5A7A]/15 to-transparent hover:from-[#1E5A7A]/25 transition-colors group"
                    >
                        <div className="flex items-center gap-3.5">
                            <div className="w-11 h-11 bg-gradient-to-tr from-[#B03052] via-[#6B3E68] to-[#1E5A7A] text-white rounded-2xl flex items-center justify-center text-base font-black shadow-md group-hover:scale-105 transition-transform shrink-0">
                                {user.user_metadata?.username?.charAt(0).toUpperCase() || 'U'}
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-bold text-slate-100 group-hover:text-[#38BDF8] transition-colors truncate">
                                    {user.user_metadata?.username || 'Bakkah User'}
                                </p>
                                <p className="text-xs text-slate-400 truncate">{user.email}</p>
                                <p className="text-[10px] text-[#38BDF8] font-bold mt-1 uppercase tracking-wider inline-flex items-center gap-1">
                                    View Profile <ArrowRight size={10} />
                                </p>
                            </div>
                        </div>
                    </Link>
                )}

                {/* Navigation */}
                <div className="p-5 space-y-6 flex-1 overflow-y-auto">
                    <div>
                        <Link
                            href={SITE_DATA.links.home}
                            onClick={onClose}
                            className="flex items-center gap-3 px-3.5 py-2.5 text-sm font-bold text-[#38BDF8] bg-[#1E5A7A]/20 border border-[#38BDF8]/25 rounded-xl hover:bg-[#1E5A7A]/30 transition-colors"
                        >
                            <Home size={16} strokeWidth={1.75} /> Home
                        </Link>
                    </div>

                    <div>
                        <h3 className="text-[10px] font-black text-[#F43F5E] uppercase tracking-widest mb-2.5 px-2">
                            Tools & Productivity
                        </h3>
                        <ul className="space-y-1">
                            <li>
                                <Link href="/pmp" onClick={onClose} className={linkClass}>
                                    <FolderKanban size={16} strokeWidth={1.75} className="text-[#38BDF8]" /> PMP Task Management
                                </Link>
                            </li>
                            <li>
                                <Link href={SITE_DATA.links.pdfMerger} onClick={onClose} className={linkClass}>
                                    <FileStack size={16} strokeWidth={1.75} className="text-[#38BDF8]" /> PDF Merger
                                </Link>
                            </li>
                        </ul>
                    </div>

                    <div>
                        <h3 className="text-[10px] font-black text-[#F43F5E] uppercase tracking-widest mb-2.5 px-2">
                            Tech Teams
                        </h3>
                        <ul className="space-y-1">
                            <li>
                                <Link href={SITE_DATA.links.fullstack} onClick={onClose} className={linkClass}>
                                    <Code2 size={16} strokeWidth={1.75} className="text-[#38BDF8]" /> Full Stack Support
                                </Link>
                            </li>
                            <li>
                                <Link href={SITE_DATA.links.ai} onClick={onClose} className={linkClass}>
                                    <Cpu size={16} strokeWidth={1.75} className="text-[#38BDF8]" /> AI Support
                                </Link>
                            </li>
                        </ul>
                    </div>

                    <div>
                        <h3 className="text-[10px] font-black text-[#F43F5E] uppercase tracking-widest mb-2.5 px-2">
                            Design & Decor
                        </h3>
                        <ul className="space-y-1">
                            <li>
                                <Link href="/services/furniture" onClick={onClose} className={linkClass}>
                                    <Armchair size={16} strokeWidth={1.75} className="text-[#38BDF8]" /> Bakkah Furniture
                                </Link>
                            </li>
                        </ul>
                    </div>
                </div>

                {/* Footer Actions */}
                {user ? (
                    <div className="p-5 border-t border-white/[0.07] bg-[#0B0F1A]">
                        <button
                            onClick={() => { onLogout(); onClose(); }}
                            className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-[#F43F5E] bg-[#B03052]/15 border border-[#B03052]/30 hover:bg-[#B03052] hover:text-white rounded-xl transition-all"
                        >
                            <LogOut size={16} strokeWidth={1.75} /> Sign Out
                        </button>
                    </div>
                ) : (
                    <div className="p-5 border-t border-white/[0.07] bg-[#0B0F1A] flex flex-col gap-2.5">
                        <Link
                            href={SITE_DATA.links.signIn}
                            onClick={onClose}
                            className="w-full text-center px-4 py-3 text-sm font-bold text-slate-200 border border-white/[0.1] rounded-xl hover:bg-white/[0.05] transition-colors"
                        >
                            Sign In
                        </Link>
                        <Link
                            href={SITE_DATA.links.signUp}
                            onClick={onClose}
                            className="w-full text-center px-4 py-3 text-sm font-bold text-white bg-gradient-to-r from-[#1E5A7A] to-[#2B7A9F] rounded-xl shadow-lg hover:brightness-110 transition-all"
                        >
                            Create Account
                        </Link>
                    </div>
                )}
            </aside>
        </div>
    );
}