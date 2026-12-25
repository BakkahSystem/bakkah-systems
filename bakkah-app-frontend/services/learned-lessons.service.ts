import { PMP_API_URL } from '@/constants/site';
import { supabase } from '@/lib/supabase';

export type StickyNoteColor = 'amber' | 'sky' | 'emerald' | 'rose' | 'violet';

export interface LearnedLessonNote {
    id: string;
    project_id: string;
    user_id: string;
    content: string;
    color: StickyNoteColor;
    created_at: string;
    updated_at: string;
}

async function authHeaders(): Promise<Record<string, string>> {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    return {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
}

export const learnedLessonsService = {
    async list(projectId: string): Promise<LearnedLessonNote[]> {
        const res = await fetch(`${PMP_API_URL}/projects/${projectId}/learned-lessons`, {
            headers: await authHeaders(),
        });
        if (!res.ok) throw new Error('Failed to load learned lessons.');
        return res.json();
    },

    async create(
        projectId: string,
        content: string,
        color: StickyNoteColor = 'amber'
    ): Promise<LearnedLessonNote> {
        const res = await fetch(`${PMP_API_URL}/projects/${projectId}/learned-lessons`, {
            method: 'POST',
            headers: await authHeaders(),
            body: JSON.stringify({ content, color }),
        });
        if (!res.ok) throw new Error('Failed to save learned lesson.');
        return res.json();
    },

    async remove(projectId: string, noteId: string): Promise<void> {
        const res = await fetch(
            `${PMP_API_URL}/projects/${projectId}/learned-lessons/${noteId}`,
            {
                method: 'DELETE',
                headers: await authHeaders(),
            }
        );
        if (!res.ok) throw new Error('Failed to delete learned lesson.');
    },
};
