'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { pmpCache } from '@/lib/pmpCache';
import { FurnitureService, FurnitureItem } from '@/services/furniture.service';
import { useToast } from '@/hooks/shared/useToast';
import Toast from '@/components/ui/Toast';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { Loader2, Plus, Trash2, Upload, XCircle, Pencil, Edit2, Search, Image as ImageIcon } from 'lucide-react';

const CACHE_KEY = 'admin_furniture_items';

export default function AdminFurniturePage() {
    const cached = pmpCache.get<FurnitureItem[]>(CACHE_KEY);

    const [items, setItems] = useState<FurnitureItem[]>(cached || []);
    const [isLoading, setIsLoading] = useState(!cached);
    const [isSaving, setIsSaving] = useState(false);

    const [formData, setFormData] = useState({ title: '', description: '' });
    const [imageFile, setImageFile] = useState<File | null>(null);

    const [itemToEdit, setItemToEdit] = useState<FurnitureItem | null>(null);
    const [editImageFile, setEditImageFile] = useState<File | null>(null);
    const [isEditing, setIsEditing] = useState(false);

    const { toast, showToast } = useToast(4000);
    const [itemToDelete, setItemToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    const filteredItems = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return items;
        return items.filter(item =>
            item.title.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q)
        );
    }, [items, searchQuery]);

    useEffect(() => {
        const loadData = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.access_token) {
                const data = await FurnitureService.getPublicItems();
                setItems(data);
                pmpCache.set(CACHE_KEY, data);
            }
            setIsLoading(false);
        };
        loadData();
    }, []);

    const uploadImage = async (file: File) => {
        const fileExt = file.name.split('.').pop();
        const fileName = `${Math.random()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from('portfolio-images').upload(fileName, file);
        if (uploadError) throw new Error(`Storage Error: ${uploadError.message}`);
        const { data } = supabase.storage.from('portfolio-images').getPublicUrl(fileName);
        return data.publicUrl;
    };

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        const { data: { session } } = await supabase.auth.getSession();
        const currentToken = session?.access_token;
        if (!currentToken) return showToast('Session expired. Refresh page.', 'error');

        if (!formData.title.trim()) return showToast('Please enter an item title.', 'error');
        if (!imageFile) return showToast('Please select an image to upload.', 'error');
        if (!formData.description.trim()) return showToast('Please enter a description.', 'error');

        setIsSaving(true);
        try {
            const imageUrl = await uploadImage(imageFile);
            const newItem = await FurnitureService.addItem(currentToken, { ...formData, image_url: imageUrl });

            setItems(prev => {
                const updated = [newItem, ...prev];
                pmpCache.set(CACHE_KEY, updated);
                return updated;
            });
            setFormData({ title: '', description: '' });
            setImageFile(null);

            const fileInput = document.getElementById('image-upload') as HTMLInputElement;
            if (fileInput) fileInput.value = '';

            showToast('Furniture item added successfully!', 'success');
        } catch (error: any) {
            showToast(error.message || 'Failed to add item.', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleEditSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!itemToEdit) return;

        const { data: { session } } = await supabase.auth.getSession();
        const currentToken = session?.access_token;
        if (!currentToken) return showToast('Session expired. Refresh page.', 'error');

        if (!itemToEdit.title.trim() || !itemToEdit.description.trim()) {
            return showToast('Title and description are required.', 'error');
        }

        setIsEditing(true);
        try {
            let imageUrl = itemToEdit.image_url;
            if (editImageFile) imageUrl = await uploadImage(editImageFile);

            const updatedItem = await FurnitureService.updateItem(currentToken, itemToEdit.id!, {
                title: itemToEdit.title,
                description: itemToEdit.description,
                image_url: imageUrl,
            });

            setItems(prev => {
                const updated = prev.map(item => item.id === updatedItem.id ? updatedItem : item);
                pmpCache.set(CACHE_KEY, updated);
                return updated;
            });

            setItemToEdit(null);
            setEditImageFile(null);
            showToast('Item updated successfully!', 'success');
        } catch (error: any) {
            showToast(error.message || 'Failed to update item.', 'error');
        } finally {
            setIsEditing(false);
        }
    };

    const confirmDelete = async () => {
        if (!itemToDelete) return;
        const { data: { session } } = await supabase.auth.getSession();
        const currentToken = session?.access_token;
        if (!currentToken) return showToast('Session expired. Refresh page.', 'error');

        setIsDeleting(true);
        try {
            await FurnitureService.deleteItem(currentToken, itemToDelete);
            setItems(prev => {
                const updated = prev.filter(item => item.id !== itemToDelete);
                pmpCache.set(CACHE_KEY, updated);
                return updated;
            });
            showToast('Item deleted successfully!', 'success');
        } catch {
            showToast('Failed to delete item.', 'error');
        } finally {
            setIsDeleting(false);
            setItemToDelete(null);
        }
    };

    const openEditModal = (item: FurnitureItem) => {
        setItemToEdit({ ...item });
        setEditImageFile(null);
    };

    if (isLoading) {
        return (
            <div className="flex justify-center p-20">
                <Loader2 className="animate-spin text-[#38BDF8] w-8 h-8" strokeWidth={1.75} />
            </div>
        );
    }

    return (
        <div className="p-8 max-w-5xl mx-auto animate-fade-in-up relative">
            <Toast toast={toast} />

            {/* Edit Modal */}
            {itemToEdit && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
                    <form onSubmit={handleEditSubmit} className="bg-[#131C2E] rounded-3xl p-8 w-full max-w-lg shadow-2xl animate-fade-in-up border border-white/[0.1]">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xl font-black text-slate-100 flex items-center gap-2.5">
                                <Edit2 size={20} className="text-[#38BDF8]" /> Edit Item
                            </h3>
                            <button type="button" onClick={() => setItemToEdit(null)} className="text-slate-400 hover:text-[#F43F5E] transition-colors">
                                <XCircle size={22} />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <input
                                required
                                type="text"
                                placeholder="Item Title"
                                value={itemToEdit.title}
                                onChange={e => setItemToEdit({ ...itemToEdit, title: e.target.value })}
                                className="w-full p-3.5 bg-[#0B0F1A] border border-white/[0.1] rounded-xl outline-none focus:border-[#38BDF8] text-sm font-bold text-slate-100"
                            />

                            <div className="flex flex-col gap-2.5 p-3.5 bg-[#0B0F1A] border border-white/[0.1] rounded-xl">
                                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Update Image (Optional)</span>
                                <div className="flex items-center gap-3.5">
                                    <img src={itemToEdit.image_url} alt="Current" className="w-12 h-12 rounded-xl object-cover border border-white/[0.1]" />
                                    <label className="flex items-center gap-2 cursor-pointer text-[#38BDF8] font-bold text-xs bg-[#1E5A7A]/25 border border-[#38BDF8]/30 px-3.5 py-2 rounded-xl hover:bg-[#1E5A7A]/40 transition-colors">
                                        <Upload size={14} /> Choose New
                                        <input type="file" accept="image/*" onChange={e => setEditImageFile(e.target.files ? e.target.files[0] : null)} className="hidden" />
                                    </label>
                                    <span className="text-xs font-medium text-slate-500 truncate flex-1">{editImageFile ? editImageFile.name : 'Keep current image'}</span>
                                </div>
                            </div>

                            <textarea
                                required
                                placeholder="Description"
                                value={itemToEdit.description}
                                onChange={e => setItemToEdit({ ...itemToEdit, description: e.target.value })}
                                className="w-full p-3.5 bg-[#0B0F1A] border border-white/[0.1] rounded-xl outline-none focus:border-[#38BDF8] text-sm font-medium text-slate-200 h-28 resize-none"
                            />
                        </div>

                        <div className="flex justify-end gap-3 mt-7">
                            <button type="button" onClick={() => setItemToEdit(null)} disabled={isEditing} className="px-5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.08] text-slate-300 font-bold hover:bg-white/[0.1] transition-colors">
                                Cancel
                            </button>
                            <button type="submit" disabled={isEditing} className="px-6 py-2.5 bg-gradient-to-r from-[#1E5A7A] to-[#2B7A9F] hover:brightness-110 text-white font-bold rounded-xl flex items-center gap-2 shadow-lg transition-all disabled:opacity-60">
                                {isEditing ? <Loader2 size={16} className="animate-spin" /> : 'Save Changes'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Delete Confirm Modal */}
            <ConfirmModal
                isOpen={!!itemToDelete}
                onClose={() => setItemToDelete(null)}
                onConfirm={confirmDelete}
                title="Delete Furniture Item?"
                description="Are you sure you want to delete this portfolio item? This action cannot be undone."
                confirmText="Yes, Delete"
                variant="danger"
                isLoading={isDeleting}
            />

            <div className="mb-8 border-b border-white/[0.07] pb-6">
                <h2 className="text-2xl sm:text-3xl font-black text-slate-100 flex items-center gap-3 tracking-tight">
                    <ImageIcon className="text-[#38BDF8]" size={28} strokeWidth={1.75} />
                    Manage Furniture Portfolio
                </h2>
            </div>

            {/* Add Form */}
            <form onSubmit={handleAdd} noValidate className="bg-[#111827] p-6 sm:p-7 rounded-3xl shadow-xl border border-white/[0.08] mb-10 space-y-4 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-1.5 h-full bg-gradient-to-b from-[#38BDF8] to-[#1E5A7A]" />
                <h3 className="font-extrabold text-[#38BDF8] text-sm uppercase tracking-wider mb-2 flex items-center gap-2">
                    <Plus size={18} /> Add New Item
                </h3>

                <input
                    required
                    type="text"
                    placeholder="Item Title"
                    value={formData.title}
                    onChange={e => setFormData({ ...formData, title: e.target.value })}
                    className="w-full p-3.5 bg-[#0B0F1A] border border-white/[0.1] rounded-xl outline-none focus:border-[#38BDF8] text-sm font-bold text-slate-100 placeholder-slate-500"
                />

                <div className="flex items-center gap-4 w-full p-3 bg-[#0B0F1A] border border-white/[0.1] rounded-xl focus-within:border-[#38BDF8] transition-all">
                    <label htmlFor="image-upload" className="flex items-center gap-2 cursor-pointer text-[#38BDF8] font-bold text-xs bg-[#1E5A7A]/25 border border-[#38BDF8]/30 px-4 py-2 rounded-xl hover:bg-[#1E5A7A]/40 transition-colors shrink-0">
                        <Upload size={15} /> Choose Image
                    </label>
                    <input id="image-upload" required type="file" accept="image/*" onChange={e => setImageFile(e.target.files ? e.target.files[0] : null)} className="hidden" />
                    <span className="text-xs font-medium text-slate-400 truncate">{imageFile ? imageFile.name : 'No file chosen'}</span>
                </div>

                <textarea
                    required
                    placeholder="Description"
                    value={formData.description}
                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                    className="w-full p-3.5 bg-[#0B0F1A] border border-white/[0.1] rounded-xl outline-none focus:border-[#38BDF8] text-sm font-medium text-slate-200 placeholder-slate-500 h-24 resize-none"
                />

                <button disabled={isSaving} type="submit" className="px-6 py-3 bg-gradient-to-r from-[#1E5A7A] to-[#2B7A9F] hover:brightness-110 text-white text-sm font-bold rounded-xl flex items-center gap-2 shadow-lg transition-all disabled:opacity-60">
                    {isSaving ? <Loader2 size={17} className="animate-spin" /> : <Plus size={17} />} Add Item
                </button>
            </form>

            {/* Portfolio List Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                <h3 className="text-xl font-black text-slate-100">Portfolio Items ({filteredItems.length})</h3>
                <div className="relative w-full sm:w-72">
                    <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                        type="text"
                        placeholder="Search furniture..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-[#111827] border border-white/[0.08] rounded-xl outline-none focus:border-[#38BDF8]/50 text-sm text-slate-100 placeholder-slate-500"
                    />
                </div>
            </div>

            {/* Portfolio Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {filteredItems.map(item => (
                    <div key={item.id} className="bg-[#111827] rounded-2xl border border-white/[0.07] hover:border-[#38BDF8]/30 p-4 flex gap-4 items-center shadow-lg transition-all group">
                        <img
                            src={item.image_url}
                            alt={item.title}
                            loading="lazy"
                            decoding="async"
                            className="w-24 h-24 object-cover rounded-xl bg-[#0E1422] border border-white/[0.08] shrink-0"
                        />
                        <div className="flex-1 overflow-hidden">
                            <h4 className="font-bold text-slate-100 truncate">{item.title}</h4>
                            <p className="text-xs text-slate-400 line-clamp-2 mt-1 leading-relaxed">{item.description}</p>
                        </div>
                        <div className="flex flex-col gap-1.5 shrink-0">
                            <button onClick={() => openEditModal(item)} className="p-2 text-slate-400 hover:text-[#38BDF8] hover:bg-[#1E5A7A]/25 rounded-xl transition-all cursor-pointer">
                                <Pencil size={16} />
                            </button>
                            <button onClick={() => setItemToDelete(item.id!)} className="p-2 text-slate-400 hover:text-[#F43F5E] hover:bg-[#B03052]/15 rounded-xl transition-all cursor-pointer">
                                <Trash2 size={16} />
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}