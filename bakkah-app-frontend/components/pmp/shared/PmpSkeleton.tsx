import React from 'react';

export function DashboardSkeleton() {
    return (
        <div className="space-y-8 animate-pulse max-w-7xl mx-auto">
            <div className="h-36 bg-[#111827] rounded-3xl border border-white/[0.06]" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {[1, 2, 3].map(i => (
                    <div key={i} className="h-36 bg-[#111827] rounded-3xl border border-white/[0.06]" />
                ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[1, 2, 3].map(i => (
                    <div key={i} className="h-24 bg-[#111827] rounded-2xl border border-white/[0.06]" />
                ))}
            </div>
        </div>
    );
}

export function TableSkeleton() {
    return (
        <div className="bg-[#111827] rounded-3xl border border-white/[0.06] overflow-hidden animate-pulse">
            <div className="h-12 bg-[#131C2E] border-b border-white/[0.06]" />
            {[1, 2, 3, 4, 5].map(i => (
                <div key={i} className="flex items-center gap-4 px-6 py-4 border-b border-white/[0.05]">
                    <div className="h-4 bg-white/[0.06] rounded-md w-2/5" />
                    <div className="h-6 w-6 bg-white/[0.06] rounded-full" />
                    <div className="h-6 bg-white/[0.06] rounded-lg w-24" />
                    <div className="h-6 bg-white/[0.06] rounded-lg w-16" />
                </div>
            ))}
        </div>
    );
}

export function KanbanSkeleton() {
    return (
        <div className="flex gap-5 overflow-x-auto pb-4 hide-scrollbar min-h-[500px] animate-pulse items-start">
            {[1, 2, 3].map(col => (
                <div
                    key={col}
                    className="flex-1 min-w-[310px] bg-[#0E1422] rounded-3xl p-4 border border-white/[0.06] flex flex-col gap-3"
                >
                    <div className="flex items-center justify-between px-2 mb-2">
                        <div className="h-4 w-24 bg-white/[0.06] rounded-md" />
                        <div className="h-5 w-8 bg-white/[0.06] rounded-full" />
                    </div>
                    {[1, 2, 3].map(card => (
                        <div
                            key={card}
                            className="bg-[#131C2E] p-4 rounded-2xl border border-white/[0.06] space-y-3"
                        >
                            <div className="h-4 bg-white/[0.06] rounded-md w-4/5" />
                            <div className="h-3 bg-white/[0.04] rounded-md w-1/2" />
                            <div className="flex items-center justify-between pt-3 border-t border-white/[0.05]">
                                <div className="h-5 w-16 bg-white/[0.06] rounded-lg" />
                                <div className="h-6 w-6 bg-white/[0.06] rounded-full" />
                            </div>
                        </div>
                    ))}
                </div>
            ))}
        </div>
    );
}

export function CalendarSkeleton() {
    return (
        <div className="bg-[#111827] rounded-3xl border border-white/[0.06] overflow-hidden animate-pulse">
            <div className="p-6 border-b border-white/[0.06] flex items-center justify-between bg-[#131C2E]">
                <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-white/[0.06]" />
                    <div className="h-6 w-40 bg-white/[0.06] rounded-lg" />
                </div>
                <div className="flex items-center gap-2">
                    <div className="h-8 w-16 bg-white/[0.06] rounded-xl" />
                    <div className="h-8 w-20 bg-white/[0.06] rounded-xl" />
                </div>
            </div>

            <div className="grid grid-cols-7 border-b border-white/[0.06] bg-[#0E1422]">
                {[1, 2, 3, 4, 5, 6, 7].map(d => (
                    <div key={d} className="py-3 flex justify-center border-r border-white/[0.04] last:border-r-0">
                        <div className="h-3 w-8 bg-white/[0.06] rounded" />
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-7 auto-rows-[110px] bg-white/[0.05] gap-[1px]">
                {Array.from({ length: 35 }).map((_, i) => (
                    <div key={i} className="bg-[#111827] p-2.5 flex flex-col gap-2">
                        <div className="h-5 w-5 bg-white/[0.06] rounded-full" />
                        {i % 4 === 0 && <div className="h-5 w-4/5 bg-white/[0.05] rounded-md" />}
                        {i % 7 === 2 && <div className="h-5 w-3/5 bg-white/[0.05] rounded-md" />}
                    </div>
                ))}
            </div>
        </div>
    );
}