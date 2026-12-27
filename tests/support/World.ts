import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Settings } from '../../src/config/Settings.ts';
import { BotClient } from '../../src/core/BotClient.ts';
import { FakeDeepSeek } from './FakeDeepSeek.ts';
import { FakeDiscord, type Conversation } from './FakeDiscord.ts';
import { Website } from './Website.ts';

export class World {
    static readonly url = process.env.TEST_SERLINK_URL ?? 'http://127.0.0.1:8790';
    readonly me = '100000000000000001';
    readonly friend = '100000000000000002';
    readonly deepseek = new FakeDeepSeek();
    readonly mine = new Website(World.url, 'devsession123');
    readonly theirs = new Website(World.url, 'devsession456');
    readonly directory = mkdtempSync(join(tmpdir(), 'serlink-bot-'));
    readonly client: BotClient;
    readonly discord: FakeDiscord;

    constructor(environment: Record<string, string> = {}) {
        this.client = new BotClient(new Settings({
            DISCORD_TOKEN: 'MQ.prueba.prueba',
            SERLINK_URL: World.url,
            SERLINK_BOT_KEY: 'clave-de-prueba-solo-local-0123456789',
            TOKENS_KEY: 'ab'.repeat(32),
            DATA_DIR: this.directory,
            DEEPSEEK_API_KEY: 'prueba',
            DEEPSEEK_URL: this.deepseek.url,
            ...environment
        }));
        this.discord = new FakeDiscord(this.client);
    }

    get inbox(): string {
        return `Discord/${this.client.services.calendar.month(new Date())}.md`;
    }

    async connect(userId: string, website: Website): Promise<void> {
        const conversation = await this.discord.slash(userId, 'recientes');
        await this.allow(conversation, website);
        await conversation.until(message => !JSON.stringify(message).includes('Conectar SerLink'));
    }

    async allow(conversation: Conversation, website: Website): Promise<void> {
        await conversation.until(message => JSON.stringify(message).includes('Conectar SerLink'));
        const status = await website.answer(conversation.button('Conectar SerLink').url ?? '', true);
        if (status !== 200) throw new Error(`Permitir ha devuelto ${status}`);
    }

    storedBytes(): string {
        return readdirSync(this.directory).map(name => readFileSync(join(this.directory, name), 'latin1')).join('');
    }

    async close(): Promise<void> {
        await this.mine.revokeTokens();
        await this.theirs.revokeTokens();
        this.discord.stop();
        this.deepseek.stop();
        this.client.services.close();
        rmSync(this.directory, { recursive: true, force: true });
    }
}
