import type { RequestOptions, SerlinkApi } from './SerlinkApi.ts';
import { SerlinkError } from './SerlinkError.ts';
import type { Note, NoteSummary, SearchHit, Space, Spaces, ToolResponse } from './SerlinkTypes.ts';

export class SerlinkSession {
    static readonly mainBrain = 'main';

    constructor(
        private readonly api: SerlinkApi,
        private readonly token: string,
        readonly userId: string,
        readonly brain: string,
        readonly brainName: string
    ) {}

    get isMain(): boolean {
        return this.brain === SerlinkSession.mainBrain;
    }

    withBrain(brain: string, brainName: string): SerlinkSession {
        return new SerlinkSession(this.api, this.token, this.userId, brain, brainName);
    }

    async append(path: string, content: string): Promise<void> {
        const response = await this.request<ToolResponse>('/mcp', {
            method: 'POST',
            body: {
                jsonrpc: '2.0',
                id: 1,
                method: 'tools/call',
                params: { name: 'append_note', arguments: { path, content, brain: this.brain } }
            }
        });
        if (response.error) throw new SerlinkError(400, response.error.message);
        if (!response.result || response.result.isError) {
            throw new SerlinkError(400, response.result?.content[0]?.text ?? 'No se ha podido guardar');
        }
    }

    async create(path: string, content: string): Promise<void> {
        await this.request(this.scoped('/api/create'), { method: 'POST', body: { path, content } });
    }

    async note(path: string): Promise<Note> {
        return (await this.request<{ readonly note: Note }>(this.notePath(path))).note;
    }

    async write(path: string, content: string, base: string): Promise<void> {
        await this.request(this.notePath(path), { method: 'PUT', body: { content, base } });
    }

    async daily(date: string): Promise<string> {
        const body = await this.request<{ readonly note: Note }>(this.scoped('/api/daily'), { method: 'POST', body: { date } });
        return body.note.path;
    }

    async search(query: string, limit: number): Promise<readonly SearchHit[]> {
        const parameters = new URLSearchParams({ q: query, limit: String(limit) });
        return (await this.request<{ readonly results: SearchHit[] }>(this.scoped(`/api/search?${parameters}`))).results;
    }

    async recent(limit: number): Promise<readonly NoteSummary[]> {
        return (await this.request<{ readonly notes: NoteSummary[] }>(this.scoped(`/api/recent?limit=${limit}`))).notes;
    }

    async space(): Promise<Space> {
        return this.request<Space>(this.scoped('/api/space'));
    }

    async spaces(): Promise<Spaces> {
        return this.request<Spaces>('/api/spaces');
    }

    async constellation(): Promise<Uint8Array> {
        return this.api.image(await this.api.send('/api/constellation', { token: this.token }));
    }

    async revoke(): Promise<void> {
        await this.request('/api/tokens/current', { method: 'DELETE' });
    }

    private request<Body>(path: string, options: RequestOptions = {}): Promise<Body> {
        return this.api.json<Body>(path, { ...options, token: this.token });
    }

    private notePath(path: string): string {
        return this.scoped(`/api/notes/${path.split('/').map(encodeURIComponent).join('/')}`);
    }

    private scoped(path: string): string {
        if (this.isMain) return path;
        return `${path}${path.includes('?') ? '&' : '?'}brain=${encodeURIComponent(this.brain)}`;
    }
}
