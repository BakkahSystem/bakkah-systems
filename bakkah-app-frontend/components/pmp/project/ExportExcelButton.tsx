'use client';

import { Menu } from '@base-ui/react/menu';
import { ChartNoAxesCombined, ChevronDown, FileSpreadsheet, GanttChart, Loader2, Table2, Wallet } from 'lucide-react';
import { useProjectExcelExport } from '@/hooks/pmp/useProjectExcelExport';

const sheets = [
    { scope: 'tasks', label: 'Tasks (Table)', icon: Table2 },
    { scope: 'gantt', label: 'Gantt Timeline', icon: GanttChart },
    { scope: 'metrics', label: 'Metrics', icon: ChartNoAxesCombined },
    { scope: 'cost', label: 'Cost', icon: Wallet },
] as const;

const itemClass = 'flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium outline-none data-highlighted:bg-white/10';

interface ExportExcelButtonProps {
    projectId?: string | null;
    projectName?: string | null;
    onNotify?: (message: string, type: 'success' | 'error') => void;
    disabled?: boolean;
    canViewCost: boolean;
}

export default function ExportExcelButton({
    projectId,
    projectName,
    canViewCost,
    onNotify,
    disabled = false,
}: ExportExcelButtonProps) {
    const { isExporting, exportExcel } = useProjectExcelExport({
        projectId,
        projectName,
        onNotify,
    });

    const availableSheets = sheets.filter(({ scope }) => scope !== 'cost' || canViewCost);
    const isDisabled = disabled || !projectId || isExporting;

    return (
        <Menu.Root>
            <Menu.Trigger
                type="button"
                disabled={isDisabled}
                aria-label={isExporting ? 'Exporting project report to Excel' : 'Export project report to Excel'}
                aria-busy={isExporting}
                title="Choose an Excel report (.xlsx)"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#111827] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
            >
                {isExporting ? (
                    <Loader2 size={14} className="animate-spin shrink-0" />
                ) : (
                    <FileSpreadsheet size={14} className="shrink-0" />
                )}
                <span>{isExporting ? 'Exporting...' : 'Export Excel'}</span>
                {!isExporting && <ChevronDown size={13} aria-hidden="true" />}
            </Menu.Trigger>
            <Menu.Portal>
                <Menu.Positioner align="end" sideOffset={6} className="z-[100]">
                    <Menu.Popup aria-label="Export Excel" className="w-56 max-w-[90vw] max-h-[var(--available-height)] overflow-auto rounded-xl border border-white/10 bg-[#131c2e] p-1.5 text-slate-200 shadow-xl outline-none">
                        <Menu.Item className={`${itemClass} text-emerald-300`} onClick={() => exportExcel('all')}>
                            <FileSpreadsheet size={16} aria-hidden="true" />
                            All sheets
                        </Menu.Item>
                        <Menu.Separator className="my-1 border-t border-white/10" />
                        <Menu.Group>
                            <Menu.GroupLabel className="px-3 py-1.5 text-xs font-semibold text-slate-400">Single sheet</Menu.GroupLabel>
                            {availableSheets.map(({ scope, label, icon: Icon }) => (
                                <Menu.Item key={scope} className={itemClass} onClick={() => exportExcel(scope)}>
                                    <Icon size={16} aria-hidden="true" />
                                    {label}
                                </Menu.Item>
                            ))}
                        </Menu.Group>
                    </Menu.Popup>
                </Menu.Positioner>
            </Menu.Portal>
        </Menu.Root>
    );
}
