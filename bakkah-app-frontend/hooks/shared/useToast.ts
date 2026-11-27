'use client';

import { useState, useRef, useEffect, useCallback } from 'react';

export interface ToastState {
    show: boolean;
    message: string;
    type: 'success' | 'error';
}

export function useToast(duration = 3500) {
    const [toast, setToast] = useState<ToastState>({
        show: false,
        message: '',
        type: 'success',
    });
    const timerRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, []);

    const showToast = useCallback(
        (message: string, type: 'success' | 'error' = 'success') => {
            if (timerRef.current) clearTimeout(timerRef.current);
            setToast({ show: true, message, type });
            timerRef.current = setTimeout(() => {
                setToast((prev) => ({ ...prev, show: false }));
            }, duration);
        },
        [duration]
    );

    const hideToast = useCallback(() => {
        if (timerRef.current) clearTimeout(timerRef.current);
        setToast((prev) => ({ ...prev, show: false }));
    }, []);

    return { toast, showToast, hideToast };
}