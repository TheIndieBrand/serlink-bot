export class Website {
    constructor(private readonly url: string, private readonly cookie: string) {}

    async answer(connectUrl: string, allow: boolean): Promise<number> {
        const code = new URL(connectUrl).searchParams.get('connect');
        return (await this.send('POST', `/api/connect/${code}`, { allow })).status;
    }

    async note(path: string, brain = ''): Promise<string> {
        const response = await this.send('GET', `/api/notes/${encodeURIComponent(path)}${brain}`);
        return response.ok ? (await response.json() as { note: { content: string } }).note.content : '';
    }

    async tags(brain = ''): Promise<string> {
        return (await this.send('GET', `/api/tags${brain}`)).text();
    }

    async write(path: string, content: string): Promise<void> {
        await this.send('PUT', `/api/notes/${encodeURIComponent(path)}`, { content });
    }

    async remove(path: string): Promise<void> {
        await this.send('DELETE', `/api/notes/${encodeURIComponent(path)}`);
    }

    async showConstellation(visible: boolean): Promise<void> {
        await this.send('PUT', '/api/profile', { hide_constellation: !visible });
    }

    async createBrain(name: string): Promise<string> {
        const { brains } = await (await this.send('GET', '/api/spaces')).json() as { brains: { ref: string; name: string }[] };
        const existing = brains.find(brain => brain.name === name);
        if (existing) return existing.ref;
        await this.send('POST', '/api/brains', { name });
        return this.createBrain(name);
    }

    async revokeTokens(): Promise<void> {
        const { tokens } = await (await this.send('GET', '/api/tokens')).json() as { tokens: { id: string }[] };
        for (const { id } of tokens) await this.send('DELETE', `/api/tokens/${id}`);
    }

    private send(method: string, path: string, body?: object): Promise<Response> {
        return fetch(`${this.url}${path}`, {
            method,
            headers: { cookie: `session=${this.cookie}`, 'content-type': 'application/json' },
            body: body ? JSON.stringify(body) : undefined
        });
    }
}
