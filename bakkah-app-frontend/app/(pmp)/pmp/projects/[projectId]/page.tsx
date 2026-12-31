'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { List, LayoutTemplate, CalendarDays, Calendar, LineChart, Wallet, Sparkles, AlertTriangle, CalendarRange, MailPlus, Bot, StickyNote } from 'lucide-react';
import { useProjectPage, ProjectViewType } from '@/hooks/pmp/useProjectPage';
import { supabase } from '@/lib/supabase';
import { MeetingTargetInput } from '@/types/meetings.types';
import CalendarView from '@/components/pmp/project/CalendarView';
import TableView, { getStatusUI } from '@/components/pmp/project/TableView';
import KanbanView from '@/components/pmp/project/KanbanView';
import MetricsView from '@/components/pmp/project/MetricsView';
import GanttView from '@/components/pmp/project/GanttView';
import CostView from '@/components/pmp/project/CostView';
import AiHealthDashboard from '@/components/pmp/ai-health/AiHealthDashboard';
import TaskDetailsSidebar from '@/components/pmp/project/TaskDetailsSidebar';
import MeetingInviteModal from '@/components/pmp/meetings/MeetingInviteModal';
import ProjectCopilotDrawer from '@/components/pmp/chat/ProjectCopilotDrawer';
import LearnedLessonsDrawer from '@/components/pmp/project/LearnedLessonsDrawer';
import ExportExcelButton from '@/components/pmp/project/ExportExcelButton';
import DatePicker from '@/components/ui/DatePicker';
import Toast from '@/components/ui/Toast';
import { useToast } from '@/hooks/shared/useToast';

export default function ProjectPage() {
    const p = useProjectPage();
    const [currentUserId, setCurrentUserId] = useState<string | null>(null);
    const [spaceMemberRole, setSpaceMemberRole] = useState<string | null>(null);
    const [spaceOwnerId, setSpaceOwnerId] = useState<string | null>(null);
    const [isRoleResolved, setIsRoleResolved] = useState<boolean>(false);

    const [isInviteOpen, setIsInviteOpen] = useState<boolean>(false);
    const [inviteContext, setInviteContext] = useState<MeetingTargetInput | null>(null);
    const [isCopilotOpen, setIsCopilotOpen] = useState<boolean>(false);
    const [isLessonsOpen, setIsLessonsOpen] = useState<boolean>(false);
    const { toast, showToast } = useToast(4000);

    useEffect(() => {
        let active = true;
        const spaceId = p.project?.space_id;

        if (!spaceId) {
            setSpaceOwnerId(null);
            setSpaceMemberRole(null);
            setIsRoleResolved(true);
            return;
        }

        setIsRoleResolved(false);

        const resolveSpaceAccess = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (!active) return;

                const uid = user?.id ? String(user.id) : null;
                setCurrentUserId(uid);

                const [spaceRes, memberRes] = await Promise.all([
                    supabase
                        .from('spaces')
                        .select('id, owner_id')
                        .eq('id', spaceId)
                        .maybeSingle(),
                    uid
                        ? supabase
                            .from('space_members')
                            .select('role')
                            .eq('space_id', spaceId)
                            .eq('user_id', uid)
                            .maybeSingle()
                        : Promise.resolve({ data: null, error: null } as any),
                ]);

                if (!active) return;

                setSpaceOwnerId(spaceRes?.data?.owner_id ? String(spaceRes.data.owner_id) : null);
                setSpaceMemberRole(memberRes?.data?.role ? String(memberRes.data.role).toLowerCase() : null);
            } catch {
                if (!active) return;
                setSpaceOwnerId(null);
                setSpaceMemberRole(null);
            } finally {
                if (active) {
                    setIsRoleResolved(true);
                }
            }
        };

        resolveSpaceAccess();
        return () => {
            active = false;
        };
    }, [p.project?.space_id]);

    const canViewRestrictedTabs = useMemo(() => {
        if (!isRoleResolved) return false;
        if (!p.project?.space_id) return true;
        const isOwner = Boolean(currentUserId && spaceOwnerId && currentUserId === spaceOwnerId);
        return isOwner || spaceMemberRole === 'owner' || spaceMemberRole === 'admin';
    }, [isRoleResolved, p.project?.space_id, currentUserId, spaceOwnerId, spaceMemberRole]);

    useEffect(() => {
        if (isRoleResolved && !canViewRestrictedTabs && (p.activeView === 'cost' || p.activeView === 'ai')) {
            p.handleViewChange('table');
        }
    }, [isRoleResolved, canViewRestrictedTabs, p.activeView, p]);

    const tabs: { id: ProjectViewType; label: string; icon: React.ReactNode; isAi?: boolean }[] = useMemo(() => {
        const list: { id: ProjectViewType; label: string; icon: React.ReactNode; isAi?: boolean }[] = [
            { id: 'table', label: 'Table', icon: <List size={16} strokeWidth={2.5} /> },
            { id: 'kanban', label: 'Kanban', icon: <LayoutTemplate size={16} strokeWidth={2.5} /> },
            { id: 'gantt', label: 'Gantt Timeline', icon: <CalendarDays size={16} strokeWidth={2.5} /> },
            { id: 'calendar', label: 'Calendar', icon: <Calendar size={16} strokeWidth={2.5} /> },
            { id: 'metrics', label: 'Metrics', icon: <LineChart size={16} strokeWidth={2.5} /> },
        ];

        if (canViewRestrictedTabs) {
            list.push({ id: 'cost', label: 'Cost', icon: <Wallet size={16} strokeWidth={2.5} /> });
            list.push({ id: 'ai', label: 'AI Health', icon: <Sparkles size={16} strokeWidth={2.5} />, isAi: true });
        }

        return list;
    }, [canViewRestrictedTabs]);

    const startDateValue = p.project?.start_date
        ? new Date(p.project.start_date).toISOString().split('T')[0]
        : '';
    const dueDateValue = p.project?.due_date
        ? new Date(p.project.due_date).toISOString().split('T')[0]
        : '';

    const openProjectInvite = () => {
        if (!p.project?.id) return;
        setInviteContext({
            type: 'project',
            id: String(p.project.id),
            reference: p.project.name || null,
        });
        setIsInviteOpen(true);
    };

    const openTaskInvite = (payload: { type: 'task'; id: string; reference: string }) => {
        setInviteContext(payload);
        setIsInviteOpen(true);
    };

    const renderActiveView = () => {
        switch (p.activeView) {
            case 'table':
                return (
                    <TableView
                        projectId={p.project?.id}
                        tasks={p.mainTasks}
                        allTasks={p.tasks}
                        isLoading={p.isLoadingData}
                        onUpdate={p.handleUpdateTask}
                        onDelete={p.handleDeleteTask}
                        onCreate={p.handleCreateTask}
                        onCreateSubtask={p.handleCreateSubtask}
                        isCreating={p.isCreatingTask}
                        onTaskClick={p.setSelectedTask}
                        statuses={p.project?.statuses || ['To Do', 'In Progress', 'Done']}
                        onRefresh={p.fetchData}
                    />
                );
            case 'kanban':
                return (
                    <KanbanView
                        tasks={p.mainTasks}
                        allTasks={p.tasks}
                        isLoading={p.isLoadingData}
                        onUpdate={p.handleUpdateTask}
                        onTaskClick={p.setSelectedTask}
                        statuses={p.project?.statuses || ['To Do', 'In Progress', 'Done']}
                        onAddStatus={p.handleAddStatus}
                        onDeleteStatus={p.handleDeleteStatus}
                    />
                );
            case 'gantt':
                return (
                    <GanttView
                        tasks={p.mainTasks}
                        allTasks={p.tasks}
                        project={p.project}
                        isLoading={p.isLoadingData}
                        onTaskClick={p.setSelectedTask}
                        onUpdate={p.handleUpdateTask}
                        users={p.users}
                        teams={p.teams}
                    />
                );
            case 'calendar':
                return (
                    <CalendarView
                        tasks={p.mainTasks}
                        allTasks={p.tasks}
                        isLoading={p.isLoadingData}
                        onTaskClick={p.setSelectedTask}
                    />
                );
            case 'metrics':
                return (
                    <MetricsView
                        tasks={p.mainTasks}
                        allTasks={p.tasks}
                        isLoading={p.isLoadingData}
                    />
                );
            case 'cost':
                if (!canViewRestrictedTabs) return null;
                return p.project ? (
                    <CostView
                        projectId={p.project.id}
                        project={p.project}
                        onProjectUpdated={() => p.fetchData()}
                    />
                ) : null;
            case 'ai':
                if (!canViewRestrictedTabs) return null;
                return p.project ? (
                    <AiHealthDashboard projectId={p.project.id} />
                ) : (
                    <div className="bg-[#111827] border border-white/[0.08] rounded-3xl p-12 text-center text-sm text-slate-400">
                        Loading project context...
                    </div>
                );
            default:
                return null;
        }
    };

    return (
        <div className="space-y-6">
            {/* Project Hero Header */}
            <div className="relative bg-gradient-to-br from-[#131C2E] via-[#111827] to-[#0E1422] p-7 rounded-3xl border border-white/[0.08] shadow-xl animate-fade-in-up">
                <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
                    <div className="absolute -right-16 -top-16 w-64 h-64 bg-[#1E5A7A]/20 blur-[90px] rounded-full" />
                </div>

                <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-3 mb-2">
                            <h1 className="text-2xl md:text-3xl font-black text-slate-100 tracking-tight truncate">
                                {p.project ? p.project.name : 'Loading...'}
                            </h1>
                            {p.project && getStatusUI(p.dynamicProjectStatus)}
                            {p.project && (
                                <button
                                    type="button"
                                    onClick={openProjectInvite}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-[#38BDF8] bg-[#38BDF8]/10 hover:bg-[#38BDF8]/20 border border-[#38BDF8]/25 transition-colors cursor-pointer"
                                >
                                    <MailPlus size={14} />
                                    <span>Invite Meeting</span>
                                </button>
                            )}
                            {p.project && (
                                <button
                                    type="button"
                                    onClick={() => setIsLessonsOpen(true)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-amber-300 bg-amber-400/10 hover:bg-amber-400/20 border border-amber-400/25 transition-colors cursor-pointer"
                                >
                                    <StickyNote size={14} />
                                    <span>Lessons</span>
                                </button>
                            )}
                            {p.project && (
                                <ExportExcelButton
                                    projectId={p.project.id}
                                    projectName={p.project.name}
                                    canViewCost={canViewRestrictedTabs}
                                    onNotify={showToast}
                                />
                            )}
                            {p.project && (
                                <button
                                    type="button"
                                    onClick={() => setIsCopilotOpen(true)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold text-slate-950 bg-gradient-to-r from-[#38BDF8] to-[#22D3EE] hover:brightness-110 shadow-md shadow-[#38BDF8]/20 transition-all cursor-pointer"
                                >
                                    <Bot size={14} />
                                    <span>Project Copilot</span>
                                </button>
                            )}
                        </div>
                        <p className="text-slate-400 font-medium text-sm max-w-2xl leading-relaxed mb-5">
                            Manage your tasks, track progress, and collaborate seamlessly.
                        </p>

                        {p.project && (
                            <div className="inline-flex flex-wrap items-center gap-3 bg-[#0B0F1A]/80 px-4 py-2.5 rounded-2xl border border-white/[0.08]">
                                <span className="flex items-center gap-1.5 text-[11px] font-black text-slate-400 uppercase tracking-wider">
                                    <CalendarRange size={14} className="text-[#38BDF8]" />
                                    Timeline:
                                </span>
                                <div className="flex flex-wrap items-center gap-2">
                                    <DatePicker
                                        value={startDateValue}
                                        onChange={(val) => p.handleUpdateProjectDates('start_date', val)}
                                        maxDate={dueDateValue || undefined}
                                        placeholder="Start date"
                                        className="w-36"
                                    />
                                    <span className="text-slate-500 font-bold text-xs">→</span>
                                    <DatePicker
                                        value={dueDateValue}
                                        onChange={(val) => p.handleUpdateProjectDates('due_date', val)}
                                        minDate={startDateValue || undefined}
                                        placeholder="Due date"
                                        className="w-36"
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Progress Widget */}
                    <div className="w-full lg:w-72 bg-[#0B0F1A]/75 p-5 rounded-2xl border border-white/[0.08] shrink-0">
                        <div className="flex items-center justify-between mb-2.5">
                            <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider">Completion</span>
                            <span className="text-lg font-black text-[#38BDF8]">{p.projectProgress}%</span>
                        </div>
                        <div className="w-full h-2.5 bg-white/[0.06] rounded-full overflow-hidden">
                            <div
                                className="h-full bg-gradient-to-r from-[#1E5A7A] via-[#38BDF8] to-[#22D3EE] rounded-full transition-all duration-1000 shadow-[0_0_12px_rgba(56,189,248,0.5)]"
                                style={{ width: `${p.projectProgress}%` }}
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-1.5 border-b border-white/[0.08] pb-px overflow-x-auto hide-scrollbar">
                {tabs.map((tab) => {
                    const isActive = p.activeView === tab.id;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => p.handleViewChange(tab.id)}
                            className={`flex items-center gap-2 px-4 py-3 text-sm font-bold transition-all border-b-2 whitespace-nowrap rounded-t-xl ${isActive
                                ? tab.isAi
                                    ? 'border-[#F43F5E] text-[#F43F5E] bg-[#B03052]/10'
                                    : 'border-[#38BDF8] text-[#38BDF8] bg-[#1E5A7A]/15'
                                : tab.isAi
                                    ? 'border-transparent text-slate-400 hover:text-[#F43F5E] hover:bg-[#B03052]/10'
                                    : 'border-transparent text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                                }`}
                        >
                            {tab.icon}
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {/* Active View */}
            <div>{renderActiveView()}</div>

            <TaskDetailsSidebar
                task={p.selectedTask}
                isOpen={!!p.selectedTask}
                onClose={() => p.setSelectedTask(null)}
                onUpdate={p.handleUpdateTask}
                onDelete={p.handleDeleteTask}
                statuses={p.project?.statuses || ['To Do', 'In Progress', 'Done']}
                allTasks={p.tasks}
                refreshTasks={p.fetchData}
                project={p.project}
                onInviteTask={openTaskInvite}
            />

            <MeetingInviteModal
                isOpen={isInviteOpen}
                onClose={() => setIsInviteOpen(false)}
                context={inviteContext}
            />

            {p.project && (
                <LearnedLessonsDrawer
                    projectId={p.project.id}
                    projectName={p.project.name}
                    isOpen={isLessonsOpen}
                    onClose={() => setIsLessonsOpen(false)}
                />
            )}

            {p.project && (
                <ProjectCopilotDrawer
                    projectId={p.project.id}
                    projectName={p.project.name}
                    canViewBudget={canViewRestrictedTabs}
                    isOpen={isCopilotOpen}
                    onClose={() => setIsCopilotOpen(false)}
                    onTasksMutated={() => p.fetchData()}
                />
            )}

            {/* Toast Notification */}
            <Toast toast={toast} />

            {/* Blocked Warning Modal */}
            {p.blockedWarning && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity" onClick={() => p.setBlockedWarning(null)} />
                    <div className="relative bg-[#131C2E] border border-white/[0.1] rounded-3xl shadow-2xl w-full max-w-sm p-8 text-center animate-fade-in-up z-10">
                        <div className="w-16 h-16 bg-amber-500/15 text-amber-400 rounded-2xl flex items-center justify-center mx-auto mb-5 border border-amber-500/30">
                            <AlertTriangle size={32} strokeWidth={2.5} />
                        </div>
                        <h3 className="text-2xl font-black text-slate-100 mb-2">Task Blocked!</h3>
                        <p className="text-sm text-slate-400 font-medium mb-8 leading-relaxed">
                            Cannot start or complete this task. It is currently blocked by:
                            <span className="font-black text-[#38BDF8] mt-3 block p-2.5 bg-[#1E5A7A]/20 rounded-xl border border-[#38BDF8]/25">
                                &quot;{p.blockedWarning.taskName}&quot;
                            </span>
                        </p>
                        <button
                            onClick={() => p.setBlockedWarning(null)}
                            className="w-full px-5 py-3.5 bg-white/[0.06] text-slate-200 font-bold rounded-xl hover:bg-white/[0.12] transition-colors border border-white/[0.1]"
                        >
                            Understood
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}