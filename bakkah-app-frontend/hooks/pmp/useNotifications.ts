'use client';

import { useState, useEffect } from 'react';
import { PmpService } from '@/services/pmp.service';
import { AppNotification } from '@/types/pmp.types';

interface UseNotificationsOptions {
    onInvitationResponded?: () => void;
}

export function useNotifications(options?: UseNotificationsOptions) {
    const [isOpen, setIsOpen] = useState(false);
    const [notifications, setNotifications] = useState<AppNotification[]>([]);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [respondingId, setRespondingId] = useState<string | null>(null);

    const fetchNotifs = async () => {
        if (typeof document !== 'undefined' && document.hidden) return;
        try {
            const data = await PmpService.getNotifications();
            setNotifications(data);
        } catch (error) {
            console.error(error);
        }
    };

    useEffect(() => {
        fetchNotifs();
        const interval = setInterval(fetchNotifs, 15000);

        const handleVisibilityChange = () => {
            if (!document.hidden) fetchNotifs();
        };
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            clearInterval(interval);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, []);

    const handleOpen = async () => {
        setIsOpen(!isOpen);
        if (!isOpen) {
            const unread = notifications.some(n => !n.is_read);
            if (unread) {
                await PmpService.markNotificationsRead();
                setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
            }
        }
    };

    const handleDelete = async (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        setDeletingId(id);
        try {
            await PmpService.deleteNotification(id);
            setNotifications(prev => prev.filter(n => n.id !== id));
        } catch (error) {
            console.error("Failed to delete notification", error);
        } finally {
            setDeletingId(null);
        }
    };

    const handleRespondInvitation = async (
        e: React.MouseEvent,
        notificationId: string,
        invitationId: string,
        action: 'accept' | 'decline'
    ) => {
        e.stopPropagation();
        setRespondingId(notificationId);
        try {
            await PmpService.respondToInvitation(invitationId, action);
            setNotifications(prev => prev.filter(n => n.id !== notificationId));
            try {
                await PmpService.deleteNotification(notificationId);
            } catch {
                // تجاهل لو الإشعار اتمسح أو اتحدث بالفعل
            }
            if (options?.onInvitationResponded) {
                options.onInvitationResponded();
            }
        } catch (error) {
            console.error(`Failed to ${action} invitation`, error);
        } finally {
            setRespondingId(null);
        }
    };

    const unreadCount = notifications.filter(n => !n.is_read).length;

    return {
        isOpen,
        setIsOpen,
        notifications,
        deletingId,
        respondingId,
        unreadCount,
        handleOpen,
        handleDelete,
        handleRespondInvitation,
    };
}