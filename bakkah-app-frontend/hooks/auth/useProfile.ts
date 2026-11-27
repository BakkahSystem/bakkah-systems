'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { pmpCache } from '@/lib/pmpCache';
import { useToast } from '@/hooks/shared/useToast';

const CACHE_KEY = 'user_profile_session';

export function useProfile() {
    const router = useRouter();
    const cachedUser = pmpCache.get<any>(CACHE_KEY);

    const [user, setUser] = useState<any>(cachedUser || null);
    const [isLoading, setIsLoading] = useState(!cachedUser);

    const [username, setUsername] = useState(cachedUser?.user_metadata?.username || '');
    const [initialUsername, setInitialUsername] = useState(cachedUser?.user_metadata?.username || '');
    const [password, setPassword] = useState('');

    const [isSavingUser, setIsSavingUser] = useState(false);
    const [isSavingPass, setIsSavingPass] = useState(false);

    const { toast, showToast } = useToast(3500);

    useEffect(() => {
        const checkUser = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session?.user) {
                pmpCache.invalidate(CACHE_KEY);
                router.push('/signin');
                return;
            }
            const currentName = session.user.user_metadata?.username || '';
            setUser(session.user);
            setUsername(currentName);
            setInitialUsername(currentName);
            pmpCache.set(CACHE_KEY, session.user);
            setIsLoading(false);
        };
        checkUser();
    }, [router]);

    const handleUpdateProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = username.trim();
        if (!trimmed) return showToast('Username cannot be empty', 'error');

        setIsSavingUser(true);
        try {
            const [authRes, profileRes] = await Promise.all([
                supabase.auth.updateUser({ data: { username: trimmed } }),
                user ? supabase.from('profiles').update({ full_name: trimmed }).eq('id', user.id) : Promise.resolve({ error: null }),
            ]);

            if (authRes.error) throw authRes.error;
            if (profileRes.error) throw profileRes.error;

            const updatedUser = {
                ...user,
                user_metadata: { ...user?.user_metadata, username: trimmed },
            };
            setUser(updatedUser);
            setInitialUsername(trimmed);
            pmpCache.set(CACHE_KEY, updatedUser);

            showToast('Profile updated successfully!', 'success');
        } catch (error: any) {
            showToast(error.message || 'Failed to update profile.', 'error');
        } finally {
            setIsSavingUser(false);
        }
    };

    const handleUpdatePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (password.length < 6) return showToast('Password must be at least 6 characters', 'error');

        setIsSavingPass(true);
        try {
            const { error } = await supabase.auth.updateUser({ password });
            if (error) throw error;

            showToast('Password updated successfully!', 'success');
            setPassword('');
        } catch (error: any) {
            showToast(error.message || 'Failed to update password.', 'error');
        } finally {
            setIsSavingPass(false);
        }
    };

    const isProfileDirty = username.trim() !== '' && username.trim() !== initialUsername;

    return {
        user,
        isLoading,
        username,
        setUsername,
        password,
        setPassword,
        isSavingUser,
        isSavingPass,
        isProfileDirty,
        toast,
        handleUpdateProfile,
        handleUpdatePassword,
    };
}