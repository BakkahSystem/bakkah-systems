'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
    ChevronRight, ChevronDown, Plus, Folder as FolderIcon, FolderOpen,
    MoreHorizontal, Edit2, Trash2, Settings, Layers, Sparkles
} from 'lucide-react';
import { Space, Project, Folder } from '@/types/pmp.types';
import { PmpService } from '@/services/pmp.service';

interface Props {
    isSidebarOpen: boolean;
    spaces: Space[];
    projects: Project[];
    folders: Folder[];
    isLoadingData: boolean;
    expandedSpaces: Record<string, boolean>;
    expandedFolders: Record<string, boolean>;
    toggleSpace: (id: string, e: React.MouseEvent) => void;
    toggleFolder: (id: string, e: React.MouseEvent) => void;
    pathname: string;
    setIsCreateSpaceModalOpen: (val: boolean) => void;
    setSpaceForSettings: (space: Space | null) => void;
    setSpaceIdForNewFolder: (id: string | null) => void;
    setSpaceIdForNewProject: (id: string | null) => void;
    setFolderIdForNewProject: (id: string | null) => void;
    setSpaceToDelete: (space: Space | null) => void;
    setFolderToDelete: (folder: Folder | null) => void;
    setProjectToDelete: (project: Project | null) => void;
    refreshData?: () => void;
}

export default function WorkspaceSidebar(props: Props) {
    const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
    const [itemToRename, setItemToRename] = useState<{ id: string; type: 'space' | 'folder' | 'project'; name: string } | null>(null);
    const [newName, setNewName] = useState('');
    const [isRenaming, setIsRenaming] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setActiveMenuId(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleMenuClick = (id: string, e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setActiveMenuId(activeMenuId === id ? null : id);
    };

    const handleRenameSubmit = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!itemToRename || !newName.trim() || isRenaming) return;
        setIsRenaming(true);
        try {
            if (itemToRename.type === 'space') {
                await PmpService.updateSpace(itemToRename.id, { name: newName.trim() });
            } else if (itemToRename.type === 'folder') {
                await PmpService.updateFolder(itemToRename.id, { name: newName.trim() });
            } else if (itemToRename.type === 'project') {
                await PmpService.updateProject(itemToRename.id, { name: newName.trim() });
            }
            if (props.refreshData) props.refreshData();
            setItemToRename(null);
        } catch (error) {
            console.error("Error renaming:", error);
        } finally {
            setIsRenaming(false);
        }
    };

    if (!props.isSidebarOpen) return null;

    return (
        <aside className="w-[272px] bg-gradient-to-b from-[#0E1525] via-[#0C1220] to-[#0A0F1A] border-r border-white/[0.07] flex flex-col shrink-0 transition-all duration-300 relative z-20">
            {/* Header */}
            <div className="h-16 px-4 flex items-center justify-between border-b border-white/[0.07]">
                <div className="flex items-center gap-2">
                    <span className="text-[11px] font-black text-slate-400 tracking-[0.14em] uppercase">Workspaces</span>
                    <span className="px-1.5 py-0.5 text-[10px] font-extrabold rounded-md bg-white/[0.06] text-slate-300">
                        {props.spaces.length}
                    </span>
                </div>
                <button
                    type="button"
                    onClick={() => props.setIsCreateSpaceModalOpen(true)}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1E5A7A]/25 text-[#38BDF8] border border-[#38BDF8]/25 hover:bg-[#1E5A7A] hover:text-white transition-all text-[11px] font-bold cursor-pointer"
                >
                    <Plus size={13} strokeWidth={2.5} /> New
                </button>
            </div>

            {/* Tree List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {props.isLoadingData ? (
                    <div className="p-4 text-center text-xs text-slate-500 font-bold">Loading workspaces...</div>
                ) : props.spaces.length === 0 ? (
                    <div className="p-6 text-center rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.01]">
                        <Layers size={22} className="mx-auto text-slate-600 mb-2" />
                        <p className="text-xs text-slate-400 font-bold">No workspaces yet</p>
                    </div>
                ) : (
                    props.spaces.map(space => {
                        const isSpaceActive = props.pathname === `/pmp/spaces/${space.id}`;
                        const isExpanded = !!props.expandedSpaces[space.id];

                        return (
                            <div key={space.id} className="rounded-2xl bg-white/[0.02] border border-white/[0.04] p-1.5">
                                {/* Space Row */}
                                <div className={`group flex items-center gap-1.5 px-2 py-2 rounded-xl transition-all ${isSpaceActive
                                        ? 'bg-gradient-to-r from-[#1E5A7A]/35 to-transparent border-l-2 border-[#38BDF8]'
                                        : 'hover:bg-white/[0.05]'
                                    }`}>
                                    <button
                                        type="button"
                                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); props.toggleSpace(space.id, e); }}
                                        className="p-1 text-slate-500 hover:text-[#38BDF8] transition-colors shrink-0 cursor-pointer"
                                    >
                                        {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                                    </button>

                                    <Link href={`/pmp/spaces/${space.id}`} className="flex items-center gap-2.5 flex-1 min-w-0">
                                        <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-[#1E5A7A] to-[#2B7A9F] text-white flex items-center justify-center text-[11px] font-black shadow-sm shrink-0">
                                            {space.name?.charAt(0).toUpperCase()}
                                        </div>
                                        <span className={`text-[13px] font-bold truncate transition-colors ${isSpaceActive ? 'text-[#38BDF8]' : 'text-slate-200 group-hover:text-white'}`}>
                                            {space.name}
                                        </span>
                                    </Link>

                                    <div className="relative shrink-0" ref={activeMenuId === space.id ? menuRef : null}>
                                        <button type="button" onClick={(e) => handleMenuClick(space.id, e)} className="p-1 text-slate-500 hover:text-slate-200 hover:bg-white/[0.08] rounded-lg opacity-0 group-hover:opacity-100 transition-all cursor-pointer">
                                            <MoreHorizontal size={14} />
                                        </button>

                                        {activeMenuId === space.id && (
                                            <div className="absolute right-0 top-full mt-1 w-48 bg-[#151F33] border border-white/[0.1] rounded-xl shadow-2xl shadow-black/70 py-1.5 z-50">
                                                <button type="button" onClick={(e) => { e.stopPropagation(); setItemToRename({ id: space.id, type: 'space', name: space.name }); setNewName(space.name); setActiveMenuId(null); }} className="w-full text-left px-4 py-2 text-xs font-bold text-slate-200 hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer">
                                                    <Edit2 size={13} /> Rename
                                                </button>
                                                <button type="button" onClick={(e) => { e.stopPropagation(); props.setSpaceIdForNewFolder(space.id); setActiveMenuId(null); }} className="w-full text-left px-4 py-2 text-xs font-bold text-slate-200 hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer">
                                                    <FolderIcon size={13} /> Add Folder
                                                </button>
                                                <button type="button" onClick={(e) => { e.stopPropagation(); props.setSpaceIdForNewProject(space.id); setActiveMenuId(null); }} className="w-full text-left px-4 py-2 text-xs font-bold text-slate-200 hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer">
                                                    <Plus size={13} /> Add Project
                                                </button>
                                                <button type="button" onClick={(e) => { e.stopPropagation(); props.setSpaceForSettings(space); setActiveMenuId(null); }} className="w-full text-left px-4 py-2 text-xs font-bold text-slate-200 hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer">
                                                    <Settings size={13} /> Settings
                                                </button>
                                                <div className="h-px bg-white/[0.08] my-1" />
                                                <button type="button" onClick={(e) => { e.stopPropagation(); props.setSpaceToDelete(space); setActiveMenuId(null); }} className="w-full text-left px-4 py-2 text-xs font-bold text-[#F43F5E] hover:bg-[#B03052]/15 flex items-center gap-2 cursor-pointer">
                                                    <Trash2 size={13} /> Delete
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Space Children */}
                                {isExpanded && (
                                    <div className="ml-4 pl-2.5 border-l border-white/[0.07] mt-1.5 space-y-1">
                                        {/* Folders */}
                                        {props.folders.filter(f => f.space_id === space.id).map(folder => {
                                            const isFolderActive = props.pathname === `/pmp/folders/${folder.id}`;
                                            const isFolderExpanded = !!props.expandedFolders[folder.id];

                                            return (
                                                <div key={folder.id}>
                                                    <div className={`group flex items-center gap-1.5 px-2 py-1.5 rounded-lg transition-all ${isFolderActive
                                                            ? 'bg-gradient-to-r from-[#1E5A7A]/30 to-transparent border-l-2 border-[#38BDF8]'
                                                            : 'hover:bg-white/[0.04]'
                                                        }`}>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); props.toggleFolder(folder.id, e); }}
                                                            className="p-0.5 text-slate-500 hover:text-[#38BDF8] shrink-0 cursor-pointer"
                                                        >
                                                            {isFolderExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                                                        </button>

                                                        <Link href={`/pmp/folders/${folder.id}`} className="flex items-center gap-2 flex-1 min-w-0">
                                                            {isFolderExpanded
                                                                ? <FolderOpen size={14} className="text-[#38BDF8] shrink-0" />
                                                                : <FolderIcon size={14} className="text-slate-400 group-hover:text-[#38BDF8] shrink-0" />
                                                            }
                                                            <span className={`text-xs font-bold truncate ${isFolderActive ? 'text-[#38BDF8]' : 'text-slate-300 group-hover:text-white'}`}>
                                                                {folder.name}
                                                            </span>
                                                        </Link>

                                                        <div className="relative shrink-0" ref={activeMenuId === folder.id ? menuRef : null}>
                                                            <button type="button" onClick={(e) => handleMenuClick(folder.id, e)} className="p-1 text-slate-500 hover:text-slate-200 hover:bg-white/[0.08] rounded-md opacity-0 group-hover:opacity-100 transition-all cursor-pointer">
                                                                <MoreHorizontal size={13} />
                                                            </button>
                                                            {activeMenuId === folder.id && (
                                                                <div className="absolute right-0 top-full mt-1 w-40 bg-[#151F33] border border-white/[0.1] rounded-xl shadow-2xl shadow-black/70 py-1.5 z-50">
                                                                    <button type="button" onClick={(e) => { e.stopPropagation(); setItemToRename({ id: folder.id, type: 'folder', name: folder.name }); setNewName(folder.name); setActiveMenuId(null); }} className="w-full text-left px-4 py-2 text-xs font-bold text-slate-200 hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer">
                                                                        <Edit2 size={13} /> Rename
                                                                    </button>
                                                                    <button type="button" onClick={(e) => { e.stopPropagation(); props.setSpaceIdForNewProject(space.id); props.setFolderIdForNewProject(folder.id); setActiveMenuId(null); }} className="w-full text-left px-4 py-2 text-xs font-bold text-slate-200 hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer">
                                                                        <Plus size={13} /> Add Project
                                                                    </button>
                                                                    <div className="h-px bg-white/[0.08] my-1" />
                                                                    <button type="button" onClick={(e) => { e.stopPropagation(); props.setFolderToDelete(folder); setActiveMenuId(null); }} className="w-full text-left px-4 py-2 text-xs font-bold text-[#F43F5E] hover:bg-[#B03052]/15 flex items-center gap-2 cursor-pointer">
                                                                        <Trash2 size={13} /> Delete
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {/* Projects inside Folder */}
                                                    {isFolderExpanded && (
                                                        <div className="ml-3.5 pl-2.5 border-l border-white/[0.06] mt-1 space-y-0.5">
                                                            {props.projects.filter(p => p.folder_id === folder.id).map(project => {
                                                                const isProjActive = props.pathname === `/pmp/projects/${project.id}`;
                                                                return (
                                                                    <div key={project.id} className={`group flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-all ${isProjActive
                                                                            ? 'bg-gradient-to-r from-[#1E5A7A]/35 to-transparent border-l-2 border-[#38BDF8]'
                                                                            : 'hover:bg-white/[0.04]'
                                                                        }`}>
                                                                        <Link href={`/pmp/projects/${project.id}`} className="flex items-center gap-2 flex-1 min-w-0">
                                                                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isProjActive ? 'bg-[#38BDF8] shadow-[0_0_8px_#38BDF8]' : 'bg-slate-600 group-hover:bg-slate-400'}`} />
                                                                            <span className={`text-xs font-semibold truncate ${isProjActive ? 'text-[#38BDF8] font-bold' : 'text-slate-400 group-hover:text-slate-100'}`}>
                                                                                {project.name}
                                                                            </span>
                                                                        </Link>
                                                                        <div className="relative shrink-0" ref={activeMenuId === project.id ? menuRef : null}>
                                                                            <button type="button" onClick={(e) => handleMenuClick(project.id, e)} className="p-1 text-slate-500 hover:text-slate-200 hover:bg-white/[0.08] rounded-md opacity-0 group-hover:opacity-100 transition-all cursor-pointer">
                                                                                <MoreHorizontal size={13} />
                                                                            </button>
                                                                            {activeMenuId === project.id && (
                                                                                <div className="absolute right-0 top-full mt-1 w-32 bg-[#151F33] border border-white/[0.1] rounded-xl shadow-2xl shadow-black/70 py-1.5 z-50">
                                                                                    <button type="button" onClick={(e) => { e.stopPropagation(); setItemToRename({ id: project.id, type: 'project', name: project.name }); setNewName(project.name); setActiveMenuId(null); }} className="w-full text-left px-4 py-2 text-xs font-bold text-slate-200 hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer">
                                                                                        <Edit2 size={13} /> Rename
                                                                                    </button>
                                                                                    <div className="h-px bg-white/[0.08] my-1" />
                                                                                    <button type="button" onClick={(e) => { e.stopPropagation(); props.setProjectToDelete(project); setActiveMenuId(null); }} className="w-full text-left px-4 py-2 text-xs font-bold text-[#F43F5E] hover:bg-[#B03052]/15 flex items-center gap-2 cursor-pointer">
                                                                                        <Trash2 size={13} /> Delete
                                                                                    </button>
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}

                                        {/* Projects directly in Space */}
                                        {props.projects.filter(p => p.space_id === space.id && !p.folder_id).map(project => {
                                            const isProjActive = props.pathname === `/pmp/projects/${project.id}`;
                                            return (
                                                <div key={project.id} className={`group flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-all ${isProjActive
                                                        ? 'bg-gradient-to-r from-[#1E5A7A]/35 to-transparent border-l-2 border-[#38BDF8]'
                                                        : 'hover:bg-white/[0.04]'
                                                    }`}>
                                                    <Link href={`/pmp/projects/${project.id}`} className="flex items-center gap-2 flex-1 min-w-0">
                                                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isProjActive ? 'bg-[#38BDF8] shadow-[0_0_8px_#38BDF8]' : 'bg-slate-600 group-hover:bg-slate-400'}`} />
                                                        <span className={`text-xs font-semibold truncate ${isProjActive ? 'text-[#38BDF8] font-bold' : 'text-slate-400 group-hover:text-slate-100'}`}>
                                                            {project.name}
                                                        </span>
                                                    </Link>
                                                    <div className="relative shrink-0" ref={activeMenuId === project.id ? menuRef : null}>
                                                        <button type="button" onClick={(e) => handleMenuClick(project.id, e)} className="p-1 text-slate-500 hover:text-slate-200 hover:bg-white/[0.08] rounded-md opacity-0 group-hover:opacity-100 transition-all cursor-pointer">
                                                            <MoreHorizontal size={13} />
                                                        </button>
                                                        {activeMenuId === project.id && (
                                                            <div className="absolute right-0 top-full mt-1 w-32 bg-[#151F33] border border-white/[0.1] rounded-xl shadow-2xl shadow-black/70 py-1.5 z-50">
                                                                <button type="button" onClick={(e) => { e.stopPropagation(); setItemToRename({ id: project.id, type: 'project', name: project.name }); setNewName(project.name); setActiveMenuId(null); }} className="w-full text-left px-4 py-2 text-xs font-bold text-slate-200 hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer">
                                                                    <Edit2 size={13} /> Rename
                                                                </button>
                                                                <div className="h-px bg-white/[0.08] my-1" />
                                                                <button type="button" onClick={(e) => { e.stopPropagation(); props.setProjectToDelete(project); setActiveMenuId(null); }} className="w-full text-left px-4 py-2 text-xs font-bold text-[#F43F5E] hover:bg-[#B03052]/15 flex items-center gap-2 cursor-pointer">
                                                                    <Trash2 size={13} /> Delete
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>

            {/* Bottom Summary Footer */}
            <div className="p-3 border-t border-white/[0.07]">
                <div className="p-3 rounded-2xl bg-gradient-to-br from-[#1E5A7A]/20 via-[#131C2E] to-[#B03052]/10 border border-white/[0.08] flex items-center justify-between">
                    <div>
                        <p className="text-[11px] font-black text-slate-200 flex items-center gap-1.5">
                            <Sparkles size={12} className="text-[#38BDF8]" /> Bakkah PMP
                        </p>
                        <p className="text-[10px] font-semibold text-slate-400 mt-0.5">
                            {props.spaces.length} Spaces • {props.projects.length} Projects
                        </p>
                    </div>
                    <span className="px-2 py-0.5 text-[9px] font-black uppercase tracking-widest rounded-md bg-[#1E5A7A]/30 text-[#38BDF8] border border-[#38BDF8]/25">
                        PRO
                    </span>
                </div>
            </div>

            {/* Rename Modal */}
            {itemToRename && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity" onClick={() => !isRenaming && setItemToRename(null)} />
                    <form
                        onSubmit={handleRenameSubmit}
                        className="relative bg-[#131C2E] border border-white/[0.1] rounded-3xl shadow-2xl w-full max-w-sm p-8 animate-fade-in-up z-10"
                    >
                        <h3 className="text-xl font-black text-slate-100 mb-4 capitalize">Rename {itemToRename.type}</h3>
                        <input
                            type="text"
                            value={newName}
                            onChange={(e) => setNewName(e.target.value)}
                            autoFocus
                            className="w-full px-4 py-3 bg-[#0B0F1A] border border-white/[0.1] rounded-xl text-sm font-bold text-slate-100 focus:outline-none focus:border-[#38BDF8] mb-6"
                        />
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setItemToRename(null)}
                                disabled={isRenaming}
                                className="flex-1 px-4 py-3 bg-white/[0.05] text-slate-300 font-bold rounded-xl hover:bg-white/[0.1] transition-colors disabled:opacity-50 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isRenaming || !newName.trim()}
                                className="flex-1 px-4 py-3 bg-[#1E5A7A] text-white font-bold rounded-xl hover:bg-[#2A6B8F] transition-colors shadow-lg disabled:opacity-50 cursor-pointer"
                            >
                                {isRenaming ? 'Saving...' : 'Save'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </aside>
    );
}