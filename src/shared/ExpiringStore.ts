import { randomBytes } from 'node:crypto';

interface Entry<Value> {
    readonly owner: string;
    readonly value: Value;
    readonly expires: number;
}

export class ExpiringStore<Value> {
    private readonly entries = new Map<string, Entry<Value>>();

    constructor(private readonly lifetime: number, private readonly capacity: number = 5000) {}

    add(owner: string, value: Value): string {
        this.clean();
        const id = randomBytes(9).toString('base64url');
        this.entries.set(id, { owner, value, expires: Date.now() + this.lifetime });
        return id;
    }

    get(id: string, owner: string): Value | null {
        const entry = this.entries.get(id);
        if (!entry || entry.owner !== owner || entry.expires <= Date.now()) return null;
        return entry.value;
    }

    take(id: string, owner: string): Value | null {
        const value = this.get(id, owner);
        if (value !== null) this.entries.delete(id);
        return value;
    }

    private clean(): void {
        const now = Date.now();
        for (const [id, entry] of this.entries) {
            if (entry.expires > now && this.entries.size < this.capacity) break;
            this.entries.delete(id);
        }
    }
}
