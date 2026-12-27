import type { NoteImprovement } from '../notes/NoteDraft.ts';

export class ImprovementParser {
    private static readonly maxTitle = 80;
    private static readonly maxTags = 3;
    private static readonly maxLinks = 3;

    parse(answer: unknown, candidates: readonly string[]): NoteImprovement | null {
        if (typeof answer !== 'object' || answer === null) return null;
        const fields = answer as Readonly<Record<string, unknown>>;
        const destination = this.candidate(fields.destino, candidates);
        const improvement: NoteImprovement = {
            title: this.title(fields.titulo),
            tags: this.tags(fields.etiquetas),
            links: this.links(fields.enlaces, candidates).filter(link => link !== destination),
            destination
        };
        const useful = improvement.title || improvement.tags.length > 0 || improvement.links.length > 0 || destination;
        return useful ? improvement : null;
    }

    private title(value: unknown): string | null {
        if (typeof value !== 'string') return null;
        const title = value.replace(/[\\`*_[\]#<>|]/g, ' ').replace(/\s+/g, ' ').trim();
        return title.length > 0 && title.length <= ImprovementParser.maxTitle ? title : null;
    }

    private tags(value: unknown): readonly string[] {
        if (!Array.isArray(value)) return [];
        const tags = value
            .filter((tag): tag is string => typeof tag === 'string')
            .map(tag => tag.trim().replace(/^#/, '').toLowerCase().replace(/\s+/g, '-'))
            .filter(tag => /^[\p{L}][\p{L}\p{N}_-]{1,29}$/u.test(tag) && !this.looksLikeColor(tag));
        return [...new Set(tags)].slice(0, ImprovementParser.maxTags);
    }

    private looksLikeColor(tag: string): boolean {
        return /^(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(tag) && /\d/.test(tag);
    }

    private links(value: unknown, candidates: readonly string[]): readonly string[] {
        if (!Array.isArray(value)) return [];
        const links = value.map(link => this.candidate(link, candidates)).filter(link => link !== null);
        return [...new Set(links)].slice(0, ImprovementParser.maxLinks);
    }

    private candidate(value: unknown, candidates: readonly string[]): string | null {
        return Number.isInteger(value) ? candidates[Number(value) - 1] ?? null : null;
    }
}
