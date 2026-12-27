type Environment = Readonly<Record<string, string | undefined>>;

export class Settings {
    readonly discordToken: string;
    readonly serlinkUrl: string;
    readonly botKey: string;
    readonly encryptionKey: Buffer;
    readonly dataDir: string;
    readonly timeZone: string;
    readonly deepseekKey: string | null;
    readonly deepseekUrl: string;
    readonly deepseekModel: string;
    readonly aiFreeDaily: number;
    readonly aiPlusDaily: number;
    readonly aiGlobalDaily: number;

    constructor(private readonly environment: Environment) {
        this.discordToken = this.required('DISCORD_TOKEN');
        this.serlinkUrl = this.url('SERLINK_URL', 'https://serlink.theindiebrand.es');
        this.botKey = this.required('SERLINK_BOT_KEY');
        this.encryptionKey = this.key('TOKENS_KEY');
        this.dataDir = this.optional('DATA_DIR') ?? 'data';
        this.timeZone = this.optional('TIME_ZONE') ?? 'Europe/Madrid';
        this.deepseekKey = this.optional('DEEPSEEK_API_KEY');
        this.deepseekUrl = this.url('DEEPSEEK_URL', 'https://api.deepseek.com');
        this.deepseekModel = this.optional('DEEPSEEK_MODEL') ?? 'deepseek-flash';
        this.aiFreeDaily = this.count('AI_FREE_DAILY', 10);
        this.aiPlusDaily = this.count('AI_PLUS_DAILY', 50);
        this.aiGlobalDaily = this.count('AI_GLOBAL_DAILY', 1000);
    }

    private optional(name: string): string | null {
        return this.environment[name]?.trim() || null;
    }

    private required(name: string): string {
        const value = this.optional(name);
        if (!value) throw new Error(`Falta ${name} en el entorno`);
        return value;
    }

    private url(name: string, fallback: string): string {
        return new URL(this.optional(name) ?? fallback).href.replace(/\/+$/, '');
    }

    private key(name: string): Buffer {
        const value = this.required(name);
        if (!/^[0-9a-f]{64}$/i.test(value)) throw new Error(`${name} debe tener 64 caracteres hexadecimales`);
        return Buffer.from(value, 'hex');
    }

    private count(name: string, fallback: number): number {
        const value = Number(this.optional(name) ?? fallback);
        if (!Number.isInteger(value) || value < 0) throw new Error(`${name} debe ser un número entero`);
        return value;
    }
}
