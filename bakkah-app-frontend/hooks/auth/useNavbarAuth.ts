'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthService } from '@/services/auth.service';
import { pmpCache } from '@/lib/pmpCache';

export function useNavbarAuth() {
    const [user, setUser] = useState<any>(null);
    const [isAdmin, setIsAdmin] = useState(false);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const resolveSession = async (session: any) => {
            if (session?.user) {
                setUser(session.user);
                const { data: profile } = await supabase
                    .from('profiles')
                    .select('role')
                    .eq('id', session.user.id)
                    .single();
                setIsAdmin(profile?.role === 'admin');
            } else {
                setUser(null);
                setIsAdmin(false);
            }
            setIsLoading(false);
        };

        supabase.auth.getSession().then(({ data: { session } }) => resolveSession(session));

        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            resolveSession(session);
        });

        return () => subscription.unsubscribe();
    }, []);

    const handleLogout = async () => {
        try {
            pmpCache.clear();
            await AuthService.signOut();
            window.location.href = '/';
        } catch (error) {
            console.error('Logout failed', error);
        }
    };

    return { user, isAdmin, isLoading, handleLogout };
}