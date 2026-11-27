import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ServiceItem } from '@/constants/site';

interface ServiceCardProps {
    service: ServiceItem;
}

export default function ServiceCard({ service }: ServiceCardProps) {
    if (service.isFeatured) {
        return (
            <div className="group grid grid-cols-1 lg:grid-cols-3 bg-[#111827] rounded-3xl border border-white/[0.08] overflow-hidden hover:border-[#38BDF8]/35 shadow-2xl transition-all duration-300 animate-fade-in-up text-left">
                <div className="lg:col-span-1 bg-gradient-to-br from-[#1E5A7A] via-[#174660] to-[#0E1422] p-10 flex flex-col justify-center items-center text-center text-white relative overflow-hidden">
                    <div className="pointer-events-none absolute -top-10 -right-10 w-40 h-40 bg-[#38BDF8]/20 rounded-full blur-2xl" />
                    <div className="text-6xl mb-4 transform transition-transform duration-300 group-hover:scale-110 relative z-10">
                        {service.icon}
                    </div>
                    <h3 className="text-2xl font-black relative z-10 tracking-tight">{service.title}</h3>
                </div>

                <div className="lg:col-span-2 p-8 sm:p-12 flex flex-col justify-center items-start">
                    <span className="text-[11px] font-bold uppercase tracking-widest text-[#F43F5E] bg-[#B03052]/15 border border-[#B03052]/30 px-3 py-1 rounded-full mb-4">
                        {service.category}
                    </span>
                    <h4 className="text-2xl sm:text-3xl font-black text-slate-100 mb-3 tracking-tight">
                        Custom Designs & Craftsmanship
                    </h4>
                    <p className="text-slate-400 leading-relaxed mb-8 max-w-2xl text-sm sm:text-base">
                        {service.description} Check out our custom catalogue and consult directly with our artisan design team.
                    </p>
                    <Link
                        href={service.href}
                        className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-bold text-white bg-gradient-to-r from-[#B03052] to-[#C9385E] rounded-xl shadow-lg shadow-[#B03052]/25 hover:brightness-110 transition-all hover:-translate-y-0.5"
                    >
                        Discover Designs <ArrowRight size={16} strokeWidth={2} />
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="group bg-[#111827] p-7 rounded-3xl border border-white/[0.08] hover:border-[#38BDF8]/35 hover:bg-[#141D30] transition-all duration-300 hover:-translate-y-1.5 flex flex-col justify-between shadow-lg">
            <div>
                <div className="flex items-center justify-between mb-6">
                    <div className="w-14 h-14 bg-[#1E5A7A]/20 border border-[#38BDF8]/20 text-[#38BDF8] rounded-2xl flex items-center justify-center text-2xl transition-transform group-hover:scale-105">
                        {service.icon}
                    </div>
                    {service.badge && (
                        <span className="text-[11px] font-bold text-[#38BDF8] bg-[#1E5A7A]/25 border border-[#38BDF8]/25 px-3 py-1 rounded-full">
                            {service.badge}
                        </span>
                    )}
                </div>
                <h3 className="text-lg font-extrabold text-slate-100 group-hover:text-[#38BDF8] transition-colors mb-2.5">
                    {service.title}
                </h3>
                <p className="text-slate-400 text-sm leading-relaxed mb-6">
                    {service.description}
                </p>
            </div>

            <Link
                href={service.href}
                className="text-[#38BDF8] font-bold text-sm hover:text-[#F43F5E] transition-colors inline-flex items-center gap-2 mt-auto"
            >
                Explore Service
                <ArrowRight size={15} strokeWidth={2} className="group-hover:translate-x-1 transition-transform" />
            </Link>
        </div>
    );
}