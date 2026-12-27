import { SerlinkSession } from '../serlink/SerlinkSession.ts';

export class SiteLinks {
    private static readonly maxLength = 512;

    constructor(private readonly url: string) {}

    note(brain: string, path: string): string {
        const query = brain === SerlinkSession.mainBrain ? '' : `?brain=${encodeURIComponent(brain)}`;
        const home = `${this.url}/${query}`;
        const link = `${home}#/note/${path.split('/').map(encodeURIComponent).join('/')}`;
        return link.length <= SiteLinks.maxLength ? link : home;
    }
}
