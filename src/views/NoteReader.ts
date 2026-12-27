export interface ReadableNote {
    readonly text: string;
    readonly complete: boolean;
}

export class NoteReader {
    private static readonly limit = 4000;
    private static readonly preview = 900;

    read(content: string): ReadableNote {
        const text = this.clean(content);
        if (text.length <= NoteReader.limit) return { text: text || '*Esta nota está vacía.*', complete: true };
        const cut = text.slice(0, NoteReader.preview);
        const end = cut.lastIndexOf('\n');
        const visible = end > NoteReader.preview / 2 ? cut.slice(0, end) : cut;
        const fences = visible.match(/```/g)?.length ?? 0;
        return { text: `${visible.trimEnd()}${fences % 2 === 1 ? '\n```' : ''}\n\n…`, complete: false };
    }

    private clean(content: string): string {
        return content
            .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '')
            .replace(/\[\[([^[\]\n|]+)\|([^[\]\n]+)\]\]/g, '$2')
            .replace(/\[\[([^[\]\n]+)\]\]/g, '$1')
            .trim();
    }
}
