'use client';

import { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, Sparkles } from 'lucide-react';

interface AuthLayoutProps {
    title: ReactNode;
    subtitle: ReactNode;
    children: ReactNode;
}

export default function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
    return (
        <div className="pmp-dark min-h-screen flex w-full font-sans bg-[#0B0F1A] text-slate-200 selection:bg-[#1E5A7A] selection:text-white">
            {/* Left Branding Panel */}
            <div className="hidden lg:flex w-1/2 bg-gradient-to-br from-[#0E1422] via-[#101C30] to-[#0B0F1A] border-r border-white/[0.07] flex-col justify-between p-16 xl:p-20 relative overflow-hidden">
                {/* Ambient Mesh Glows */}
                <div className="pointer-events-none absolute -top-24 -left-24 w-[520px] h-[520px] bg-[#1E5A7A]/30 rounded-full blur-[130px]" />
                <div className="pointer-events-none absolute -bottom-24 -right-24 w-[480px] h-[480px] bg-[#B03052]/25 rounded-full blur-[130px]" />

                {/* Top Back Link */}
                <div className="relative z-10">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-[#38BDF8] transition-colors bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] px-4 py-2 rounded-xl"
                    >
                        <ArrowLeft size={14} /> Back to Website
                    </Link>
                </div>

                {/* Center Branding */}
                <div className="relative z-10 flex flex-col items-start animate-fade-in-up">
                    <div className="mb-8 inline-flex items-center gap-2.5 px-4 py-2 bg-[#1E5A7A]/20 backdrop-blur-md rounded-2xl border border-[#38BDF8]/25 shadow-lg">
                        <Sparkles size={16} className="text-[#38BDF8]" />
                        <span className="text-sm font-black text-slate-100 tracking-[0.2em] uppercase">
                            BAKKAH SYSTEMS
                        </span>
                    </div>

                    <h1 className="text-5xl xl:text-6xl font-black mb-6 tracking-tight text-slate-100 leading-[1.1]">
                        Where Innovation Meets <br />
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#38BDF8] via-slate-100 to-[#F43F5E]">
                            Craftsmanship.
                        </span>
                    </h1>

                    <p className="text-base text-slate-400 max-w-md leading-relaxed font-medium">
                        Your unified platform for cutting-edge technology solutions, AI integrations, PMP workspaces, and bespoke furniture designs.
                    </p>
                </div>

                {/* Bottom Footer */}
                <div className="relative z-10 text-xs font-semibold text-slate-500">
                    © {new Date().getFullYear()} Bakkah Systems. All rights reserved.
                </div>
            </div>

            {/* Right Form Container */}
            <div className="w-full lg:w-1/2 flex flex-col items-center justify-center p-6 sm:p-12 relative overflow-hidden">
                <div className="pointer-events-none lg:hidden absolute -top-24 left-1/4 w-[380px] h-[220px] bg-[#1E5A7A]/25 rounded-full blur-[120px]" />

                <div className="w-full max-w-md relative z-10">
                    <div className="lg:hidden mb-6">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-[#38BDF8] transition-colors"
                        >
                            <ArrowLeft size={14} /> Back to Website
                        </Link>
                    </div>

                    <div className="bg-[#111827] p-8 sm:p-10 rounded-3xl shadow-2xl shadow-black/50 border border-white/[0.08] animate-fade-in-up">
                        <div className="text-center mb-8">
                            <h2 className="text-2xl sm:text-3xl font-black text-slate-100 mb-2.5 tracking-tight">
                                {title}
                            </h2>
                            <p className="text-sm text-slate-400 font-medium">{subtitle}</p>
                        </div>
                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
}