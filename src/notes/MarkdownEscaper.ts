export class MarkdownEscaper {
    private static readonly code = /(```[\s\S]*?(?:```|$)|`[^`\n]*`)/;

    text(value: string): string {
        return value
            .split(MarkdownEscaper.code)
            .map((part, index) => index % 2 === 1 ? part : this.prose(part))
            .join('');
    }

    inline(value: string): string {
        return value.replace(/\s+/g, ' ').trim().replace(/[\\`*_~[\]()#<>|!]/g, '\\$&');
    }

    private prose(value: string): string {
        return value
            .replace(/<(https?:\/\/[^\s<>]+)>/g, '$1')
            .replace(/</g, '\\<')
            .replace(/(^|[\s(])#/g, '$1\\#')
            .replace(/!\[/g, '!\\[')
            .replace(/\[(?=\[)/g, '\\[')
            .replace(/\\\[\[/g, '\\[\\[');
    }
}
