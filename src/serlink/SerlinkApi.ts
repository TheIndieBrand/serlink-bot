import { SerlinkError } from './SerlinkError.ts';
import type { ConnectClaim, ConnectRequest } from './SerlinkTypes.ts';

export interface RequestOptions {
    readonly method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    readonly body?: object;
    readonly token?: string;
    readonly headers?: Readonly<Record<string, string>>;
}

interface ClaimBody {
    readonly status?: string;
    readonly token?: string;
    readonly account?: { readonly id: string };
}

export class SerlinkApi {
    private static readonly timeout = 15_000;

    constructor(readonly url: string, private readonly botKey: string) {}

    async startConnect(userId: string): Promise<ConnectRequest> {
        return this.json<ConnectRequest>('/api/connect', {
            method: 'POST',
            headers: { 'x-serlink-bot': this.botKey },
            body: { name: 'Bot de Discord', user: userId }
        });
    }

    async claim(deviceCode: string): Promise<ConnectClaim> {
        const response = await this.send('/api/connect/token', { method: 'POST', body: { device_code: deviceCode } });
        if (response.status === 410) return { status: 'gone' };
        const body = await response.json() as ClaimBody;
        if (response.status === 403) return { status: 'denied' };
        if (response.status === 202) return { status: body.status === 'confirm' ? 'confirm' : 'pending' };
        if (!response.ok || !body.token || !body.account) throw new SerlinkError(response.status, 'SerLink no ha respondido como esperaba');
        return { status: 'ok', token: body.token, accountId: body.account.id };
    }

    async publicConstellation(userId: string): Promise<Uint8Array | null> {
        const response = await this.send(`/c/${encodeURIComponent(userId)}.png`);
        if (response.status === 404) return null;
        return this.image(response);
    }

    async image(response: Response): Promise<Uint8Array> {
        await this.check(response);
        return new Uint8Array(await response.arrayBuffer());
    }

    async json<Body>(path: string, options: RequestOptions = {}): Promise<Body> {
        const response = await this.send(path, options);
        await this.check(response);
        return await response.json() as Body;
    }

    async send(path: string, options: RequestOptions = {}): Promise<Response> {
        const headers = new Headers(options.headers);
        if (options.body) headers.set('content-type', 'application/json');
        if (options.token) headers.set('authorization', `Bearer ${options.token}`);
        try {
            return await fetch(`${this.url}${path}`, {
                method: options.method ?? 'GET',
                headers,
                body: options.body ? JSON.stringify(options.body) : undefined,
                redirect: 'error',
                signal: AbortSignal.timeout(SerlinkApi.timeout)
            });
        } catch {
            throw new SerlinkError(503, 'SerLink no responde ahora mismo. Prueba en un rato.');
        }
    }

    private async check(response: Response): Promise<void> {
        if (response.ok) return;
        const body = await response.json().catch(() => null) as { readonly error?: string } | null;
        throw new SerlinkError(response.status, body?.error ?? 'SerLink no ha podido hacerlo');
    }
}
