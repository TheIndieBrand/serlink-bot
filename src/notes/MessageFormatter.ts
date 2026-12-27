import type { Calendar } from './Calendar.ts';
import type { MarkdownEscaper } from './MarkdownEscaper.ts';

export interface SavedAttachment {
    readonly name: string;
    readonly url: string;
}

export interface SavedEmbed {
    readonly title?: string;
    readonly description?: string;
    readonly url?: string;
}

export interface SavedMessage {
    readonly author: string;
    readonly channel: string | null;
    readonly url: string;
    readonly date: Date;
    readonly forwarded: boolean;
    readonly content: string;
    readonly embeds: readonly SavedEmbed[];
    readonly attachments: readonly SavedAttachment[];
    readonly stickers: readonly string[];
    readonly users: ReadonlyMap<string, string>;
    readonly channels: ReadonlyMap<string, string>;
}

export class MessageFormatter {
    constructor(private readonly calendar: Calendar, private readonly escaper: MarkdownEscaper) {}

    format(message: SavedMessage): string {
        const place = message.channel ? ` en ${this.escaper.inline(message.channel)}` : '';
        const forwarded = message.forwarded ? ' · reenviado' : '';
        const header = `**${this.escaper.inline(message.author)}**${place} · ${this.calendar.moment(message.date)}${forwarded} · [ver mensaje](${message.url})`;
        const body = this.body(message);
        return `\n${header}\n\n${this.quote(body || '*Mensaje sin texto*')}\n`;
    }

    private body(message: SavedMessage): string {
        const parts: string[] = [];
        if (message.content.trim()) parts.push(this.escaper.text(this.resolve(message.content.trim(), message)));
        for (const embed of message.embeds) parts.push(this.embed(embed, message));
        for (const attachment of message.attachments) {
            parts.push(`Adjunto: [${this.escaper.inline(attachment.name)}](<${attachment.url}>)`);
        }
        for (const sticker of message.stickers) parts.push(`Sticker: ${this.escaper.inline(sticker)}`);
        return parts.filter(Boolean).join('\n\n');
    }

    private embed(embed: SavedEmbed, message: SavedMessage): string {
        const title = embed.title ? this.escaper.inline(embed.title) : '';
        const linked = title && embed.url && !/[<>\s]/.test(embed.url) ? `[${title}](<${embed.url}>)` : title;
        const description = embed.description ? this.escaper.text(this.resolve(embed.description, message)) : '';
        return [linked, description].filter(Boolean).join('\n\n');
    }

    private resolve(content: string, message: SavedMessage): string {
        return content
            .replace(/<@!?(\d+)>/g, (_, id: string) => `@${message.users.get(id) ?? 'alguien'}`)
            .replace(/<@&\d+>/g, '@rol')
            .replace(/<#(\d+)>/g, (_, id: string) => `#${message.channels.get(id) ?? 'canal'}`)
            .replace(/<a?:(\w+):\d+>/g, ':$1:')
            .replace(/<\/([^:>]+):\d+>/g, '/$1')
            .replace(/<t:(-?\d{1,12})(?::[a-zA-Z])?>/g, (_, seconds: string) => this.calendar.moment(new Date(Number(seconds) * 1000)));
    }

    private quote(text: string): string {
        return text.split('\n').map(line => line ? `> ${line}` : '>').join('\n');
    }
}
