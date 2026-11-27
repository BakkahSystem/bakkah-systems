'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { pmpCache } from '@/lib/pmpCache';
import { useToast } from '@/hooks/shared/useToast';
import Toast from '@/components/ui/Toast';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { Users, Loader2, Shield, ShieldOff, Trash2, Search } from 'lucide-react';

const CACHE_KEY = 'admin_users_list';

export default function UsersManagementPage() {
    const cached = pmpCache.get<any[]>(CACHE_KEY);

    const [users, setUsers] = useState<any[]>(cached || []);
    const [isLoading, setIsLoading] = useState(!cached);
    const { toast, showToast } = useToast(4000);

    const [userToDelete, setUserToDelete] = useState<any | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [updatingId, setUpdatingId] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [userToToggleRole, setUserToToggleRole] = useState<any | null>(null);

    const filteredUsers = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return users;
        return users.filter(user =>
            (user.full_name?.toLowerCase() || '').includes(q) ||
            (user.email?.toLowerCase() || '').includes(q) ||
            (user.role?.toLowerCase() || '').includes(q)
        );
    }, [users, searchQuery]);

    useEffect(() => {
        const fetchUsers = async () => {
            const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
            if (!error && data) {
                setUsers(data);
                pmpCache.set(CACHE_KEY, data);
            }
            setIsLoading(false);
        };
        fetchUsers();
    }, []);

    const confirmToggleRole = async () => {
        if (!userToToggleRole) return;
        const { id: userId, role: currentRole } = userToToggleRole;
        setUpdatingId(userId);
        const newRole = currentRole === 'admin' ? 'user' : 'admin';

        try {
            const { error } = await supabase.from('profiles').update({ role: newRole }).eq('id', userId);
            if (error) throw error;

            setUsers(prev => {
                const updated = prev.map(u => u.id === userId ? { ...u, role: newRole } : u);
                pmpCache.set(CACHE_KEY, updated);
                return updated;
            });
            showToast(`User role updated to ${newRole} successfully!`, 'success');
        } catch (error: any) {
            showToast(error.message || 'Failed to update role.', 'error');
        } finally {
            setUpdatingId(null);
            setUserToToggleRole(null);
        }
    };

    const confirmDelete = async () => {
        if (!userToDelete) return;
        setIsDeleting(true);
        try {
            const { error } = await supabase.from('profiles').delete().eq('id', userToDelete.id);
            if (error) throw error;

            setUsers(prev => {
                const updated = prev.filter(u => u.id !== userToDelete.id);
                pmpCache.set(CACHE_KEY, updated);
                return updated;
            });
            showToast('User deleted successfully!', 'success');
        } catch (error: any) {
            showToast(error.message || 'Failed to delete user.', 'error');
        } finally {
            setIsDeleting(false);
            setUserToDelete(null);
        }
    };

    if (isLoading) {
        return (
            <div className="flex justify-center p-20">
                <Loader2 className="animate-spin text-[#38BDF8] w-8 h-8" strokeWidth={1.75} />
            </div>
        );
    }

    return (
        <div className="p-8 max-w-6xl mx-auto animate-fade-in-up relative">
            <Toast toast={toast} />

            {/* Delete User Modal */}
            <ConfirmModal
                isOpen={!!userToDelete}
                onClose={() => setUserToDelete(null)}
                onConfirm={confirmDelete}
                title="Delete User?"
                description={
                    <>
                        Are you sure you want to delete{' '}
                        <span className="font-bold text-slate-100">{userToDelete?.full_name || userToDelete?.email}</span>?
                        This action will remove their profile permanently.
                    </>
                }
                confirmText="Yes, Delete"
                variant="danger"
                isLoading={isDeleting}
            />

            {/* Toggle Admin Role Modal */}
            <ConfirmModal
                isOpen={!!userToToggleRole}
                onClose={() => setUserToToggleRole(null)}
                onConfirm={confirmToggleRole}
                title={userToToggleRole?.role === 'admin' ? 'Remove Admin Access?' : 'Grant Admin Access?'}
                description={
                    <>
                        Are you sure you want to change{' '}
                        <span className="font-bold text-slate-100">{userToToggleRole?.full_name || userToToggleRole?.email}</span>{' '}
                        to <span className="font-bold uppercase text-amber-400">{userToToggleRole?.role === 'admin' ? 'User' : 'Admin'}</span>?
                    </>
                }
                confirmText="Yes, Update"
                variant="warning"
                isLoading={updatingId === userToToggleRole?.id}
            />

            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 border-b border-white/[0.07] pb-6 gap-4">
                <div>
                    <h2 className="text-2xl sm:text-3xl font-black text-slate-100 flex items-center gap-3 tracking-tight">
                        <Users className="text-[#38BDF8]" size={28} strokeWidth={1.75} />
                        Users Management
                    </h2>
                    <p className="text-slate-400 mt-1.5 text-sm font-medium">
                        View and manage all users, update their roles, or remove accounts.
                    </p>
                </div>

                <div className="relative w-full md:w-72">
                    <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                        type="text"
                        placeholder="Search users..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-[#111827] border border-white/[0.08] rounded-xl outline-none focus:border-[#38BDF8]/50 focus:ring-2 focus:ring-[#38BDF8]/15 transition-all text-sm text-slate-100 placeholder-slate-500"
                    />
                </div>
            </div>

            {/* Table */}
            <div className="bg-[#111827] border border-white/[0.07] rounded-3xl shadow-xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-[#131C2E] border-b border-white/[0.07]">
                            <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest">User</th>
                            <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest">Email</th>
                            <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest">Role</th>
                            <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest text-center">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                        {filteredUsers.map((user) => (
                            <tr key={user.id} className="hover:bg-white/[0.03] transition-colors group">
                                <td className="px-6 py-4">
                                    <div className="font-bold text-sm text-slate-100">{user.full_name || 'N/A'}</div>
                                    <div className="text-[11px] text-slate-500 mt-0.5">Joined: {new Date(user.created_at).toLocaleDateString()}</div>
                                </td>
                                <td className="px-6 py-4 text-sm font-medium text-slate-300">{user.email}</td>
                                <td className="px-6 py-4">
                                    <span className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 border ${
                                        user.role === 'admin'
                                            ? 'bg-[#B03052]/15 text-[#F43F5E] border-[#B03052]/30'
                                            : 'bg-[#1E5A7A]/25 text-[#38BDF8] border-[#38BDF8]/25'
                                    }`}>
                                        {user.role === 'admin' ? <Shield size={12} /> : <Users size={12} />}
                                        {user.role}
                                    </span>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex justify-center items-center gap-2">
                                        <button
                                            onClick={() => setUserToToggleRole(user)}
                                            disabled={updatingId === user.id}
                                            title={user.role === 'admin' ? 'Remove Admin' : 'Make Admin'}
                                            className={`p-2 rounded-xl transition-all cursor-pointer ${
                                                user.role === 'admin'
                                                    ? 'text-amber-400 hover:bg-amber-500/15'
                                                    : 'text-emerald-400 hover:bg-emerald-500/15'
                                            }`}
                                        >
                                            {updatingId === user.id ? <Loader2 size={17} className="animate-spin" /> : (user.role === 'admin' ? <ShieldOff size={17} /> : <Shield size={17} />)}
                                        </button>

                                        <button
                                            onClick={() => setUserToDelete(user)}
                                            title="Delete User"
                                            className="p-2 text-slate-500 hover:text-[#F43F5E] hover:bg-[#B03052]/15 rounded-xl transition-all cursor-pointer"
                                        >
                                            <Trash2 size={17} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {filteredUsers.length === 0 && (
                            <tr>
                                <td colSpan={4} className="px-6 py-12 text-center text-sm text-slate-500 font-medium">No users found.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}