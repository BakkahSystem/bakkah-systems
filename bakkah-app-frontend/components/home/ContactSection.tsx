import { Mail, Phone, MapPin } from 'lucide-react';
import { SITE_DATA } from '@/constants/site';

interface ContactSectionProps {
    title?: string;
    subtitle?: string;
    email?: string;
    phone?: string;
    showLocation?: boolean;
}

export default function ContactSection({
    title = "Contact Us",
    subtitle = "We're Here to Help",
    email = SITE_DATA.contact.email,
    phone = SITE_DATA.contact.phone,
    showLocation = true
}: ContactSectionProps) {
    return (
        <section id="contact" className="py-24 bg-[#0B0F1A] border-t border-white/[0.06] mt-auto">
            <div className="max-w-5xl mx-auto px-4 text-center animate-fade-in-up">
                <span className="text-[#F43F5E] font-bold text-xs tracking-widest uppercase">{subtitle}</span>
                <h2 className="text-3xl sm:text-4xl font-black text-slate-100 mt-2 mb-12 tracking-tight">{title}</h2>

                <div className={`grid gap-6 ${showLocation ? 'md:grid-cols-3' : 'md:grid-cols-2 max-w-3xl mx-auto'}`}>
                    <div className="bg-[#111827] p-7 rounded-3xl border border-white/[0.08] hover:border-[#38BDF8]/35 transition-all shadow-lg group">
                        <div className="w-12 h-12 mx-auto mb-4 rounded-2xl bg-[#1E5A7A]/20 border border-[#38BDF8]/20 text-[#38BDF8] flex items-center justify-center group-hover:scale-105 transition-transform">
                            <Mail size={20} strokeWidth={1.75} />
                        </div>
                        <p className="text-[11px] text-slate-500 font-bold uppercase tracking-widest mb-2">Email</p>
                        <a href={`mailto:${email}`} className="text-sm sm:text-base font-bold text-slate-200 hover:text-[#38BDF8] transition-colors break-all">
                            {email}
                        </a>
                    </div>

                    <div className="bg-[#111827] p-7 rounded-3xl border border-white/[0.08] hover:border-[#38BDF8]/35 transition-all shadow-lg group">
                        <div className="w-12 h-12 mx-auto mb-4 rounded-2xl bg-[#1E5A7A]/20 border border-[#38BDF8]/20 text-[#38BDF8] flex items-center justify-center group-hover:scale-105 transition-transform">
                            <Phone size={20} strokeWidth={1.75} />
                        </div>
                        <p className="text-[11px] text-slate-500 font-bold uppercase tracking-widest mb-2">Phone</p>
                        <a href={`tel:${phone}`} className="text-sm sm:text-base font-bold text-slate-200 hover:text-[#38BDF8] transition-colors">
                            {phone}
                        </a>
                    </div>

                    {showLocation && (
                        <div className="bg-[#111827] p-7 rounded-3xl border border-white/[0.08] hover:border-[#38BDF8]/35 transition-all shadow-lg group">
                            <div className="w-12 h-12 mx-auto mb-4 rounded-2xl bg-[#B03052]/15 border border-[#B03052]/30 text-[#F43F5E] flex items-center justify-center group-hover:scale-105 transition-transform">
                                <MapPin size={20} strokeWidth={1.75} />
                            </div>
                            <p className="text-[11px] text-slate-500 font-bold uppercase tracking-widest mb-2">Location</p>
                            <p className="text-sm sm:text-base font-bold text-slate-200">{SITE_DATA.contact.location}</p>
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
}