'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react';
import ContactSection from '@/components/home/ContactSection';
import ServiceCard from '@/components/home/ServiceCard';
import { SERVICES_LIST } from '@/constants/site';
import { useAuthStatus } from '@/hooks/auth/useAuthStatus';

export default function HomePage() {
    const featuredService = SERVICES_LIST.find((s) => s.isFeatured);
    const gridServices = SERVICES_LIST.filter((s) => !s.isFeatured);
    const { isAuthenticated } = useAuthStatus();

    return (
        <div className="bg-[#0B0F1A] text-slate-200 font-sans selection:bg-[#1E5A7A] selection:text-white">
            {/* Hero Section */}
            <section className="relative overflow-hidden py-28 lg:py-40 border-b border-white/[0.06]">
                {/* Ambient Mesh Glows */}
                <div className="pointer-events-none absolute -top-24 left-1/4 w-[600px] h-[380px] bg-[#1E5A7A]/25 rounded-full blur-[140px]" />
                <div className="pointer-events-none absolute -bottom-24 right-1/4 w-[500px] h-[340px] bg-[#B03052]/20 rounded-full blur-[140px]" />

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center animate-fade-in-up">
                    <span className="inline-flex items-center gap-2 px-4 py-1.5 mb-7 text-xs font-bold uppercase tracking-widest text-[#38BDF8] bg-[#1E5A7A]/20 rounded-full border border-[#38BDF8]/25 backdrop-blur-md">
                        <Sparkles size={13} /> Welcome to Bakkah Systems
                    </span>

                    <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight mb-6 leading-[1.1] text-slate-100">
                        Innovating Solutions across <br />
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#38BDF8] via-slate-100 to-[#F43F5E]">
                            Technology & Craftsmanship
                        </span>
                    </h1>

                    <p className="max-w-2xl mx-auto text-base sm:text-lg text-slate-400 font-medium mb-10 leading-relaxed">
                        Your all-in-one ecosystem for dedicated software teams, smart productivity tools, and bespoke interior design.
                    </p>

                    <div className="flex flex-wrap justify-center gap-4">
                        <a
                            href="#services"
                            className="inline-flex items-center gap-2 px-8 py-4 bg-gradient-to-r from-[#B03052] to-[#C9385E] hover:brightness-110 text-white font-bold rounded-2xl shadow-lg shadow-[#B03052]/25 transition-all hover:-translate-y-0.5"
                        >
                            Explore Services
                            <ArrowRight size={18} strokeWidth={2} />
                        </a>

                        {!isAuthenticated && (
                            <Link
                                href="/signup"
                                className="inline-flex items-center gap-2 px-8 py-4 bg-white/[0.05] hover:bg-white/[0.1] text-slate-100 font-bold rounded-2xl border border-white/[0.12] backdrop-blur-md transition-all hover:-translate-y-0.5"
                            >
                                Get Started
                            </Link>
                        )}
                    </div>
                </div>
            </section>

            {/* About Us Section */}
            <section id="about" className="py-24 bg-[#0B0F1A] relative">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
                        <div className="space-y-6 animate-fade-in-up text-left">
                            <span className="inline-block text-[#F43F5E] font-bold text-xs tracking-widest uppercase">
                                About Us
                            </span>
                            <h2 className="text-3xl sm:text-4xl font-black text-slate-100 leading-tight">
                                We combine technical expertise with creative craftsmanship.
                            </h2>
                            <p className="text-slate-400 leading-relaxed text-base">
                                At <strong className="text-slate-200">Bakkah Systems</strong>, we empower businesses with specialized tech support teams (Full Stack & AI), efficient digital utilities like PMP Task Management and PDF tools, along with handcrafted, custom furniture solutions.
                            </p>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                                {[
                                    'Dedicated Full-Stack & AI Teams',
                                    'Enterprise PMP Workspace',
                                    'Smart Digital Utilities',
                                    'Bespoke Furniture Craftsmanship'
                                ].map((item) => (
                                    <div key={item} className="flex items-center gap-2.5 text-xs font-bold text-slate-300 bg-[#111827] border border-white/[0.06] px-3.5 py-2.5 rounded-xl">
                                        <CheckCircle2 size={15} className="text-[#38BDF8] shrink-0" />
                                        <span>{item}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="relative h-80 sm:h-[380px] w-full rounded-3xl bg-gradient-to-br from-[#131C2E] to-[#0E1422] border border-white/[0.08] shadow-2xl flex items-center justify-center p-8 overflow-hidden group animate-fade-in-up">
                            <div className="pointer-events-none absolute -right-10 -bottom-10 w-56 h-56 bg-[#1E5A7A]/25 blur-[80px] rounded-full" />
                            <Image
                                src="/bakkah-logo.png"
                                alt="Bakkah Systems"
                                width={800}
                                height={400}
                                priority
                                className="relative z-10 w-full h-full object-contain transition-transform duration-500 group-hover:scale-105"
                            />
                        </div>
                    </div>
                </div>
            </section>

            {/* Services Section */}
            <section id="services" className="py-24 bg-[#0E1422]/60 border-y border-white/[0.06]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center mb-16 animate-fade-in-up">
                        <span className="text-[#F43F5E] font-bold text-xs tracking-widest uppercase">
                            What We Offer
                        </span>
                        <h2 className="text-3xl sm:text-5xl font-black text-slate-100 mt-3 tracking-tight">
                            Our Ecosystem
                        </h2>
                    </div>

                    <div className="space-y-10">
                        {featuredService && <ServiceCard service={featuredService} />}

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-left">
                            {gridServices.map((service) => (
                                <ServiceCard key={service.id} service={service} />
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* Contact Section */}
            <ContactSection />
        </div>
    );
}