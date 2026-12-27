import type { Server } from 'bun';

export interface DeepSeekRequest {
    readonly model: string;
    readonly thinking: { readonly type: string };
    readonly messages: readonly { readonly role: string; readonly content: string }[];
}

export class FakeDeepSeek {
    readonly requests: DeepSeekRequest[] = [];
    answer = '{}';
    status = 200;
    private readonly server: Server<undefined>;

    constructor() {
        this.server = Bun.serve({
            port: 0,
            hostname: '127.0.0.1',
            fetch: async request => {
                this.requests.push(await request.json() as DeepSeekRequest);
                return Response.json({ choices: [{ message: { content: this.answer } }] }, { status: this.status });
            }
        });
    }

    get url(): string {
        return `http://127.0.0.1:${this.server.port}`;
    }

    stop(): void {
        void this.server.stop(true);
    }
}
