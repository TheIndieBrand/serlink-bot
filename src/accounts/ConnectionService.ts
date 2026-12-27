import type { SerlinkApi } from '../serlink/SerlinkApi.ts';
import type { SerlinkSession } from '../serlink/SerlinkSession.ts';
import type { AccountStore } from './AccountStore.ts';

export type ConnectionFailure = 'denied' | 'expired' | 'mismatch';

export interface ConnectionWaiter {
    connected(session: SerlinkSession): Promise<void>;
    failed(reason: ConnectionFailure): Promise<void>;
}

interface PendingConnection {
    readonly url: string;
    readonly waiters: ConnectionWaiter[];
}

export class ConnectionService {
    private readonly pending = new Map<string, Promise<PendingConnection>>();

    constructor(private readonly api: SerlinkApi, private readonly accounts: AccountStore) {}

    async request(userId: string, waiter: ConnectionWaiter): Promise<string> {
        let current = this.pending.get(userId);
        if (!current) {
            current = this.start(userId);
            this.pending.set(userId, current);
            current.catch(() => this.pending.delete(userId));
        }
        const connection = await current;
        connection.waiters.push(waiter);
        return connection.url;
    }

    private async start(userId: string): Promise<PendingConnection> {
        const request = await this.api.startConnect(userId);
        const connection: PendingConnection = { url: request.connect_url, waiters: [] };
        const deadline = Date.now() + request.expires_in * 1000;
        void this.poll(userId, request.device_code, request.interval * 1000, deadline, connection);
        return connection;
    }

    private async poll(
        userId: string,
        deviceCode: string,
        interval: number,
        deadline: number,
        connection: PendingConnection
    ): Promise<void> {
        while (Date.now() < deadline) {
            await Bun.sleep(interval);
            const claim = await this.api.claim(deviceCode).catch(() => null);
            if (!claim || claim.status === 'pending') continue;
            this.pending.delete(userId);
            if (claim.status !== 'ok') {
                return this.fail(connection, claim.status === 'denied' ? 'denied' : 'expired');
            }
            if (claim.accountId !== userId) return this.fail(connection, 'mismatch');
            const session = this.accounts.save(userId, claim.token);
            for (const waiter of connection.waiters) await waiter.connected(session);
            return;
        }
        this.pending.delete(userId);
        await this.fail(connection, 'expired');
    }

    private async fail(connection: PendingConnection, reason: ConnectionFailure): Promise<void> {
        for (const waiter of connection.waiters) await waiter.failed(reason);
    }
}
