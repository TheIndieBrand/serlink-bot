import type { Database } from 'bun:sqlite';
import type { SerlinkApi } from '../serlink/SerlinkApi.ts';
import { SerlinkSession } from '../serlink/SerlinkSession.ts';
import type { TokenCipher } from './TokenCipher.ts';

interface AccountRow {
    readonly token: Uint8Array;
    readonly brain: string;
    readonly brain_name: string;
}

export type AiChoice = 'unknown' | 'on' | 'off';

export class AccountStore {
    static readonly mainBrainName = 'Principal';

    constructor(
        private readonly database: Database,
        private readonly cipher: TokenCipher,
        private readonly api: SerlinkApi
    ) {
        this.database.run(`CREATE TABLE IF NOT EXISTS accounts (
            user_id TEXT PRIMARY KEY,
            token BLOB NOT NULL,
            brain TEXT NOT NULL,
            brain_name TEXT NOT NULL,
            ai TEXT NOT NULL DEFAULT 'unknown'
        )`);
    }

    session(userId: string): SerlinkSession | null {
        const row = this.database
            .query<AccountRow, [string]>('SELECT token, brain, brain_name FROM accounts WHERE user_id = ?')
            .get(userId);
        if (!row) return null;
        const token = this.open(row.token, userId);
        if (token === null) {
            this.remove(userId);
            return null;
        }
        return new SerlinkSession(this.api, token, userId, row.brain, row.brain_name);
    }

    save(userId: string, token: string): SerlinkSession {
        this.database
            .query<never, [string, Uint8Array, string, string]>(`INSERT INTO accounts (user_id, token, brain, brain_name) VALUES (?, ?, ?, ?)
                ON CONFLICT(user_id) DO UPDATE SET token = excluded.token`)
            .run(userId, this.cipher.encrypt(token, userId), SerlinkSession.mainBrain, AccountStore.mainBrainName);
        const session = this.session(userId);
        if (!session) throw new Error('La cuenta no se ha guardado');
        return session;
    }

    chooseBrain(userId: string, brain: string, name: string): void {
        this.database
            .query<never, [string, string, string]>('UPDATE accounts SET brain = ?, brain_name = ? WHERE user_id = ?')
            .run(brain, name, userId);
    }

    ai(userId: string): AiChoice {
        const row = this.database
            .query<{ readonly ai: AiChoice }, [string]>('SELECT ai FROM accounts WHERE user_id = ?')
            .get(userId);
        return row?.ai ?? 'unknown';
    }

    chooseAi(userId: string, choice: AiChoice): void {
        this.database.query<never, [string, string]>('UPDATE accounts SET ai = ? WHERE user_id = ?').run(choice, userId);
    }

    private open(token: Uint8Array, userId: string): string | null {
        try {
            return this.cipher.decrypt(token, userId);
        } catch {
            return null;
        }
    }

    remove(userId: string): void {
        this.database.query<never, [string]>('DELETE FROM accounts WHERE user_id = ?').run(userId);
    }
}
