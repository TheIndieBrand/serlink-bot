import type { Message, MessageCommandInteraction } from 'seyfert';
import type { SavedMessage } from './MessageFormatter.ts';

export class MessageReader {
    constructor(private readonly interaction: MessageCommandInteraction) {}

    read(message: Message): SavedMessage {
        const snapshot = message.messageSnapshots?.[0]?.message;
        const source = snapshot ?? message;
        const embeds = snapshot
            ? snapshot.embeds.map(({ title, description, url }) => ({ title, description, url }))
            : message.embeds.map(({ title, description, url }) => ({ title, description, url }));
        return {
            author: this.authorName(message),
            channel: this.channelName(),
            url: this.link(message),
            date: new Date(message.timestamp ?? Date.now()),
            forwarded: snapshot !== undefined,
            content: source.content,
            embeds: embeds.filter(embed => embed.title || embed.description),
            attachments: source.attachments.map(({ filename, url }) => ({ name: filename, url })),
            stickers: (source.stickerItems ?? []).map(({ name }) => name),
            users: this.userNames(message),
            channels: new Map(message.mentions.channels.map(({ id, name }) => [id, name]))
        };
    }

    private authorName(message: Message): string {
        return message.author.globalName ?? message.author.username;
    }

    private channelName(): string | null {
        const channel: object = this.interaction.channel ?? {};
        return 'name' in channel && typeof channel.name === 'string' && channel.name ? `#${channel.name}` : null;
    }

    private link(message: Message): string {
        return `https://discord.com/channels/${this.interaction.guildId ?? '@me'}/${message.channelId}/${message.id}`;
    }

    private userNames(message: Message): ReadonlyMap<string, string> {
        return new Map(message.mentions.users.map(mention => {
            const user = 'user' in mention ? mention.user : mention;
            return [user.id, user.globalName ?? user.username];
        }));
    }
}
