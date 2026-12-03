// import Link from 'next/link';
// import { FurnitureService } from '@/services/furniture.service';
// import { AdminContactService } from '@/services/admin.service';
// import { Phone, Mail, ChevronDown, Armchair, Sparkles, ArrowLeft, ArrowDown } from 'lucide-react';

// export const revalidate = 60;

// export default async function FurnitureServicePage() {
//     // تشغيل الطلبين بالتوازي لتسريع تحميل الصفحة
//     const [portfolioItems, contactInfo] = await Promise.all([
//         FurnitureService.getPublicItems(),
//         AdminContactService.getPublicContact('furniture'),
//     ]);

//     return (
//         <div className="bg-[#0B0F1A] text-slate-200 font-sans selection:bg-[#1E5A7A] selection:text-white">
//             {/* Hero Section */}
//             <section className="relative overflow-hidden py-24 lg:py-32 border-b border-white/[0.06]">
//                 <div className="pointer-events-none absolute -top-24 left-1/4 w-[520px] h-[320px] bg-[#1E5A7A]/25 rounded-full blur-[130px]" />
//                 <div className="pointer-events-none absolute -bottom-24 right-1/4 w-[460px] h-[300px] bg-[#B03052]/20 rounded-full blur-[130px]" />

//                 <div className="max-w-5xl mx-auto px-4 sm:px-6 relative z-10 text-center animate-fade-in-up">
//                     <span className="inline-flex items-center gap-2 px-4 py-1.5 mb-6 text-xs font-bold uppercase tracking-widest text-[#38BDF8] bg-[#1E5A7A]/20 rounded-full border border-[#38BDF8]/25 backdrop-blur-md">
//                         <Sparkles size={13} /> Custom Design & Craftsmanship
//                     </span>

//                     <h1 className="text-4xl sm:text-6xl font-black tracking-tight mb-6 leading-tight text-slate-100">
//                         Bakkah <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#38BDF8] via-slate-100 to-[#F43F5E]">Furniture</span>
//                     </h1>

//                     <p className="max-w-2xl mx-auto text-base sm:text-lg text-slate-400 font-medium leading-relaxed mb-10">
//                         Bespoke, custom-made furniture designs and interior solutions crafted to elevate your home and workspace environments. If you can imagine it, we can build it.
//                     </p>

//                     <div className="flex justify-center gap-4 flex-wrap">
//                         <a
//                             href="#portfolio"
//                             className="inline-flex items-center gap-2 px-7 py-3.5 bg-gradient-to-r from-[#B03052] to-[#C9385E] hover:brightness-110 text-white font-bold text-sm rounded-2xl shadow-lg shadow-[#B03052]/25 transition-all hover:-translate-y-0.5"
//                         >
//                             Explore Masterpieces
//                             <ArrowDown size={16} strokeWidth={2} />
//                         </a>

//                         <a
//                             href="https://www.instagram.com/bakkah_systems?rpxt=MTZ5YXp6MXcyOWYxcg=="
//                             target="_blank"
//                             rel="noreferrer"
//                             className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-white/[0.05] hover:bg-white/[0.1] text-slate-100 font-bold text-sm rounded-2xl border border-white/[0.12] backdrop-blur-md transition-all hover:-translate-y-0.5"
//                         >
//                             <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[#F43F5E]">
//                                 <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
//                                 <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
//                                 <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
//                             </svg>
//                             Follow on Instagram
//                         </a>
//                     </div>
//                 </div>
//             </section>

//             {/* Portfolio Section */}
//             <section id="portfolio" className="py-24 bg-[#0B0F1A]">
//                 <div className="max-w-7xl mx-auto px-4 sm:px-6">
//                     <div className="text-center mb-16 animate-fade-in-up">
//                         <span className="text-[#F43F5E] font-bold text-xs tracking-widest uppercase">
//                             Our Portfolio
//                         </span>
//                         <h2 className="text-3xl sm:text-4xl font-black text-slate-100 mt-2 tracking-tight">
//                             Latest Masterpieces
//                         </h2>
//                     </div>

//                     <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
//                         {portfolioItems.map((item, idx) => (
//                             <div
//                                 key={item.id}
//                                 className="group bg-[#111827] rounded-3xl overflow-hidden border border-white/[0.08] hover:border-[#38BDF8]/35 shadow-xl transition-all duration-300 hover:-translate-y-1 animate-fade-in-up"
//                                 style={{ animationDelay: `${Math.min(idx * 80, 400)}ms` }}
//                             >
//                                 <div className="relative h-64 overflow-hidden bg-[#0E1422]">
//                                     <img
//                                         src={item.image_url}
//                                         alt={item.title}
//                                         loading="lazy"
//                                         decoding="async"
//                                         className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
//                                     />
//                                     <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0F1A]/80 via-transparent to-transparent opacity-60 group-hover:opacity-80 transition-opacity duration-300" />
//                                 </div>

//                                 <details className="p-6 cursor-pointer group/details [&_summary::-webkit-details-marker]:hidden">
//                                     <summary className="flex justify-between items-center gap-3 outline-none list-none">
//                                         <h3 className="text-lg font-extrabold text-slate-100 group-hover:text-[#38BDF8] transition-colors">
//                                             {item.title}
//                                         </h3>
//                                         <span className="w-8 h-8 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-[#38BDF8] transition-transform duration-300 group-open/details:rotate-180 shrink-0">
//                                             <ChevronDown size={16} strokeWidth={2} />
//                                         </span>
//                                     </summary>
//                                     <div className="mt-4 pt-4 border-t border-white/[0.07]">
//                                         <p className="text-slate-400 leading-relaxed text-sm animate-fade-in-up">
//                                             {item.description}
//                                         </p>
//                                     </div>
//                                 </details>
//                             </div>
//                         ))}

//                         {portfolioItems.length === 0 && (
//                             <div className="col-span-full bg-[#111827] border border-white/[0.08] rounded-3xl p-14 text-center">
//                                 <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#1E5A7A]/20 border border-[#38BDF8]/25 text-[#38BDF8] flex items-center justify-center">
//                                     <Armchair size={28} strokeWidth={1.75} />
//                                 </div>
//                                 <h3 className="text-lg font-bold text-slate-200 mb-1">Coming Soon</h3>
//                                 <p className="text-sm text-slate-400">
//                                     Portfolio is currently being updated with new designs. Check back soon!
//                                 </p>
//                             </div>
//                         )}
//                     </div>
//                 </div>
//             </section>

//             {/* Contact Section */}
//             {contactInfo && (
//                 <section className="py-20 bg-[#0E1422]/60 border-t border-white/[0.06]">
//                     <div className="max-w-4xl mx-auto px-4 text-center animate-fade-in-up">
//                         <span className="text-[#F43F5E] font-bold text-xs tracking-widest uppercase">
//                             Custom Orders
//                         </span>
//                         <h2 className="text-3xl sm:text-4xl font-black text-slate-100 mt-2 mb-10 tracking-tight">
//                             Contact The Design Team
//                         </h2>

//                         <div className="bg-[#111827] p-8 md:p-10 rounded-3xl border border-white/[0.08] shadow-xl flex flex-col md:flex-row items-center justify-around gap-8">
//                             {contactInfo.email && (
//                                 <div className="text-center group">
//                                     <div className="w-12 h-12 mx-auto mb-3.5 rounded-2xl bg-[#1E5A7A]/20 border border-[#38BDF8]/20 text-[#38BDF8] flex items-center justify-center group-hover:scale-105 transition-transform">
//                                         <Mail size={20} strokeWidth={1.75} />
//                                     </div>
//                                     <p className="text-[11px] text-slate-500 font-bold uppercase tracking-widest mb-1.5">Email Us</p>
//                                     <a
//                                         href={`mailto:${contactInfo.email}`}
//                                         className="text-base sm:text-lg font-bold text-slate-100 hover:text-[#38BDF8] transition-colors break-all"
//                                     >
//                                         {contactInfo.email}
//                                     </a>
//                                 </div>
//                             )}

//                             {contactInfo.email && contactInfo.phone && (
//                                 <div className="hidden md:block w-px h-16 bg-white/[0.08]" />
//                             )}

//                             {contactInfo.phone && (
//                                 <div className="text-center group">
//                                     <div className="w-12 h-12 mx-auto mb-3.5 rounded-2xl bg-[#B03052]/15 border border-[#B03052]/30 text-[#F43F5E] flex items-center justify-center group-hover:scale-105 transition-transform">
//                                         <Phone size={20} strokeWidth={1.75} />
//                                     </div>
//                                     <p className="text-[11px] text-slate-500 font-bold uppercase tracking-widest mb-1.5">Call Us</p>
//                                     <a
//                                         href={`tel:${contactInfo.phone}`}
//                                         className="text-base sm:text-lg font-bold text-slate-100 hover:text-[#38BDF8] transition-colors"
//                                     >
//                                         {contactInfo.phone}
//                                     </a>
//                                 </div>
//                             )}
//                         </div>

//                         <div className="mt-12">
//                             <Link
//                                 href="/"
//                                 className="inline-flex items-center gap-2 text-sm font-bold text-slate-400 hover:text-[#38BDF8] transition-colors"
//                             >
//                                 <ArrowLeft size={16} /> Back to Home
//                             </Link>
//                         </div>
//                     </div>
//                 </section>
//             )}
//         </div>
//     );
// }