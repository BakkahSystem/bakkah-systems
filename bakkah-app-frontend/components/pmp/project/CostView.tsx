'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
    Wallet,
    TrendingDown,
    PiggyBank,
    Percent,
    Plus,
    Trash2,
    Check,
    Loader2,
    AlertCircle,
    ChevronDown,
    RefreshCw,
} from 'lucide-react';
import DatePicker from '@/components/ui/DatePicker';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { useProjectCost } from '@/hooks/pmp/useProjectCost';

interface CostViewProps {
    projectId: string;
    project?: any;
    onProjectUpdated?: () => void;
}

interface DropdownOption {
    value: string;
    label: string;
    hint?: string;
}

const CURRENCIES: DropdownOption[] = [
    { value: 'USD', label: 'USD ($)' },
    { value: 'SAR', label: 'SAR' },
    { value: 'AED', label: 'AED' },
    { value: 'EGP', label: 'EGP' },
];

const CATEGORIES: DropdownOption[] = [
    { value: 'general', label: 'General' },
    { value: 'labor', label: 'Labor / Team' },
    { value: 'tools', label: 'Tools / Software' },
    { value: 'materials', label: 'Materials' },
    { value: 'subcontract', label: 'Subcontract' },
];

const STATUSES: DropdownOption[] = [
    { value: 'paid', label: 'Paid' },
    { value: 'pending', label: 'Pending' },
];

function DarkSelect({
    value,
    onChange,
    options,
    placeholder = 'Select...',
}: {
    value: string;
    onChange: (val: string) => void;
    options: DropdownOption[];
    placeholder?: string;
}) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const selected = options.find((o) => o.value === value);

    return (
        <div ref={ref} className="relative">
            <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                className={`w-full flex items-center justify-between gap-2 bg-[#0B0F1A] border rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all text-left cursor-pointer ${open
                    ? 'border-[#38BDF8] ring-2 ring-[#38BDF8]/15 text-slate-100'
                    : 'border-white/[0.08] hover:border-white/[0.16] text-slate-100'
                    }`}
            >
                <span className={selected ? 'text-slate-100 truncate' : 'text-slate-500 truncate'}>
                    {selected ? selected.label : placeholder}
                </span>
                <ChevronDown
                    size={16}
                    className={`text-slate-400 shrink-0 transition-transform duration-200 ${open ? 'rotate-180 text-[#38BDF8]' : ''
                        }`}
                />
            </button>

            {open && (
                <div className="absolute left-0 right-0 mt-1.5 bg-[#131C2E] border border-white/[0.12] rounded-2xl shadow-2xl shadow-black/70 py-1.5 z-40 max-h-60 overflow-y-auto animate-fade-in-up">
                    {options.map((opt) => {
                        const isSelected = opt.value === value;
                        return (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                    onChange(opt.value);
                                    setOpen(false);
                                }}
                                className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm transition-colors text-left cursor-pointer ${isSelected
                                    ? 'bg-[#1E5A7A]/30 text-[#38BDF8] font-bold'
                                    : 'text-slate-200 hover:bg-white/[0.05] font-medium'
                                    }`}
                            >
                                <span className="truncate">{opt.label}</span>
                                {isSelected && <Check size={15} className="text-[#38BDF8] shrink-0" />}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default function CostView({ projectId, project, onProjectUpdated }: CostViewProps) {
    const c = useProjectCost({
        projectId,
        initialBudget: project?.budget,
        initialCurrency: project?.currency,
        onProjectUpdated,
    });

    if (c.isLoading) {
        return (
            <div className="flex items-center justify-center py-20 bg-[#111827] rounded-3xl border border-white/[0.07]">
                <Loader2 className="w-7 h-7 text-[#38BDF8] animate-spin" />
            </div>
        );
    }

    const numberInputClass =
        'w-full bg-[#0B0F1A] border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/15 transition-all [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none';

    const textInputClass =
        'w-full bg-[#0B0F1A] border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/15 transition-all';

    return (
        <>
            <div className="space-y-6 animate-fade-in-up">
                {c.error && (
                    <div className="flex items-center gap-2.5 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
                        <AlertCircle size={18} className="shrink-0" />
                        <span>{c.error}</span>
                    </div>
                )}

                {/* KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    <div className="bg-[#111827] p-5 rounded-3xl border border-white/[0.07]">
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Project Budget</span>
                            <div className="w-9 h-9 rounded-xl bg-[#1E5A7A]/20 text-[#38BDF8] flex items-center justify-center">
                                <Wallet size={18} />
                            </div>
                        </div>
                        <p className="text-2xl font-black text-slate-100 tabular-nums">{c.formatMoney(c.budget)}</p>
                    </div>

                    <div className="bg-[#111827] p-5 rounded-3xl border border-white/[0.07]">
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Spent</span>
                            <div className="w-9 h-9 rounded-xl bg-[#B03052]/15 text-[#F43F5E] flex items-center justify-center">
                                <TrendingDown size={18} />
                            </div>
                        </div>
                        <p className="text-2xl font-black text-slate-100 tabular-nums">{c.formatMoney(c.totalSpent)}</p>
                    </div>

                    <div className="bg-[#111827] p-5 rounded-3xl border border-white/[0.07]">
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Remaining</span>
                            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                                <PiggyBank size={18} />
                            </div>
                        </div>
                        <p
                            className={`text-2xl font-black tabular-nums ${c.remaining < 0 ? 'text-rose-400' : 'text-emerald-400'
                                }`}
                        >
                            {c.formatMoney(c.remaining)}
                        </p>
                    </div>

                    <div className="bg-[#111827] p-5 rounded-3xl border border-white/[0.07]">
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Budget Used</span>
                            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
                                <Percent size={18} />
                            </div>
                        </div>
                        <p
                            className={`text-2xl font-black tabular-nums ${c.isOverBudget ? 'text-rose-400' : 'text-slate-100'
                                }`}
                        >
                            {c.spentPct}%
                        </p>
                        <div className="w-full h-2 bg-white/[0.06] rounded-full overflow-hidden mt-3">
                            <div
                                className={`h-full rounded-full transition-all duration-500 ${c.isOverBudget
                                    ? 'bg-rose-500'
                                    : c.spentPct >= 80
                                        ? 'bg-amber-400'
                                        : 'bg-gradient-to-r from-[#1E5A7A] to-[#38BDF8]'
                                    }`}
                                style={{ width: `${Math.min(c.spentPct, 100)}%` }}
                            />
                        </div>
                    </div>
                </div>

                {/* Budget Settings + Add Expense */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Budget Form */}
                    <form
                        onSubmit={c.handleSaveBudget}
                        className="lg:col-span-4 bg-[#111827] p-6 rounded-3xl border border-white/[0.07] space-y-4"
                    >
                        <div>
                            <h3 className="text-base font-extrabold text-slate-100">Budget Allocation</h3>
                            <p className="text-xs text-slate-400 mt-1">
                                Set the planned budget and currency for this project.
                            </p>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-400 mb-1.5">Budget Amount</label>
                            <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={c.budgetInput}
                                onChange={(e) => c.setBudgetInput(e.target.value)}
                                className={numberInputClass}
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-400 mb-1.5">Currency</label>
                            <DarkSelect
                                value={c.currencyInput}
                                onChange={c.setCurrencyInput}
                                options={CURRENCIES}
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={c.isSavingBudget}
                            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E5A7A] hover:bg-[#256E96] text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                        >
                            {c.isSavingBudget ? (
                                <Loader2 size={15} className="animate-spin" />
                            ) : c.budgetSavedToast ? (
                                <Check size={15} />
                            ) : null}
                            {c.budgetSavedToast ? 'Saved!' : 'Save Budget'}
                        </button>
                    </form>

                    {/* Add Expense Form */}
                    <form
                        onSubmit={c.handleAddExpense}
                        className="lg:col-span-8 bg-[#111827] p-6 rounded-3xl border border-white/[0.07] space-y-4"
                    >
                        <h3 className="text-base font-extrabold text-slate-100">Log New Expense</h3>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1.5">Expense Title *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g., Cloud Hosting / Design Tool"
                                    value={c.title}
                                    onChange={(e) => c.setTitle(e.target.value)}
                                    className={textInputClass}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1.5">Amount *</label>
                                <input
                                    type="number"
                                    required
                                    step="0.01"
                                    min="0"
                                    placeholder="0.00"
                                    value={c.amount}
                                    onChange={(e) => c.setAmount(e.target.value)}
                                    className={numberInputClass}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1.5">Category</label>
                                <DarkSelect
                                    value={c.category}
                                    onChange={c.setCategory}
                                    options={CATEGORIES}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1.5">Date</label>
                                <DatePicker
                                    value={c.expenseDate}
                                    onChange={(val) => c.setExpenseDate(val)}
                                    className="w-full"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1.5">Status</label>
                                <DarkSelect
                                    value={c.status}
                                    onChange={c.setStatus}
                                    options={STATUSES}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1.5">Notes (Optional)</label>
                                <input
                                    type="text"
                                    placeholder="Short note..."
                                    value={c.notes}
                                    onChange={(e) => c.setNotes(e.target.value)}
                                    className={textInputClass}
                                />
                            </div>
                        </div>

                        <div className="flex justify-end pt-2">
                            <button
                                type="submit"
                                disabled={c.isAdding}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#1E5A7A] to-[#38BDF8] text-slate-950 text-xs font-black hover:opacity-95 transition-opacity disabled:opacity-50 cursor-pointer"
                            >
                                {c.isAdding ? <Loader2 size={15} className="animate-spin" /> : <Plus size={16} />}
                                Add Expense
                            </button>
                        </div>
                    </form>
                </div>

                {/* Expenses Table */}
                <div className="bg-[#111827] rounded-3xl border border-white/[0.07] overflow-hidden">
                    <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between">
                        <h3 className="text-base font-extrabold text-slate-100">Project Expenses</h3>
                        <span className="text-xs font-bold text-slate-400">{c.expenses.length} items</span>
                    </div>

                    {c.expenses.length === 0 ? (
                        <div className="p-10 text-center text-sm text-slate-400">
                            No expenses logged yet for this project.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-white/[0.06] text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-white/[0.02]">
                                        <th className="py-3.5 px-6">Title</th>
                                        <th className="py-3.5 px-4">Category</th>
                                        <th className="py-3.5 px-4">Date</th>
                                        <th className="py-3.5 px-4">Status</th>
                                        <th className="py-3.5 px-4 text-right">Amount</th>
                                        <th className="py-3.5 px-4 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/[0.05] text-sm">
                                    {c.expenses.map((exp) => {
                                        const isPaid = exp.status?.toLowerCase() === 'paid';
                                        const isToggling = c.togglingExpenseId === exp.id;
                                        const nextLabel = isPaid ? 'Pending' : 'Paid';

                                        return (
                                            <tr key={exp.id} className="hover:bg-white/[0.03] transition-colors">
                                                <td className="py-3.5 px-6">
                                                    <div className="font-bold text-slate-100">{exp.title}</div>
                                                    {exp.notes && (
                                                        <div className="text-xs text-slate-500 mt-0.5">{exp.notes}</div>
                                                    )}
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white/[0.05] text-slate-300 capitalize">
                                                        {exp.category}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-4 text-slate-400 text-xs tabular-nums">
                                                    {exp.expense_date}
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    <button
                                                        type="button"
                                                        disabled={isToggling}
                                                        onClick={() => c.handleToggleExpenseStatus(exp)}
                                                        title={`Click to mark as ${nextLabel}`}
                                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase transition-all cursor-pointer disabled:opacity-50 ${isPaid
                                                            ? 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 border border-emerald-500/30'
                                                            : 'bg-amber-500/15 text-amber-400 hover:bg-amber-500/25 border border-amber-500/30'
                                                            }`}
                                                    >
                                                        {isToggling ? (
                                                            <Loader2 size={11} className="animate-spin" />
                                                        ) : (
                                                            <RefreshCw size={10} />
                                                        )}
                                                        <span>{exp.status}</span>
                                                    </button>
                                                </td>
                                                <td className="py-3.5 px-4 text-right font-extrabold text-slate-100 tabular-nums">
                                                    {c.formatMoney(exp.amount)}
                                                </td>
                                                <td className="py-3.5 px-4 text-right">
                                                    <button
                                                        type="button"
                                                        onClick={() => c.requestDeleteExpense(exp)}
                                                        title="Delete expense"
                                                        className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                                    >
                                                        <Trash2 size={15} />
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            <ConfirmModal
                isOpen={!!c.expenseToDelete}
                onClose={c.cancelDeleteExpense}
                onConfirm={c.confirmDeleteExpense}
                title="Delete Expense?"
                description={
                    <>
                        Are you sure you want to delete{' '}
                        <span className="font-bold text-slate-100">{c.expenseToDelete?.title}</span> (
                        <span className="font-bold text-slate-200 tabular-nums">
                            {c.expenseToDelete ? c.formatMoney(c.expenseToDelete.amount) : ''}
                        </span>
                        )? This action cannot be undone.
                    </>
                }
                confirmText="Yes, Delete"
                variant="danger"
                icon={<Trash2 size={24} strokeWidth={1.75} />}
                isLoading={c.isDeletingExpense}
            />
        </>
    );
}