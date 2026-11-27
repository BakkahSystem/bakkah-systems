import { SITE_DATA } from '@/constants/site';

export default function Footer() {
    return (
        <footer className="bg-[#080C14] border-t border-white/[0.07] text-slate-400 py-8 mt-auto">
            <div className="max-w-7xl mx-auto px-4 text-center">
                <p className="text-xs font-semibold text-slate-500 tracking-wide">
                    © {new Date().getFullYear()} <span className="text-slate-300 font-bold">{SITE_DATA.name}</span>. All rights reserved.
                </p>
            </div>
        </footer>
    );
}