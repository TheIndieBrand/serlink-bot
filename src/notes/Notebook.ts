import { SerlinkError } from '../serlink/SerlinkError.ts';
import type { SerlinkSession } from '../serlink/SerlinkSession.ts';
import type { Calendar } from './Calendar.ts';
import type { NoteDraft, NoteImprovement } from './NoteDraft.ts';

export type ImprovementResult = 'applied' | 'moved' | 'copied' | 'changed';

export class Notebook {
    static readonly folder = 'Discord';
    private static readonly attempts = 3;

    constructor(private readonly calendar: Calendar) {}

    async addToInbox(session: SerlinkSession, content: string, date: Date = new Date()): Promise<string> {
        const path = `${Notebook.folder}/${this.calendar.month(date)}.md`;
        await this.ensureInbox(session, path, date);
        await session.append(path, content);
        return path;
    }

    async addToDaily(session: SerlinkSession, text: string, date: Date = new Date()): Promise<string> {
        const path = await session.daily(this.calendar.day(date));
        await session.append(path, `- ${this.calendar.time(date)} · ${text.replace(/\s*\n\s*/g, ' ')}`);
        return path;
    }

    async improve(
        session: SerlinkSession,
        path: string,
        draft: NoteDraft,
        improvement: NoteImprovement
    ): Promise<ImprovementResult> {
        const current = await session.note(path);
        if (!current.content.includes(draft.plain())) return 'changed';
        if (!improvement.destination) {
            return await this.replace(session, path, draft.plain(), draft.improved(improvement)) ? 'applied' : 'changed';
        }
        await session.append(improvement.destination, draft.improved(improvement));
        return await this.replace(session, path, draft.plain(), '') ? 'moved' : 'copied';
    }

    private async ensureInbox(session: SerlinkSession, path: string, date: Date): Promise<void> {
        try {
            await session.create(path, `# Discord, ${this.calendar.monthName(date)}\n`);
        } catch (error) {
            if (!(error instanceof SerlinkError) || error.status !== 409) throw error;
        }
    }

    private async replace(session: SerlinkSession, path: string, before: string, after: string): Promise<boolean> {
        for (let attempt = 0; attempt < Notebook.attempts; attempt += 1) {
            const note = await session.note(path);
            const start = note.content.lastIndexOf(before);
            if (start < 0) return false;
            const content = note.content.slice(0, start) + after + note.content.slice(start + before.length);
            try {
                await session.write(path, content, note.hash);
                return true;
            } catch (error) {
                if (!(error instanceof SerlinkError) || error.status !== 409) throw error;
            }
        }
        return false;
    }
}
