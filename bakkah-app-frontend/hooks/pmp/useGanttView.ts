'use client';

import { useState, useRef, useEffect, useMemo } from 'react';

interface UseGanttViewProps {
    tasks: any[];
    project: any;
    onUpdate?: (taskId: string, field: string, value: any) => void;
    teams?: any[];
    users?: any[];
}

export function useGanttView({ tasks, project, onUpdate, teams, users }: UseGanttViewProps) {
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

    useEffect(() => {
        if (!containerRef.current) return;
        const observer = new ResizeObserver((entries) => {
            setTimelineWidth(entries[0].contentRect.width);
        });
        observer.observe(containerRef.current);
        return () => observer.disconnect();
    }, []);

    const getTaskDates = (task: any) => {
        if (tempDates[task.id]) return tempDates[task.id];
        const start = task.start_date ? new Date(task.start_date) : new Date(task.created_at);
        start.setHours(0, 0, 0, 0);
        let due = task.due_date ? new Date(task.due_date) : new Date(start);
        due.setHours(0, 0, 0, 0);
        if (due < start) due = new Date(start);
        return { start, due };
    };

    useEffect(() => {
        if (!dragState) return;

        const handleMouseMove = (e: MouseEvent) => {
            if (!containerRef.current) return;
            const dayWidth = containerRef.current.offsetWidth / 14;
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

            const currentTask = tasks.find((t: any) => t.id === dragState.taskId);
            if (currentTask?.depends_on_task_id) {
                const depTask = tasks.find((t: any) => t.id === currentTask.depends_on_task_id);
                if (depTask) {
                    const depDates = getTaskDates(depTask);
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
                const projStart = project.start_date ? new Date(project.start_date) : null;
                const projDue = project.due_date ? new Date(project.due_date) : null;

                if (projStart) projStart.setHours(0, 0, 0, 0);
                if (projDue) projDue.setHours(0, 0, 0, 0);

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
                    const offset = d.getTimezoneOffset() * 60000;
                    return new Date(d.getTime() - offset).toISOString().split('T')[0];
                };

                const startStr = formatDate(start);
                const currentTask = tasks.find((t: any) => t.id === dragState.taskId);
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
    }, [dragState, onUpdate, tasks, project]);

    const groupedTasks = useMemo(() => {
        if (!tasks) return {};
        return tasks.reduce((acc: any, task: any) => {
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

            if (!acc[groupName]) acc[groupName] = [];
            acc[groupName].push(task);
            return acc;
        }, {});
    }, [tasks, teams, users]);

    const taskYPositions = useMemo(() => {
        const positions: Record<string, number> = {};
        let currentY = 0;
        Object.entries(groupedTasks).forEach(([_, teamTasks]: [string, any]) => {
            currentY += 44;
            teamTasks.forEach((task: any) => {
                positions[task.id] = currentY + 36;
                currentY += 72;
            });
        });
        return positions;
    }, [groupedTasks]);

    const baseDate = new Date();
    baseDate.setHours(0, 0, 0, 0);
    baseDate.setDate(baseDate.getDate() + dateOffset);

    const timelineDays = Array.from({ length: 14 }).map((_, i) => {
        const d = new Date(baseDate);
        d.setDate(baseDate.getDate() - 3 + i);
        return d;
    });

    const timelineStartDate = timelineDays[0];
    const todayIndex = timelineDays.findIndex(d => d.toDateString() === new Date().toDateString());

    const handleMouseDown = (e: React.MouseEvent, type: 'move' | 'left' | 'right', task: any) => {
        e.stopPropagation();
        const { start, due } = getTaskDates(task);
        setDragState({ type, taskId: task.id, startX: e.clientX, originalStart: start, originalDue: due });
    };

    return {
        containerRef,
        dragState,
        timelineWidth,
        setDateOffset,
        getTaskDates,
        groupedTasks,
        taskYPositions,
        timelineDays,
        timelineStartDate,
        todayIndex,
        handleMouseDown,
    };
}