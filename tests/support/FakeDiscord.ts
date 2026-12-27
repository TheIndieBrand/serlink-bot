import type { Server } from 'bun';
import { ApiHandler } from 'seyfert';
import { HandleCommand } from 'seyfert/lib/commands/handle';
import type { APIInteraction } from 'seyfert/lib/types';
import type { BotClient } from '../../src/core/BotClient.ts';

export interface SentComponent {
    readonly custom_id?: string;
    readonly label?: string;
    readonly url?: string;
    readonly options?: readonly { readonly label: string; readonly value: string }[];
}

export interface SentMessage {
    readonly content?: string;
    readonly allowed_mentions?: { readonly parse?: readonly string[] };
    readonly embeds?: readonly { readonly title?: string; readonly description?: string; readonly footer?: { readonly text: string } }[];
    readonly components?: readonly { readonly components: readonly SentComponent[] }[];
}

export class Conversation {
    readonly messages: SentMessage[] = [];
    readonly files: Uint8Array[] = [];
    ephemeral = false;
    kind = 0;

    get last(): SentMessage {
        return this.messages.at(-1) ?? {};
    }

    get components(): readonly SentComponent[] {
        return this.last.components?.flatMap(row => row.components) ?? [];
    }

    button(label: string): SentComponent {
        const found = this.components.find(component => component.label === label);
        if (!found) throw new Error(`No hay botón «${label}» en ${JSON.stringify(this.last)}`);
        return found;
    }

    async until(condition: (message: SentMessage) => boolean): Promise<SentMessage> {
        const deadline = Date.now() + 12_000;
        while (Date.now() < deadline) {
            const found = this.messages.find(condition);
            if (found) return found;
            await Bun.sleep(20);
        }
        throw new Error(`No ha llegado: ${JSON.stringify(this.messages)}`);
    }
}

export class FakeDiscord {
    private readonly server: Server<undefined>;
    private readonly conversations = new Map<string, Conversation>();
    private counter = 100;

    constructor(private readonly client: BotClient) {
        this.server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: request => this.receive(request) });
    }

    async load(): Promise<void> {
        this.client.setServices({
            rest: new ApiHandler({ token: 'x', domain: `http://127.0.0.1:${this.server.port}`, baseUrl: 'api/v10' }),
            handleCommand: HandleCommand
        });
        this.client.botId = '1';
        this.client.applicationId = '1';
        await this.client.loadCommands();
        await this.client.loadComponents();
    }

    stop(): void {
        void this.server.stop(true);
    }

    slash(userId: string, name: string, options: object[] = [], resolved: object = {}): Promise<Conversation> {
        return this.interact(userId, 2, { id: '3', name, type: 1, options, resolved });
    }

    save(userId: string, message: object): Promise<Conversation> {
        const target = {
            id: '8', channel_id: '5', author: this.user('555'), content: '', timestamp: '2026-12-24T11:30:00.000Z',
            edited_timestamp: null, embeds: [], components: [], mentions: [], mention_roles: [], attachments: [],
            pinned: false, tts: false, type: 0, mention_everyone: false, ...message
        };
        return this.interact(userId, 2, {
            id: '3', name: 'Guardar en SerLink', type: 3, target_id: '8', resolved: { messages: { '8': target } }
        });
    }

    press(userId: string, component: SentComponent): Promise<Conversation> {
        return this.interact(userId, 3, { component_type: 2, custom_id: component.custom_id });
    }

    select(userId: string, component: SentComponent, value: string): Promise<Conversation> {
        return this.interact(userId, 3, { component_type: 3, custom_id: component.custom_id, values: [value] });
    }

    user(id: string): object {
        return { id, username: `user${id}`, global_name: 'Lúa *la* #1', discriminator: '0', avatar: null };
    }

    private async interact(userId: string, type: number, data: object): Promise<Conversation> {
        const conversation = new Conversation();
        const token = `token${this.counter += 1}`;
        this.conversations.set(token, conversation);
        const message = {
            id: '77', channel_id: '5', author: this.user('1'), content: '', timestamp: new Date().toISOString(),
            edited_timestamp: null, embeds: [], components: [], mentions: [], mention_roles: [], attachments: [],
            pinned: false, tts: false, type: 0, mention_everyone: false
        };
        const interaction = {
            id: String(this.counter), application_id: '1', type, token, version: 1, locale: 'es-ES', entitlements: [], context: 0,
            guild_id: '99', channel: { id: '5', type: 0, name: 'ideas' }, channel_id: '5', app_permissions: '0',
            authorizing_integration_owners: {}, attachment_size_limit: 1, data,
            member: { user: this.user(userId), roles: [], permissions: '0', joined_at: new Date().toISOString(), deaf: false, mute: false, flags: 0 },
            ...type === 3 ? { message } : {}
        } as unknown as APIInteraction;
        const { response } = await this.client.onInteractionRequest(interaction);
        if ('type' in response) {
            conversation.kind = response.type;
            const flags = 'data' in response && response.data && 'flags' in response.data ? response.data.flags : 0;
            conversation.ephemeral = (Number(flags) & 64) === 64;
        }
        return conversation;
    }

    private async receive(request: Request): Promise<Response> {
        const token = new URL(request.url).pathname.split('/').find(part => part.startsWith('token')) ?? '';
        const conversation = this.conversations.get(token);
        if (request.headers.get('content-type')?.includes('multipart')) {
            const form = await request.formData();
            for (const value of form.values() as Iterable<string | Blob>) {
                if (typeof value !== 'string') conversation?.files.push(new Uint8Array(await value.arrayBuffer()));
            }
            conversation?.messages.push(JSON.parse(String(form.get('payload_json'))) as SentMessage);
        } else {
            conversation?.messages.push(await request.json() as SentMessage);
        }
        return Response.json({
            id: '9', channel_id: '5', author: this.user('1'), content: '', timestamp: new Date().toISOString(),
            embeds: [], components: [], mentions: [], mention_roles: [], attachments: []
        });
    }
}
