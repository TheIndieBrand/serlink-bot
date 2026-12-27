import type { SerlinkSession } from '../serlink/SerlinkSession.ts';
import { ExpiringStore } from '../shared/ExpiringStore.ts';
import type { NoteList, View, Views } from '../views/Views.ts';

export class NoteBrowser {
    private static readonly limit = 10;
    private static readonly lifetime = 60 * 60 * 1000;

    private readonly lists = new ExpiringStore<NoteList>(NoteBrowser.lifetime);

    constructor(private readonly views: Views) {}

    async search(session: SerlinkSession, query: string): Promise<View> {
        const items = await session.search(query, NoteBrowser.limit);
        if (items.length === 0) return this.views.message('No he encontrado nada. Prueba con menos palabras.');
        return this.show(session, { heading: `Resultados de «${query}»`, brain: session.brain, items });
    }

    async recent(session: SerlinkSession): Promise<View> {
        const items = await session.recent(NoteBrowser.limit);
        if (items.length === 0) return this.views.message('Todavía no tienes notas. Escribe la primera con `/nota`.');
        return this.show(session, { heading: 'Lo último que has tocado', brain: session.brain, items });
    }

    async open(session: SerlinkSession, id: string, index: number): Promise<View> {
        const list = this.lists.get(id, session.userId);
        const item = list?.items[index];
        if (!list || !item) return this.views.message('Esta lista ha caducado. Vuelve a buscar.');
        const note = await session.withBrain(list.brain, session.brainName).note(item.path);
        return this.views.note(note, list, id);
    }

    private show(session: SerlinkSession, list: NoteList): View {
        return this.views.list(list, this.lists.add(session.userId, list));
    }
}
