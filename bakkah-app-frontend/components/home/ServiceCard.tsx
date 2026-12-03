import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';
import { ServiceItem } from '@/constants/site';

interface ServiceCardProps {
    service: ServiceItem;
}

export default function ServiceCard({ service }: ServiceCardProps) {
    const isFeatured = Boolean(service.isFeatured);

    return (
        <div
            className={`group relative rounded-3xl p-7 sm:p-8 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1.5 shadow-xl ${
                isFeatured
                    ? 'bg-gradient-to-br from-[#142238] via-[#111827] to-[#0E1525] border border-[#38BDF8]/30 hover:border-[#38BDF8]/60 shadow-[0_12px_35px_rgba(30,90,122,0.18)]'
                    : 'bg-[#111827] border border-white/[0.08] hover:border-[#38BDF8]/35 hover:bg-[#141D30]'
            }`}
        >
            {isFeatured && (
                <div className="pointer-events-none absolute -top-16 -right-16 w-44 h-44 bg-[#38BDF8]/15 rounded-full blur-3xl" />
            )}

            <div className="relative z-10">
                {/* Top Row: Icon + Badges */}
                <div className="flex items-start justify-between gap-3 mb-6">
                    <div
                        className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl transition-transform duration-300 group-hover:scale-105 shrink-0 ${
                            isFeatured
                                ? 'bg-gradient-to-br from-[#1E5A7A] to-[#2A7BA4] text-white border border-[#38BDF8]/35 shadow-md'
                                : 'bg-[#1E5A7A]/20 border border-[#38BDF8]/20 text-[#38BDF8]'
                        }`}
                    >
                        {service.icon}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                        {isFeatured && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 bg-amber-500/15 border border-amber-400/25 px-2.5 py-1 rounded-full">
                                <Sparkles size={11} /> Featured
                            </span>
                        )}
                        {service.badge && (
                            <span className="text-[11px] font-bold text-[#38BDF8] bg-[#1E5A7A]/25 border border-[#38BDF8]/25 px-3 py-1 rounded-full">
                                {service.badge}
                            </span>
                        )}
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-white/[0.04] border border-white/[0.07] px-2.5 py-1 rounded-full">
                            {service.category}
                        </span>
                    </div>
                </div>

                {/* Title & Description */}
                <h3 className="text-xl font-black text-slate-100 group-hover:text-[#38BDF8] transition-colors mb-2.5 tracking-tight">
                    {service.title}
                </h3>
                <p className="text-slate-400 text-sm leading-relaxed mb-7">
                    {service.description}
                </p>
            </div>

            {/* Footer CTA */}
            <div className="relative z-10 pt-4 border-t border-white/[0.06] flex items-center justify-between">
                <Link
                    href={service.href}
                    className={`inline-flex items-center gap-2 text-sm font-bold transition-colors ${
                        isFeatured
                            ? 'text-[#38BDF8] hover:text-white'
                            : 'text-[#38BDF8] hover:text-[#F43F5E]'
                    }`}
                >
                    <span>Explore Service</span>
                    <ArrowRight
                        size={15}
                        strokeWidth={2.2}
                        className="group-hover:translate-x-1 transition-transform"
                    />
                </Link>
            </div>
        </div>
    );
}