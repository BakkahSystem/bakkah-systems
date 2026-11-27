'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { pmpCache } from '@/lib/pmpCache';
import { Loader2, Users, ShieldCheck, Image as ImageIcon, Activity, ArrowRight } from 'lucide-react';
import Link from 'next/link';

interface DashboardStats {
    totalUsers: number;
    totalAdmins: number;
    totalFurniture: number;
    recentUsers: any[];
}

const CACHE_KEY = 'admin_overview_stats';

export default function AdminOverviewPage() {
    const cached = pmpCache.get<DashboardStats>(CACHE_KEY);

    const [stats, setStats] = useState<DashboardStats>(
        cached || { totalUsers: 0, totalAdmins: 0, totalFurniture: 0, recentUsers: [] }
    );
    const [isLoading, setIsLoading] = useState(!cached);

    useEffect(() => {
        const fetchStats = async () => {
            try {
                // تشغيل الـ 4 استعلامات بالتوازي (أسرع 4 مرات)
                const [usersRes, adminsRes, furnitureRes, recentRes] = await Promise.all([
                    supabase.from('profiles').select('*', { count: 'exact', head: true }),
                    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'admin'),
                    supabase.from('furniture_portfolio').select('*', { count: 'exact', head: true }),
                    supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(5),
                ]);

                const nextStats: DashboardStats = {
                    totalUsers: usersRes.count || 0,
                    totalAdmins: adminsRes.count || 0,
                    totalFurniture: furnitureRes.count || 0,
                    recentUsers: recentRes.data || [],
                };

                setStats(nextStats);
                pmpCache.set(CACHE_KEY, nextStats);
            } catch (error) {
                console.error('Error fetching stats:', error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchStats();
    }, []);

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-[calc(100vh-100px)]">
                <Loader2 className="w-9 h-9 animate-spin text-[#38BDF8]" strokeWidth={1.75} />
            </div>
        );
    }

    const statCards = [
        {
            title: 'Total Users',
            value: stats.totalUsers,
            icon: <Users size={22} strokeWidth={1.75} className="text-[#38BDF8]" />,
            box: 'bg-[#1E5A7A]/20 border-[#38BDF8]/25',
            hover: 'hover:border-[#38BDF8]/35',
        },
        {
            title: 'Administrators',
            value: stats.totalAdmins,
            icon: <ShieldCheck size={22} strokeWidth={1.75} className="text-[#F43F5E]" />,
            box: 'bg-[#B03052]/15 border-[#B03052]/30',
            hover: 'hover:border-[#B03052]/40',
        },
        {
            title: 'Furniture Items',
            value: stats.totalFurniture,
            icon: <ImageIcon size={22} strokeWidth={1.75} className="text-emerald-400" />,
            box: 'bg-emerald-500/15 border-emerald-500/25',
            hover: 'hover:border-emerald-500/35',
        },
    ];

    return (
        <div className="p-8 max-w-6xl mx-auto animate-fade-in-up">
            <div className="mb-10 border-b border-white/[0.07] pb-6">
                <h2 className="text-2xl sm:text-3xl font-black text-slate-100 flex items-center gap-3 tracking-tight">
                    <Activity className="text-[#38BDF8]" size={28} strokeWidth={1.75} />
                    Dashboard Overview
                </h2>
                <p className="text-slate-400 mt-1.5 text-sm font-medium">
                    Welcome back! Here is a live summary of your platform&apos;s current status.
                </p>
            </div>

            {/* Stat Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
                {statCards.map((card, idx) => (
                    <div
                        key={idx}
                        className={`bg-[#111827] rounded-3xl p-6 border border-white/[0.07] ${card.hover} shadow-lg flex items-center gap-5 transition-all hover:-translate-y-0.5`}
                    >
                        <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center shrink-0 ${card.box}`}>
                            {card.icon}
                        </div>
                        <div>
                            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{card.title}</p>
                            <h3 className="text-3xl font-black text-slate-100 mt-1 tabular-nums">{card.value}</h3>
                        </div>
                    </div>
                ))}
            </div>

            {/* Recent Registrations */}
            <div className="bg-[#111827] rounded-3xl border border-white/[0.07] shadow-xl overflow-hidden">
                <div className="px-6 py-5 border-b border-white/[0.07] flex justify-between items-center bg-[#131C2E]">
                    <h3 className="text-base font-extrabold text-slate-100">Recent Registrations</h3>
                    <Link
                        href="/dashboard/users"
                        className="text-xs font-bold text-[#38BDF8] hover:text-[#F43F5E] flex items-center gap-1.5 transition-colors"
                    >
                        View All <ArrowRight size={15} />
                    </Link>
                </div>

                {stats.recentUsers.length > 0 ? (
                    <table className="w-full text-left border-collapse">
                        <tbody className="divide-y divide-white/[0.06]">
                            {stats.recentUsers.map((user) => (
                                <tr key={user.id} className="hover:bg-white/[0.03] transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="font-bold text-sm text-slate-100">{user.full_name || 'N/A'}</div>
                                        <div className="text-xs text-slate-400 mt-0.5">{user.email}</div>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <span className="text-[11px] font-bold text-slate-400 bg-white/[0.05] border border-white/[0.07] px-3 py-1.5 rounded-full">
                                            {new Date(user.created_at).toLocaleDateString()}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <div className="p-10 text-center text-sm text-slate-500 font-medium">No recent users found.</div>
                )}
            </div>
        </div>
    );
}