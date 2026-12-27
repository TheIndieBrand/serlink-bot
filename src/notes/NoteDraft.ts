export interface NoteImprovement {
    readonly title: string | null;
    readonly tags: readonly string[];
    readonly links: readonly string[];
    readonly destination: string | null;
}

export class NoteDraft {
    constructor(readonly text: string, readonly moment: string) {}

    plain(): string {
        return `\n### ${this.moment}\n\n${this.text}\n`;
    }

    improved(improvement: NoteImprovement): string {
        const lines = improvement.title
            ? [`### ${improvement.title}`, `*${this.moment}*`, this.text]
            : [`### ${this.moment}`, this.text];
        if (improvement.tags.length > 0) lines.push(improvement.tags.map(tag => `#${tag}`).join(' '));
        if (improvement.links.length > 0) lines.push(`Enlaces: ${improvement.links.map(link => `[[${link}]]`).join(' · ')}`);
        return `\n${lines.join('\n\n')}\n`;
    }
}
