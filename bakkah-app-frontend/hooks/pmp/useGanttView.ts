'use client';

import { useState, useRef, useEffect, useMemo, useCallback } from 'react';

interface UseGanttViewProps {
    tasks: any[];
    allTasks?: any[];
    project: any;
    onUpdate?: (taskId: string, field: string, value: any) => void;
    teams?: any[];
    users?: any[];
}

export type GanttZoomRange = 14 | 30 | 60;

const GROUP_ROW_HEIGHT = 34;
const TASK_ROW_HEIGHT = 44;
const SUBTASK_ROW_HEIGHT = 36;

const parseLocalDate = (dateInput: any): Date | null => {
    if (!dateInput) return null;
    const str = String(dateInput);
    const ymdMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (ymdMatch) {
        const y = Number(ymdMatch[1]);
        const m = Number(ymdMatch[2]);
        const d = Number(ymdMatch[3]);
        return new Date(y, m - 1, d);
    }
    const parsed = new Date(str);
    if (isNaN(parsed.getTime())) return null;
    return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
};

const getCreatedTimestamp = (task: any): number => {
    if (!task?.created_at) return 0;
    const parsed = new Date(String(task.created_at));
    return isNaN(parsed.getTime()) ? 0 : parsed.getTime();
};

export function useGanttView({ tasks, allTasks, project, onUpdate, teams, users }: UseGanttViewProps) {
    const containerRef = useRef<HTMLDivElement>(null);

    const [dragState, setDragState] = useState<{
        type: 'move' | 'left' | 'right';
        taskId: string;
        startX: number;
        originalStart: Date;
        originalDue: Date;
    } | null>(null);
    const [tempDates, setTempDates] = useState<Record<string, { start: Date; due: Date }>>({});
    const tempDatesRef = useRef<Record<string, { start: Date; due: Date }>>({});
    const [timelineWidth, setTimelineWidth] = useState(0);
    const [dateOffset, setDateOffset] = useState(0);
    const [visibleDays, setVisibleDays] = useState<GanttZoomRange>(30);

    const storageKey = project?.id ? `pmp_gantt_expanded_${project.id}` : null;
    const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({});

    useEffect(() => {
        if (!storageKey) return;
        try {
            const saved = localStorage.getItem(storageKey);
            if (saved) {
                setExpandedTasks(JSON.parse(saved));
            }
        } catch {
            // ignore storage errors
        }
    }, [storageKey]);

    const sourceTasks = useMemo(() => {
        if (allTasks && allTasks.length > 0) return allTasks;
        return tasks || [];
    }, [allTasks, tasks]);

    const toggleExpandTask = useCallback((taskId: string, e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
        setExpandedTasks(prev => {
            const next = { ...prev, [taskId]: !prev[taskId] };
            if (storageKey) {
                try {
                    localStorage.setItem(storageKey, JSON.stringify(next));
                } catch {
                    // ignore storage errors
                }
            }
            return next;
        });
    }, [storageKey]);

    useEffect(() => {
        if (!containerRef.current) return;
        const observer = new ResizeObserver((entries) => {
            setTimelineWidth(entries[0].contentRect.width);
        });
        observer.observe(containerRef.current);
        return () => observer.disconnect();
    }, []);

    const getTaskDates = useCallback((task: any) => {
        if (tempDates[task.id]) return tempDates[task.id];
        const fallback = parseLocalDate(task.created_at) || new Date();

        if (task.is_milestone) {
            const milestoneDate =
                parseLocalDate(task.due_date) ||
                parseLocalDate(task.start_date) ||
                fallback;
            return { start: milestoneDate, due: milestoneDate };
        }

        const start = parseLocalDate(task.start_date) || fallback;
        let due = parseLocalDate(task.due_date) || new Date(start);
        if (due < start) due = new Date(start);
        return { start, due };
    }, [tempDates]);

    const compareByCreatedAsc = useCallback((a: any, b: any) => {
        return getCreatedTimestamp(a) - getCreatedTimestamp(b);
    }, []);

    const subtasksByParent = useMemo(() => {
        const map: Record<string, any[]> = {};
        sourceTasks.forEach((t: any) => {
            if (t.parent_task_id) {
                if (!map[t.parent_task_id]) map[t.parent_task_id] = [];
                map[t.parent_task_id].push(t);
            }
        });
        Object.keys(map).forEach((parentId) => {
            map[parentId].sort(compareByCreatedAsc);
        });
        return map;
    }, [sourceTasks, compareByCreatedAsc]);

    const getEffectiveDates = useCallback((task: any): { start: Date; due: Date } => {
        const subs = subtasksByParent[task.id] || [];
        const datedSubs = subs.filter((s: any) => s.start_date || s.due_date || s.is_milestone || tempDates[s.id]);

        if (!task.parent_task_id && datedSubs.length > 0) {
            let minStart: Date | null = null;
            let maxDue: Date | null = null;

            for (const sub of datedSubs) {
                const d = getTaskDates(sub);
                if (minStart === null || d.start.getTime() < minStart.getTime()) {
                    minStart = d.start;
                }
                if (maxDue === null || d.due.getTime() > maxDue.getTime()) {
                    maxDue = d.due;
                }
            }

            const ownStart = parseLocalDate(task.start_date);
            const ownDue = parseLocalDate(task.due_date);

            const start: Date =
                ownStart && minStart && ownStart.getTime() < minStart.getTime()
                    ? ownStart
                    : (minStart ?? getTaskDates(task).start);

            let due: Date =
                ownDue && maxDue && ownDue.getTime() > maxDue.getTime()
                    ? ownDue
                    : (maxDue ?? getTaskDates(task).due);

            if (due.getTime() < start.getTime()) {
                due = new Date(start);
            }

            return { start, due };
        }

        return getTaskDates(task);
    }, [subtasksByParent, tempDates, getTaskDates]);

    useEffect(() => {
        if (!dragState) return;

        const handleMouseMove = (e: MouseEvent) => {
            if (!containerRef.current) return;
            const dayWidth = containerRef.current.offsetWidth / visibleDays;
            const deltaDays = Math.round((e.clientX - dragState.startX) / dayWidth);

            let newStart = new Date(dragState.originalStart);
            let newDue = new Date(dragState.originalDue);

            if (dragState.type === 'move') {
                newStart.setDate(newStart.getDate() + deltaDays);
                newDue.setDate(newDue.getDate() + deltaDays);
            } else if (dragState.type === 'left') {
                newStart.setDate(newStart.getDate() + deltaDays);
                if (newStart > newDue) newStart = new Date(newDue);
            } else if (dragState.type === 'right') {
                newDue.setDate(newDue.getDate() + deltaDays);
                if (newDue < newStart) newDue = new Date(newStart);
            }

            const currentTask = sourceTasks.find((t: any) => t.id === dragState.taskId);
            if (currentTask?.depends_on_task_id) {
                const depTask = sourceTasks.find((t: any) => t.id === currentTask.depends_on_task_id);
                if (depTask) {
                    const depDates = getEffectiveDates(depTask);
                    const depDue = new Date(depDates.due);
                    depDue.setHours(0, 0, 0, 0);

                    if (newStart < depDue) {
                        newStart = new Date(depDue);
                        if (dragState.type === 'move') {
                            const duration = dragState.originalDue.getTime() - dragState.originalStart.getTime();
                            newDue = new Date(newStart.getTime() + duration);
                        }
                    }
                }
            }

            if (project) {
                const projStart = parseLocalDate(project.start_date);
                const projDue = parseLocalDate(project.due_date);

                if (projStart && newStart < projStart) {
                    newStart = new Date(projStart);
                    if (dragState.type === 'move') {
                        const duration = dragState.originalDue.getTime() - dragState.originalStart.getTime();
                        newDue = new Date(newStart.getTime() + duration);
                    }
                }

                if (projDue && newDue > projDue) {
                    newDue = new Date(projDue);
                    if (dragState.type === 'move') {
                        const duration = dragState.originalDue.getTime() - dragState.originalStart.getTime();
                        newStart = new Date(newDue.getTime() - duration);

                        if (projStart && newStart < projStart) {
                            newStart = new Date(projStart);
                        }
                    }
                }
            }

            const next = { [dragState.taskId]: { start: newStart, due: newDue } };
            tempDatesRef.current = next;
            setTempDates(next);
        };

        const handleMouseUp = () => {
            const latestDates = tempDatesRef.current[dragState.taskId];
            if (latestDates && onUpdate) {
                const { start, due } = latestDates;
                const formatDate = (d: Date) => {
                    const y = d.getFullYear();
                    const m = String(d.getMonth() + 1).padStart(2, '0');
                    const day = String(d.getDate()).padStart(2, '0');
                    return `${y}-${m}-${day}`;
                };

                const startStr = formatDate(start);
                const currentTask = sourceTasks.find((t: any) => t.id === dragState.taskId);
                const dueStr = currentTask?.is_milestone ? startStr : formatDate(due);

                const origStartStr = formatDate(dragState.originalStart);
                const origDueStr = formatDate(dragState.originalDue);

                if (startStr !== origStartStr) onUpdate(dragState.taskId, 'start_date', startStr);
                if (dueStr !== origDueStr && !currentTask?.is_milestone) {
                    setTimeout(() => onUpdate(dragState.taskId, 'due_date', dueStr), 50);
                }
            }
            tempDatesRef.current = {};
            setDragState(null);
            setTempDates({});
        };

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, [dragState, onUpdate, sourceTasks, project, visibleDays, getEffectiveDates]);

    const groupedTasks = useMemo(() => {
        const mainOnly = sourceTasks.filter((t: any) => !t.parent_task_id);
        if (mainOnly.length === 0) return {};

        const acc = mainOnly.reduce((groups: any, task: any) => {
            let groupName = 'General Tasks';

            if (task.team_id) {
                const foundTeam = teams?.find((t: any) => t.id === task.team_id);
                if (foundTeam) {
                    groupName = foundTeam.name;
                } else if (task.team_id.length < 30) {
                    groupName = task.team_id;
                }
            } else if (task.assignee_id) {
                const foundUser = users?.find((u: any) => u.id === task.assignee_id);
                if (foundUser) {
                    groupName = foundUser.name || foundUser.full_name || 'Assigned Tasks';
                } else if (task.assignee_id.length < 30) {
                    groupName = task.assignee_id;
                }
            }

            if (!groups[groupName]) groups[groupName] = [];
            groups[groupName].push(task);
            return groups;
        }, {});

        Object.keys(acc).forEach((groupName) => {
            acc[groupName].sort(compareByCreatedAsc);
        });

        return acc;
    }, [sourceTasks, teams, users, compareByCreatedAsc]);

    const taskYPositions = useMemo(() => {
        const positions: Record<string, number> = {};
        let currentY = 0;
        Object.entries(groupedTasks).forEach(([_, teamTasks]: [string, any]) => {
            currentY += GROUP_ROW_HEIGHT;
            teamTasks.forEach((task: any) => {
                positions[task.id] = currentY + TASK_ROW_HEIGHT / 2;
                currentY += TASK_ROW_HEIGHT;

                const subs = subtasksByParent[task.id] || [];
                if (expandedTasks[task.id] && subs.length > 0) {
                    subs.forEach((sub: any) => {
                        positions[sub.id] = currentY + SUBTASK_ROW_HEIGHT / 2;
                        currentY += SUBTASK_ROW_HEIGHT;
                    });
                }
            });
        });
        return positions;
    }, [groupedTasks, subtasksByParent, expandedTasks]);

    const baseDate = new Date();
    baseDate.setHours(0, 0, 0, 0);
    baseDate.setDate(baseDate.getDate() + dateOffset);

    const leadDays = Math.min(3, Math.floor(visibleDays / 5));
    const timelineDays = Array.from({ length: visibleDays }).map((_, i) => {
        const d = new Date(baseDate);
        d.setDate(baseDate.getDate() - leadDays + i);
        return d;
    });

    const timelineStartDate = timelineDays[0];
    const todayIndex = timelineDays.findIndex(d => d.toDateString() === new Date().toDateString());

    const handleMouseDown = (e: React.MouseEvent, type: 'move' | 'left' | 'right', task: any) => {
        e.stopPropagation();
        const { start, due } = getEffectiveDates(task);
        setDragState({ type, taskId: task.id, startX: e.clientX, originalStart: start, originalDue: due });
    };

    return {
        containerRef,
        dragState,
        tempDates,
        timelineWidth,
        setDateOffset,
        visibleDays,
        setVisibleDays,
        expandedTasks,
        toggleExpandTask,
        subtasksByParent,
        sourceTasks,
        getTaskDates,
        getEffectiveDates,
        groupedTasks,
        taskYPositions,
        timelineDays,
        timelineStartDate,
        todayIndex,
        handleMouseDown,
    };
}