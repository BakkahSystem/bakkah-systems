'use client';

import React, { useState, useEffect } from 'react';
import { Activity as ActivityIcon, Loader2 } from 'lucide-react';
import { PmpService } from '@/services/pmp.service';
import { pmpCache } from '@/lib/pmpCache';

interface Props {
    taskId: string;
    lastUpdateTick?: number;
}

export default function TaskActivityLog({ taskId, lastUpdateTick = 0 }: Props) {
    const cacheKey = `activities_${taskId}`;
    const cached = pmpCache.get<any[]>(cacheKey);

    const [activities, setActivities] = useState<any[]>(cached || []);
    const [isLoading, setIsLoading] = useState(!cached);

    useEffect(() => {
        const currentCache = pmpCache.get<any[]>(cacheKey);
        if (currentCache) {
            setActivities(currentCache);
            setIsLoading(false);
        } else {
            setIsLoading(true);
        }

        const fetchActivities = async () => {
            try {
                const data = await PmpService.getTaskActivities(taskId);
                const list = data || [];
                setActivities(list);
                pmpCache.set(cacheKey, list);
            } catch (error) {
                console.error("Error fetching activities:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchActivities();
    }, [taskId, lastUpdateTick, cacheKey]);

    const getUserInfo = (act: any) => {
        const p = act.profiles || {};
        const name = p.username || p.email || 'System';
        const initials = name.substring(0, 2).toUpperCase();
        const colors = [
            'bg-purple-500/25 text-purple-300',
            'bg-sky-500/25 text-sky-300',
            'bg-emerald-500/25 text-emerald-300',
            'bg-amber-500/25 text-amber-300',
            'bg-rose-500/25 text-rose-300'
        ];
        const color = colors[(act.user_id?.charCodeAt(0) || 0) % colors.length];
        return { name, initials, color };
    };

    return (
        <div className="pt-6 border-t border-white/[0.08]">
            <div className="flex items-center gap-2 mb-4">
                <ActivityIcon size={16} className="text-[#38BDF8]" />
                <h3 className="font-extrabold text-sm text-slate-200">Activity Log</h3>
            </div>

            <div className="space-y-4 mb-4">
                {isLoading ? (
                    <div className="flex justify-center py-4"><Loader2 size={20} className="animate-spin text-[#38BDF8]" /></div>
                ) : activities.length === 0 ? (
                    <p className="text-xs text-slate-500 font-medium text-center py-4">No recent activity.</p>
                ) : (
                    <div className="relative border-l-2 border-white/[0.08] ml-3 pl-5 space-y-5">
                        {activities.map((act) => {
                            const user = getUserInfo(act);
                            return (
                                <div key={act.id} className="relative animate-fade-in-up">
                                    <div className={`absolute -left-[31px] top-0 w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black border-4 border-[#0E1422] ${user.color}`}>
                                        {user.initials}
                                    </div>
                                    <div className="flex flex-col">
                                        <p className="text-xs text-slate-400 leading-tight">
                                            <span className="font-bold text-slate-200">{user.name}</span> {act.action}
                                        </p>
                                        {act.details && (
                                            <p className="text-[11px] text-slate-400 mt-1.5 truncate bg-[#131C2E] p-2 rounded-lg border border-white/[0.07] w-fit max-w-full">
                                                {act.details}
                                            </p>
                                        )}
                                        <span className="text-[10px] font-bold text-slate-500 mt-1.5">
                                            {new Date(act.created_at).toLocaleString('en-GB', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}