'use client';

import { useState, useEffect, useCallback } from 'react';
import { PmpService } from '@/services/pmp.service';

export interface ExpenseItem {
    id: string;
    title: string;
    amount: number;
    category: string;
    status: string;
    expense_date: string;
    notes?: string | null;
}

export interface CostSummary {
    project_id: string;
    budget: number;
    currency: string;
    total_spent: number;
    paid_amount: number;
    pending_amount: number;
    remaining_budget: number;
    spent_percentage: number;
    is_over_budget: boolean;
    by_category: Record<string, number>;
}

interface UseProjectCostParams {
    projectId: string;
    initialBudget?: number;
    initialCurrency?: string;
    onProjectUpdated?: () => void;
}

export function useProjectCost({
    projectId,
    initialBudget = 0,
    initialCurrency = 'USD',
    onProjectUpdated,
}: UseProjectCostParams) {
    const [summary, setSummary] = useState<CostSummary | null>(null);
    const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Budget state
    const [budgetInput, setBudgetInput] = useState<string>(String(initialBudget));
    const [currencyInput, setCurrencyInput] = useState<string>(initialCurrency);
    const [isSavingBudget, setIsSavingBudget] = useState(false);
    const [budgetSavedToast, setBudgetSavedToast] = useState(false);

    // New expense form state
    const [title, setTitle] = useState('');
    const [amount, setAmount] = useState('');
    const [category, setCategory] = useState('general');
    const [status, setStatus] = useState('paid');
    const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().split('T')[0]);
    const [notes, setNotes] = useState('');
    const [isAdding, setIsAdding] = useState(false);

    // Expense status toggle & delete confirmation state
    const [togglingExpenseId, setTogglingExpenseId] = useState<string | null>(null);
    const [expenseToDelete, setExpenseToDelete] = useState<ExpenseItem | null>(null);
    const [isDeletingExpense, setIsDeletingExpense] = useState(false);

    const loadCostData = useCallback(async () => {
        if (!projectId) return;
        setIsLoading(true);
        setError(null);
        try {
            const data = await PmpService.getProjectExpenses(projectId);
            setSummary(data.summary);
            setExpenses(data.expenses || []);
            setBudgetInput(String(data.summary?.budget ?? initialBudget ?? 0));
            setCurrencyInput(data.summary?.currency ?? initialCurrency ?? 'USD');
        } catch (err: any) {
            setError(err?.message || 'Could not load cost data');
        } finally {
            setIsLoading(false);
        }
    }, [projectId, initialBudget, initialCurrency]);

    useEffect(() => {
        loadCostData();
    }, [loadCostData]);

    const handleSaveBudget = async (e: React.FormEvent) => {
        e.preventDefault();
        const parsedBudget = parseFloat(budgetInput);
        if (isNaN(parsedBudget) || parsedBudget < 0) return;

        setIsSavingBudget(true);
        setError(null);
        try {
            await PmpService.updateProjectBudget(projectId, {
                budget: parsedBudget,
                currency: currencyInput,
            });
            await loadCostData();
            onProjectUpdated?.();
            setBudgetSavedToast(true);
            setTimeout(() => setBudgetSavedToast(false), 2000);
        } catch (err: any) {
            setError(err?.message || 'Failed to update budget');
        } finally {
            setIsSavingBudget(false);
        }
    };

    const handleAddExpense = async (e: React.FormEvent) => {
        e.preventDefault();
        const parsedAmount = parseFloat(amount);
        if (!title.trim() || isNaN(parsedAmount) || parsedAmount < 0) return;

        setIsAdding(true);
        setError(null);
        try {
            await PmpService.createProjectExpense(projectId, {
                title: title.trim(),
                amount: parsedAmount,
                category,
                status,
                expense_date: expenseDate || undefined,
                notes: notes.trim() || null,
            });
            setTitle('');
            setAmount('');
            setNotes('');
            await loadCostData();
        } catch (err: any) {
            setError(err?.message || 'Failed to add expense');
        } finally {
            setIsAdding(false);
        }
    };

    const handleToggleExpenseStatus = async (expense: ExpenseItem) => {
        const nextStatus = expense.status?.toLowerCase() === 'paid' ? 'pending' : 'paid';
        setTogglingExpenseId(expense.id);
        setError(null);

        // Optimistic UI update
        setExpenses((prev) =>
            prev.map((item) => (item.id === expense.id ? { ...item, status: nextStatus } : item))
        );

        try {
            const serviceAny = PmpService as any;
            if (typeof serviceAny.updateProjectExpense === 'function') {
                await serviceAny.updateProjectExpense(projectId, expense.id, { status: nextStatus });
            } else if (typeof serviceAny.updateExpense === 'function') {
                await serviceAny.updateExpense(expense.id, { status: nextStatus });
            } else {
                throw new Error('Expense update method is not defined in PmpService');
            }
            await loadCostData();
        } catch (err: any) {
            // Revert optimistic update on failure
            setExpenses((prev) =>
                prev.map((item) => (item.id === expense.id ? { ...item, status: expense.status } : item))
            );
            setError(err?.message || 'Failed to update expense status');
        } finally {
            setTogglingExpenseId(null);
        }
    };

    const requestDeleteExpense = (expense: ExpenseItem) => {
        setExpenseToDelete(expense);
    };

    const cancelDeleteExpense = () => {
        if (isDeletingExpense) return;
        setExpenseToDelete(null);
    };

    const confirmDeleteExpense = async () => {
        if (!expenseToDelete) return;
        setIsDeletingExpense(true);
        setError(null);
        try {
            await PmpService.deleteProjectExpense(projectId, expenseToDelete.id);
            setExpenseToDelete(null);
            await loadCostData();
        } catch (err: any) {
            setError(err?.message || 'Failed to delete expense');
        } finally {
            setIsDeletingExpense(false);
        }
    };

    const currency = summary?.currency || 'USD';
    const budget = summary?.budget ?? 0;
    const totalSpent = summary?.total_spent ?? 0;
    const remaining = summary?.remaining_budget ?? 0;
    const spentPct = summary?.spent_percentage ?? 0;
    const isOverBudget = summary?.is_over_budget ?? false;

    const formatMoney = (val: number) =>
        `${Number(val || 0).toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })} ${currency}`;

    return {
        summary,
        expenses,
        isLoading,
        error,
        budgetInput,
        setBudgetInput,
        currencyInput,
        setCurrencyInput,
        isSavingBudget,
        budgetSavedToast,
        title,
        setTitle,
        amount,
        setAmount,
        category,
        setCategory,
        status,
        setStatus,
        expenseDate,
        setExpenseDate,
        notes,
        setNotes,
        isAdding,
        togglingExpenseId,
        expenseToDelete,
        isDeletingExpense,
        handleSaveBudget,
        handleAddExpense,
        handleToggleExpenseStatus,
        requestDeleteExpense,
        cancelDeleteExpense,
        confirmDeleteExpense,
        budget,
        totalSpent,
        remaining,
        spentPct,
        isOverBudget,
        formatMoney,
    };
}