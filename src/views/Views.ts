import { ActionRow, AttachmentBuilder, Button, Embed, StringSelectMenu, StringSelectOption } from 'seyfert';
import type { InteractionCreateBodyRequest } from 'seyfert/lib/common/types/write';
import { ButtonStyle } from 'seyfert/lib/types';
import type { AiChoice } from '../accounts/AccountStore.ts';
import type { ConnectionFailure } from '../accounts/ConnectionService.ts';
import type { MarkdownEscaper } from '../notes/MarkdownEscaper.ts';
import type { NoteImprovement } from '../notes/NoteDraft.ts';
import type { ImprovementResult } from '../notes/Notebook.ts';
import type { Note, Spaces } from '../serlink/SerlinkTypes.ts';
import { SerlinkSession } from '../serlink/SerlinkSession.ts';
import type { NoteReader } from './NoteReader.ts';
import type { SiteLinks } from './SiteLinks.ts';

export type View = InteractionCreateBodyRequest;

export interface NoteListItem {
    readonly path: string;
    readonly title: string;
    readonly snippet?: string;
}

export interface NoteList {
    readonly heading: string;
    readonly brain: string;
    readonly items: readonly NoteListItem[];
}

export class Views {
    static readonly aiNotice = [
        'La IA puede ponerle título, etiquetas y enlaces a lo que escribas con `/nota`. Tú decides si aceptas cada propuesta.',
        'Para eso se envían a **DeepSeek**, una empresa china, el texto de esa nota y los nombres de algunas notas parecidas. DeepSeek guarda los datos en China y sus condiciones no dejan claro si los usa para entrenar.',
        'Los mensajes que guardas con clic derecho nunca se envían. Puedes cambiarlo cuando quieras con `/ia`.'
    ].join('\n\n');

    private static readonly color = 0xe0c36a;

    constructor(
        private readonly links: SiteLinks,
        private readonly escaper: MarkdownEscaper,
        private readonly reader: NoteReader
    ) {}

    message(content: string): View {
        return { content, embeds: [], components: [] };
    }

    connect(url: string): View {
        return {
            content: 'Conecta tu SerLink para seguir. Pulsa el botón, entra con este mismo Discord y dale a **Permitir**: después se hará solo lo que has pedido.\n-# El enlace dura 10 minutos y solo sirve para tu cuenta.',
            embeds: [],
            components: [new ActionRow<Button>().setComponents(this.link('Conectar SerLink', url))]
        };
    }

    connectionFailed(reason: ConnectionFailure): View {
        const messages: Readonly<Record<ConnectionFailure, string>> = {
            denied: 'No has dado permiso, así que no se ha hecho nada.',
            expired: 'El permiso ha caducado y no se ha hecho nada. Vuelve a intentarlo.',
            mismatch: 'Ese SerLink es de otra cuenta de Discord. No se ha hecho nada.'
        };
        return this.message(messages[reason]);
    }

    saved(session: SerlinkSession, path: string, note?: string): View {
        return {
            content: [this.savedText(session, path), note].filter(Boolean).join('\n'),
            embeds: [],
            components: [new ActionRow<Button>().setComponents(this.openNote(session.brain, path))]
        };
    }

    consent(session: SerlinkSession, path: string, id: string): View {
        return {
            content: this.savedText(session, path),
            embeds: [new Embed().setColor(Views.color).setTitle('¿Quieres que la IA ordene tus notas?').setDescription(Views.aiNotice)],
            components: [new ActionRow<Button>().setComponents(
                this.action('Activar IA', `ai:on:${id}`, ButtonStyle.Primary),
                this.action('No, gracias', `ai:off:${id}`, ButtonStyle.Secondary),
                this.openNote(session.brain, path)
            )]
        };
    }

    proposal(session: SerlinkSession, path: string, improvement: NoteImprovement, id: string): View {
        const lines = [
            improvement.title && `**Título:** ${this.escaper.inline(improvement.title)}`,
            improvement.tags.length > 0 && `**Etiquetas:** ${improvement.tags.map(tag => `\`#${tag}\``).join(' ')}`,
            improvement.links.length > 0 && `**Enlaces:** ${improvement.links.map(link => this.escaper.inline(link)).join(', ')}`,
            improvement.destination && `**Moverla a:** ${this.escaper.inline(improvement.destination)}`
        ].filter(line => typeof line === 'string');
        return {
            content: this.savedText(session, path),
            embeds: [new Embed().setColor(Views.color).setTitle('Propuesta de la IA').setDescription(lines.join('\n'))],
            components: [new ActionRow<Button>().setComponents(
                this.action('Aceptar', `proposal:accept:${id}`, ButtonStyle.Primary),
                this.action('Dejar como estaba', `proposal:keep:${id}`, ButtonStyle.Secondary),
                this.openNote(session.brain, path)
            )]
        };
    }

    improved(session: SerlinkSession, path: string, improvement: NoteImprovement, result: ImprovementResult): View {
        const destination = improvement.destination ? `${improvement.destination}.md` : path;
        const messages: Readonly<Record<ImprovementResult, string>> = {
            applied: 'Nota ordenada.',
            moved: `Nota ordenada y movida a **${this.name(destination)}**.`,
            copied: `Nota añadida a **${this.name(destination)}**. No he podido quitarla de la bandeja, así que está en los dos sitios.`,
            changed: 'La nota ha cambiado mientras tanto, así que la dejo como está.'
        };
        const target = result === 'moved' || result === 'copied' ? destination : path;
        return {
            content: messages[result],
            embeds: [],
            components: [new ActionRow<Button>().setComponents(this.openNote(session.brain, target))]
        };
    }

    list(list: NoteList, id: string): View {
        const description = list.items.map((item, index) => {
            const folder = item.path.split('/').slice(0, -1).join('/');
            const place = folder ? ` · ${this.escaper.inline(this.shorten(folder, 60))}` : '';
            const snippet = item.snippet ? `\n-# ${this.escaper.inline(this.shorten(item.snippet.replace(/\s+/g, ' '), 130))}` : '';
            return `**${index + 1}. ${this.escaper.inline(this.shorten(item.title, 90))}**${place}${snippet}`;
        }).join('\n');
        return {
            content: '',
            embeds: [new Embed().setColor(Views.color).setTitle(this.shorten(list.heading, 200)).setDescription(description)],
            components: [this.picker(list, id)]
        };
    }

    note(note: Note, list: NoteList, id: string): View {
        const readable = this.reader.read(note.content);
        const footer = readable.complete ? note.path : `${note.path} · Es larga: ábrela en SerLink para leerla entera`;
        return {
            content: '',
            embeds: [new Embed()
                .setColor(Views.color)
                .setTitle(this.shorten(note.title, 250))
                .setDescription(readable.text)
                .setFooter({ text: this.shorten(footer, 2000) })],
            components: [
                this.picker(list, id),
                new ActionRow<Button>().setComponents(this.openNote(list.brain, note.path))
            ]
        };
    }

    brains(session: SerlinkSession, spaces: Spaces): View {
        const options = [
            { ref: SerlinkSession.mainBrain, name: 'Principal', description: 'Tu cerebro de siempre' },
            ...spaces.brains.map(brain => ({ ...brain, description: 'Tuyo' })),
            ...spaces.joined.filter(brain => brain.role === 'edit').map(brain => ({ ...brain, description: `De ${brain.owner}` }))
        ].slice(0, 25);
        if (options.length === 1) {
            return this.message('Solo tienes el cerebro **Principal**, así que todo se guarda ahí. Con Plus puedes crear más desde la web.');
        }
        return {
            content: `Ahora usas **${this.escaper.inline(session.brainName)}**. ¿En cuál quieres guardar y buscar?`,
            embeds: [],
            components: [new ActionRow<StringSelectMenu>().setComponents(new StringSelectMenu()
                .setCustomId('brain')
                .setPlaceholder('Elige un cerebro')
                .setOptions(options.map(option => new StringSelectOption()
                    .setLabel(this.shorten(option.name, 100))
                    .setValue(option.ref)
                    .setDescription(this.shorten(option.description, 100))
                    .setDefault(option.ref === session.brain))))]
        };
    }

    ai(choice: AiChoice): View {
        const enabled = choice === 'on';
        return {
            content: `La IA está **${enabled ? 'activada' : 'desactivada'}**.`,
            embeds: [new Embed().setColor(Views.color).setDescription(Views.aiNotice)],
            components: [new ActionRow<Button>().setComponents(enabled
                ? this.action('Desactivar IA', 'ai:off', ButtonStyle.Secondary)
                : this.action('Activar IA', 'ai:on', ButtonStyle.Primary))]
        };
    }

    constellation(image: Uint8Array, userId: string, own: boolean): View {
        return {
            ...this.constellationImage(image, userId),
            content: own ? 'Tu constelación. Solo la ves tú hasta que la enseñes.' : `La constelación de <@${userId}>.`,
            components: [new ActionRow<Button>().setComponents(
                this.action('Enseñar en el canal', `constellation:${userId}`, ButtonStyle.Primary)
            )]
        };
    }

    sharedConstellation(image: Uint8Array, userId: string): View {
        return { ...this.constellationImage(image, userId), content: `La constelación de <@${userId}> en SerLink.`, components: [] };
    }

    private constellationImage(image: Uint8Array, userId: string): View {
        const name = `constelacion-${userId}.png`;
        return {
            embeds: [new Embed().setColor(Views.color).setImage(`attachment://${name}`)],
            files: [new AttachmentBuilder()
                .setName(name)
                .setDescription('Un cerebro de SerLink dibujado como una galaxia')
                .setFile('buffer', image)]
        };
    }

    private picker(list: NoteList, id: string): ActionRow<StringSelectMenu> {
        return new ActionRow<StringSelectMenu>().setComponents(new StringSelectMenu()
            .setCustomId(`notes:${id}`)
            .setPlaceholder('Elige una nota para leerla')
            .setOptions(list.items.map((item, index) => new StringSelectOption()
                .setLabel(this.shorten(`${index + 1}. ${item.title}`, 100))
                .setValue(String(index))
                .setDescription(this.shorten(item.path, 100)))));
    }

    private savedText(session: SerlinkSession, path: string): string {
        const brain = session.isMain ? '' : ` de **${this.escaper.inline(session.brainName)}**`;
        return `Guardado en **${this.name(path)}**${brain}.`;
    }

    private name(path: string): string {
        return this.escaper.inline(path.replace(/\.md$/, ''));
    }

    private openNote(brain: string, path: string): Button {
        return this.link('Abrir en SerLink', this.links.note(brain, path));
    }

    private link(label: string, url: string): Button {
        return new Button().setStyle(ButtonStyle.Link).setLabel(label).setURL(url);
    }

    private action(label: string, id: string, style: ButtonStyle): Button {
        return new Button().setStyle(style).setLabel(label).setCustomId(id);
    }

    private shorten(text: string, length: number): string {
        const characters = [...text];
        if (text.length <= length) return text;
        let result = '';
        for (const character of characters) {
            if (result.length + character.length > length - 1) break;
            result += character;
        }
        return `${result}…`;
    }
}
