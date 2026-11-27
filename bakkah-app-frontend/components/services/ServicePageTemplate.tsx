import React from 'react';
import Link from 'next/link';
import { CheckCircle2, Mail, Phone, ArrowLeft, Sparkles } from 'lucide-react';

interface WorkflowStep {
    number: string;
    title: string;
    description: string;
    accent: 'blue' | 'crimson' | 'emerald';
}

interface ServicePageTemplateProps {
    badge: string;
    title: string;
    subtitle: string;
    expertiseTitle: string;
    expertiseDescription: React.ReactNode;
    features: string[];
    visualIcon: React.ReactNode;
    visualTitle: string;
    visualSubtitle: string;
    workflowTitle: string;
    workflowSteps: WorkflowStep[];
    contactTitle: string;
    contactInfo: {
        email: string;
        phone: string;
    };
}

export default function ServicePageTemplate({
    badge,
    title,
    subtitle,
    expertiseTitle,
    expertiseDescription,
    features,
    visualIcon,
    visualTitle,
    visualSubtitle,
    workflowTitle,
    workflowSteps,
    contactTitle,
    contactInfo,
}: ServicePageTemplateProps) {
    const stepColors = {
        blue: 'bg-[#1E5A7A]/25 text-[#38BDF8] border-[#38BDF8]/30',
        crimson: 'bg-[#B03052]/20 text-[#F43F5E] border-[#B03052]/30',
        emerald: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
    };

    return (
        <div className="bg-[#0B0F1A] text-slate-200 font-sans selection:bg-[#1E5A7A] selection:text-white">
            {/* Hero Section */}
            <section className="relative overflow-hidden py-24 lg:py-32 border-b border-white/[0.06]">
                <div className="pointer-events-none absolute -top-24 left-1/4 w-[520px] h-[320px] bg-[#1E5A7A]/25 rounded-full blur-[130px]" />
                <div className="pointer-events-none absolute -bottom-24 right-1/4 w-[460px] h-[300px] bg-[#B03052]/20 rounded-full blur-[130px]" />

                <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center animate-fade-in-up">
                    <span className="inline-flex items-center gap-2 px-4 py-1.5 mb-6 text-xs font-bold uppercase tracking-widest text-[#38BDF8] bg-[#1E5A7A]/20 rounded-full border border-[#38BDF8]/25 backdrop-blur-md">
                        <Sparkles size={13} /> {badge}
                    </span>
                    <h1 className="text-4xl sm:text-6xl font-black tracking-tight mb-6 leading-tight text-slate-100">
                        {title}
                    </h1>
                    <p className="max-w-3xl mx-auto text-base sm:text-lg text-slate-400 font-medium leading-relaxed">
                        {subtitle}
                    </p>
                </div>
            </section>

            {/* Expertise Section */}
            <section className="py-20 bg-[#0B0F1A]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid md:grid-cols-2 gap-12 lg:gap-16 items-center">
                        <div className="space-y-6 animate-fade-in-up">
                            <span className="text-[#F43F5E] font-bold text-xs tracking-widest uppercase">
                                Our Expertise
                            </span>
                            <h2 className="text-3xl sm:text-4xl font-black text-slate-100 leading-tight">
                                {expertiseTitle}
                            </h2>
                            <p className="text-slate-400 leading-relaxed text-base sm:text-lg">
                                {expertiseDescription}
                            </p>
                            <ul className="space-y-3.5 pt-2">
                                {features.map((feature) => (
                                    <li
                                        key={feature}
                                        className="flex items-center gap-3 text-sm sm:text-base font-semibold text-slate-300 bg-[#111827] border border-white/[0.06] px-4 py-3 rounded-xl"
                                    >
                                        <CheckCircle2 size={18} className="text-[#38BDF8] shrink-0" strokeWidth={2} />
                                        <span>{feature}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* Visual Card */}
                        <div className="relative h-[380px] w-full rounded-3xl bg-gradient-to-br from-[#131C2E] via-[#111827] to-[#0E1422] border border-white/[0.08] shadow-2xl flex flex-col items-center justify-center p-8 overflow-hidden group animate-fade-in-up">
                            <div className="pointer-events-none absolute -top-12 -right-12 w-48 h-48 bg-[#1E5A7A]/30 rounded-full blur-[70px]" />
                            <div className="pointer-events-none absolute -bottom-12 -left-12 w-44 h-44 bg-[#B03052]/20 rounded-full blur-[70px]" />

                            <div className="relative z-10 w-24 h-24 rounded-3xl bg-[#1E5A7A]/25 border border-[#38BDF8]/30 text-[#38BDF8] flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(56,189,248,0.18)] group-hover:scale-105 transition-transform duration-300">
                                {visualIcon}
                            </div>
                            <h3 className="relative z-10 text-2xl font-black text-slate-100 text-center mb-2">
                                {visualTitle}
                            </h3>
                            <p className="relative z-10 text-center text-slate-400 font-medium text-sm">
                                {visualSubtitle}
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Workflow Section */}
            <section className="py-20 bg-[#0E1422]/60 border-y border-white/[0.06]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center mb-14 animate-fade-in-up">
                        <span className="text-[#F43F5E] font-bold text-xs tracking-widest uppercase">Workflow</span>
                        <h2 className="text-3xl sm:text-4xl font-black text-slate-100 mt-2 tracking-tight">
                            {workflowTitle}
                        </h2>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-6">
                        {workflowSteps.map((step) => (
                            <div
                                key={step.number}
                                className="bg-[#111827] p-8 rounded-3xl border border-white/[0.08] hover:border-[#38BDF8]/30 transition-all text-center shadow-lg animate-fade-in-up"
                            >
                                <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center text-lg font-black mx-auto mb-5 ${stepColors[step.accent]}`}>
                                    {step.number}
                                </div>
                                <h3 className="text-lg font-extrabold text-slate-100 mb-2.5">{step.title}</h3>
                                <p className="text-slate-400 text-sm leading-relaxed">{step.description}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Contact Section */}
            <section className="py-20 bg-[#0B0F1A] mt-auto">
                <div className="max-w-4xl mx-auto px-4 text-center animate-fade-in-up">
                    <span className="text-[#F43F5E] font-bold text-xs tracking-widest uppercase">
                        Start Your Project
                    </span>
                    <h2 className="text-3xl sm:text-4xl font-black text-slate-100 mt-2 mb-10 tracking-tight">
                        {contactTitle}
                    </h2>

                    <div className="bg-[#111827] p-8 md:p-10 rounded-3xl border border-white/[0.08] shadow-xl flex flex-col md:flex-row items-center justify-around gap-8">
                        <div className="text-center group">
                            <div className="w-12 h-12 mx-auto mb-3.5 rounded-2xl bg-[#1E5A7A]/20 border border-[#38BDF8]/20 text-[#38BDF8] flex items-center justify-center group-hover:scale-105 transition-transform">
                                <Mail size={20} strokeWidth={1.75} />
                            </div>
                            <p className="text-[11px] text-slate-500 font-bold uppercase tracking-widest mb-1.5">Email Us</p>
                            <a
                                href={`mailto:${contactInfo.email}`}
                                className="text-base sm:text-lg font-bold text-slate-100 hover:text-[#38BDF8] transition-colors break-all"
                            >
                                {contactInfo.email}
                            </a>
                        </div>

                        <div className="hidden md:block w-px h-16 bg-white/[0.08]" />

                        <div className="text-center group">
                            <div className="w-12 h-12 mx-auto mb-3.5 rounded-2xl bg-[#B03052]/15 border border-[#B03052]/30 text-[#F43F5E] flex items-center justify-center group-hover:scale-105 transition-transform">
                                <Phone size={20} strokeWidth={1.75} />
                            </div>
                            <p className="text-[11px] text-slate-500 font-bold uppercase tracking-widest mb-1.5">Call Us</p>
                            <a
                                href={`tel:${contactInfo.phone}`}
                                className="text-base sm:text-lg font-bold text-slate-100 hover:text-[#38BDF8] transition-colors"
                            >
                                {contactInfo.phone}
                            </a>
                        </div>
                    </div>

                    <div className="mt-12">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-2 text-sm font-bold text-slate-400 hover:text-[#38BDF8] transition-colors"
                        >
                            <ArrowLeft size={16} /> Back to Home
                        </Link>
                    </div>
                </div>
            </section>
        </div>
    );
}