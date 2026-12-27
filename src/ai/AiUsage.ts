import type { Database } from 'bun:sqlite';
import type { Calendar } from '../notes/Calendar.ts';

export class AiUsage {
    private static readonly everyone = '*';

    constructor(
        private readonly database: Database,
        private readonly calendar: Calendar,
        private readonly globalLimit: number
    ) {
        this.database.run(`CREATE TABLE IF NOT EXISTS ai_usage (
            day TEXT NOT NULL,
            user_id TEXT NOT NULL,
            uses INTEGER NOT NULL,
            PRIMARY KEY (day, user_id)
        )`);
    }

    reserve(userId: string, limit: number): boolean {
        const day = this.calendar.day(new Date());
        return this.database.transaction(() => {
            this.database.query<never, [string]>('DELETE FROM ai_usage WHERE day < ?').run(day);
            if (this.uses(day, userId) >= limit || this.uses(day, AiUsage.everyone) >= this.globalLimit) return false;
            this.add(day, userId);
            this.add(day, AiUsage.everyone);
            return true;
        }).immediate();
    }

    private uses(day: string, userId: string): number {
        return this.database
            .query<{ readonly uses: number }, [string, string]>('SELECT uses FROM ai_usage WHERE day = ? AND user_id = ?')
            .get(day, userId)?.uses ?? 0;
    }

    private add(day: string, userId: string): void {
        this.database
            .query<never, [string, string]>(`INSERT INTO ai_usage (day, user_id, uses) VALUES (?, ?, 1)
                ON CONFLICT(day, user_id) DO UPDATE SET uses = uses + 1`)
            .run(day, userId);
    }
}
