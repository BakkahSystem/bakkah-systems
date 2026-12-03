'use client';

import React, { useEffect, useRef } from 'react';
import { Search, Loader2, Trash2, FolderKanban, CheckSquare, X, Command } from 'lucide-react';
import { usePmpLayout } from '@/hooks/pmp/usePmpLayout';
import CreateSpaceModal from '@/components/pmp/sidebar/CreateSpaceModal';
import CreateProjectModal from '@/components/pmp/sidebar/CreateProjectModal';
import CreateFolderModal from '@/components/pmp/sidebar/CreateFolderModal';
import SpaceSettingsModal from '@/components/pmp/SpaceSettings/SpaceSettingsModal';
import PrimarySidebar from '@/components/pmp/sidebar/PrimarySidebar';
import WorkspaceSidebar from '@/components/pmp/sidebar/WorkspaceSidebar';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { pmpCache } from '@/lib/pmpCache';

export default function PmpLayout({ children }: { children: React.ReactNode }) {
    const pmp = usePmpLayout();
    const searchInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                pmp.setIsSearchOpen(true);
                searchInputRef.current?.focus();
            }
            if (e.key === 'Escape') {
                pmp.setIsSearchOpen(false);
                searchInputRef.current?.blur();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    if (pmp.isAuthLoading) {
        return (
            <div className="pmp-dark flex h-screen w-full items-center justify-center bg-[#0B0F1A]">
                <Loader2 className="w-9 h-9 text-[#38BDF8] animate-spin" strokeWidth={1.75} />
            </div>
        );
    }

    const deleteModals = [
        {
            key: 'project',
            item: pmp.projectToDelete,
            close: () => pmp.setProjectToDelete(null),
            confirm: pmp.handleDeleteProject,
            title: 'Delete Project?',
            desc: 'All tasks inside it will be permanently lost.',
        },
        {
            key: 'space',
            item: pmp.spaceToDelete,
            close: () => pmp.setSpaceToDelete(null),
            confirm: pmp.handleDeleteSpace,
            title: 'Delete Workspace?',
            desc: 'All folders, projects, and tasks inside it will be permanently lost.',
        },
        {
            key: 'folder',
            item: pmp.folderToDelete,
            close: () => pmp.setFolderToDelete(null),
            confirm: pmp.handleDeleteFolder,
            title: 'Delete Folder?',
            desc: 'All projects inside it will be permanently lost.',
        },
    ];

    return (
        <div className="pmp-dark flex h-screen bg-[#0B0F1A] overflow-hidden font-sans text-slate-200 selection:bg-[#1E5A7A] selection:text-white">
            <PrimarySidebar
                isSidebarOpen={pmp.isSidebarOpen}
                setIsSidebarOpen={pmp.setIsSidebarOpen}
                pathname={pmp.pathname}
                onInvitationResponded={() => {
                    pmpCache.clear();
                    pmp.fetchData();
                }}
            />

            <WorkspaceSidebar
                isSidebarOpen={pmp.isSidebarOpen}
                spaces={pmp.spaces}
                projects={pmp.projects}
                folders={pmp.folders}
                isLoadingData={pmp.isLoadingData}
                expandedSpaces={pmp.expandedSpaces}
                expandedFolders={pmp.expandedFolders}
                toggleSpace={pmp.toggleSpace}
                toggleFolder={pmp.toggleFolder}
                pathname={pmp.pathname}
                setIsCreateSpaceModalOpen={pmp.setIsCreateSpaceModalOpen}
                setSpaceForSettings={pmp.setSpaceForSettings}
                setSpaceIdForNewFolder={pmp.setSpaceIdForNewFolder}
                setSpaceIdForNewProject={pmp.setSpaceIdForNewProject}
                setFolderIdForNewProject={pmp.setFolderIdForNewProject}
                setSpaceToDelete={pmp.setSpaceToDelete}
                setFolderToDelete={pmp.setFolderToDelete}
                setProjectToDelete={pmp.setProjectToDelete}
                refreshData={() => pmp.fetchData()}
            />

            <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative bg-[#0B0F1A]">
                <div className="pointer-events-none absolute -top-24 left-1/3 w-[520px] h-[240px] bg-[#1E5A7A]/15 blur-[130px] rounded-full" />

                <header className="h-16 bg-[#0B0F1A]/80 backdrop-blur-xl border-b border-white/[0.07] flex items-center justify-between px-6 md:px-8 shrink-0 sticky top-0 z-20">
                    <div className="flex items-center gap-3 min-w-0">
                        <h1 className="text-base md:text-lg font-bold text-slate-100 tracking-tight truncate">
                            {pmp.headerTitle}
                        </h1>
                        <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest rounded-md bg-[#1E5A7A]/25 text-[#38BDF8] border border-[#38BDF8]/20">
                            PRO
                        </span>
                    </div>

                    <div className="flex items-center gap-4 relative">
                        <div className="relative group" ref={pmp.searchRef}>
                            <Search
                                className={`absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${pmp.isSearchOpen ? 'text-[#38BDF8]' : 'text-slate-500 group-focus-within:text-[#38BDF8]'
                                    }`}
                                size={15}
                                strokeWidth={2}
                            />

                            <input
                                ref={searchInputRef}
                                type="text"
                                placeholder="Search projects, tasks..."
                                value={pmp.searchQuery}
                                onChange={(e) => {
                                    pmp.setSearchQuery(e.target.value);
                                    pmp.setIsSearchOpen(true);
                                }}
                                onFocus={() => pmp.setIsSearchOpen(true)}
                                className={`bg-[#111827] border text-xs md:text-sm text-slate-100 placeholder-slate-500 rounded-xl pl-10 pr-16 py-2 focus:outline-none transition-all duration-200 ${pmp.isSearchOpen
                                        ? 'border-[#38BDF8]/50 ring-4 ring-[#38BDF8]/10 w-72 md:w-80'
                                        : 'border-white/[0.08] hover:border-white/[0.15] w-56 md:w-64'
                                    }`}
                            />

                            {pmp.searchQuery ? (
                                <button
                                    type="button"
                                    onClick={() => { pmp.setSearchQuery(''); pmp.setIsSearchOpen(false); }}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#F43F5E] transition-colors cursor-pointer"
                                >
                                    <X size={15} />
                                </button>
                            ) : (
                                <kbd className="pointer-events-none hidden sm:inline-flex items-center gap-0.5 absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-bold text-slate-400 bg-white/[0.05] border border-white/[0.08] rounded-md">
                                    <Command size={10} />K
                                </kbd>
                            )}

                            {pmp.isSearchOpen && pmp.searchQuery.length > 0 && (
                                <div className="absolute top-full right-0 mt-2 w-80 bg-[#131C2E] border border-white/[0.1] rounded-2xl shadow-2xl shadow-black/70 overflow-hidden z-50 max-h-[400px] overflow-y-auto animate-fade-in-up">
                                    {pmp.filteredProjects.length === 0 && pmp.filteredTasks.length === 0 ? (
                                        <div className="p-6 text-center text-xs text-slate-400 font-medium">
                                            No results found for &quot;{pmp.searchQuery}&quot;
                                        </div>
                                    ) : (
                                        <div className="py-2">
                                            {pmp.filteredProjects.length > 0 && (
                                                <div className="mb-2">
                                                    <div className="px-4 py-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-widest bg-white/[0.02]">
                                                        Projects
                                                    </div>
                                                    {pmp.filteredProjects.map(p => (
                                                        <button
                                                            key={p.id}
                                                            type="button"
                                                            onClick={() => { pmp.router.push(`/pmp/projects/${p.id}`); pmp.setIsSearchOpen(false); pmp.setSearchQuery(''); }}
                                                            className="w-full text-left px-4 py-2.5 hover:bg-white/[0.05] flex items-center gap-3 transition-colors group cursor-pointer"
                                                        >
                                                            <div className="w-7 h-7 rounded-lg bg-[#1E5A7A]/25 flex items-center justify-center text-[#38BDF8] group-hover:bg-[#1E5A7A] group-hover:text-white transition-colors">
                                                                <FolderKanban size={14} strokeWidth={1.75} />
                                                            </div>
                                                            <span className="text-sm font-semibold text-slate-200 truncate">{p.name}</span>
                                                        </button>
                                                    ))}
                                                </div>
                                            )}

                                            {pmp.filteredTasks.length > 0 && (
                                                <div>
                                                    <div className="px-4 py-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-widest bg-white/[0.02]">
                                                        Tasks
                                                    </div>
                                                    {pmp.filteredTasks.map(t => {
                                                        const parentProject = pmp.projects.find(p => p.id === t.project_id);
                                                        return (
                                                            <button
                                                                key={t.id}
                                                                type="button"
                                                                onClick={() => { if (t.project_id) pmp.router.push(`/pmp/projects/${t.project_id}`); pmp.setIsSearchOpen(false); pmp.setSearchQuery(''); }}
                                                                className="w-full text-left px-4 py-2.5 hover:bg-white/[0.05] flex items-start gap-3 transition-colors group cursor-pointer"
                                                            >
                                                                <div className="w-7 h-7 rounded-lg bg-white/[0.05] flex items-center justify-center text-slate-400 mt-0.5 group-hover:bg-[#1E5A7A]/30 group-hover:text-[#38BDF8] transition-colors shrink-0">
                                                                    <CheckSquare size={14} strokeWidth={1.75} />
                                                                </div>
                                                                <div className="overflow-hidden">
                                                                    <div className="text-sm font-semibold text-slate-200 truncate">{t.title}</div>
                                                                    {parentProject && <div className="text-[11px] text-slate-500 truncate mt-0.5">in {parentProject.name}</div>}
                                                                </div>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </header>

                <div className="flex-1 overflow-auto p-6 md:p-8 scroll-smooth relative z-10">
                    {children}
                </div>
            </main>

            <CreateSpaceModal
                isOpen={pmp.isCreateSpaceModalOpen}
                onClose={() => pmp.setIsCreateSpaceModalOpen(false)}
                onSpaceCreated={() => pmp.fetchData()}
            />

            <CreateFolderModal
                isOpen={!!pmp.spaceIdForNewFolder}
                onClose={() => pmp.setSpaceIdForNewFolder(null)}
                spaceId={pmp.spaceIdForNewFolder || ''}
                onFolderCreated={() => {
                    pmp.fetchData();
                    if (pmp.spaceIdForNewFolder) {
                        pmp.setExpandedSpaces(prev => ({ ...prev, [pmp.spaceIdForNewFolder!]: true }));
                    }
                }}
            />

            <CreateProjectModal
                isOpen={!!pmp.spaceIdForNewProject}
                onClose={() => { pmp.setSpaceIdForNewProject(null); pmp.setFolderIdForNewProject(null); }}
                spaceId={pmp.spaceIdForNewProject || ''}
                folderId={pmp.folderIdForNewProject}
                onProjectCreated={() => {
                    pmp.fetchData();
                    if (pmp.folderIdForNewProject) {
                        pmp.setExpandedFolders(prev => ({ ...prev, [pmp.folderIdForNewProject!]: true }));
                    }
                    if (pmp.spaceIdForNewProject) {
                        pmp.setExpandedSpaces(prev => ({ ...prev, [pmp.spaceIdForNewProject!]: true }));
                    }
                }}
            />

            <SpaceSettingsModal
                isOpen={!!pmp.spaceForSettings}
                onClose={() => pmp.setSpaceForSettings(null)}
                space={pmp.spaceForSettings}
            />

            {/* Unified Delete Confirmation Modals */}
            {deleteModals.map((modal) => (
                <ConfirmModal
                    key={modal.key}
                    isOpen={!!modal.item}
                    onClose={modal.close}
                    onConfirm={modal.confirm}
                    title={modal.title}
                    description={
                        <>
                            Are you sure you want to delete{' '}
                            <span className="font-bold text-slate-100">{modal.item?.name}</span>?
                            <br />
                            {modal.desc}
                        </>
                    }
                    confirmText="Yes, Delete"
                    variant="danger"
                    icon={<Trash2 size={24} strokeWidth={1.75} />}
                    isLoading={pmp.isDeleting}
                />
            ))}
        </div>
    );
}