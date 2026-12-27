import type { Logger } from 'seyfert';
import type { AccountStore } from '../accounts/AccountStore.ts';
import type { NoteEnhancer } from '../ai/NoteEnhancer.ts';
import type { NoteDraft, NoteImprovement } from '../notes/NoteDraft.ts';
import type { Notebook } from '../notes/Notebook.ts';
import type { SerlinkSession } from '../serlink/SerlinkSession.ts';
import { ExpiringStore } from '../shared/ExpiringStore.ts';
import type { View, Views } from '../views/Views.ts';
import type { InteractionReply } from './InteractionRunner.ts';

interface SavedDraft {
    readonly draft: NoteDraft;
    readonly path: string;
    readonly brain: string;
    readonly brainName: string;
}

interface Proposal extends SavedDraft {
    readonly improvement: NoteImprovement;
}

export class NoteAssistant {
    private static readonly lifetime = 60 * 60 * 1000;

    private readonly drafts = new ExpiringStore<SavedDraft>(NoteAssistant.lifetime);
    private readonly proposals = new ExpiringStore<Proposal>(NoteAssistant.lifetime);

    constructor(
        private readonly accounts: AccountStore,
        private readonly notebook: Notebook,
        private readonly enhancer: NoteEnhancer | null,
        private readonly views: Views,
        private readonly logger: Logger
    ) {}

    get available(): boolean {
        return this.enhancer !== null;
    }

    async save(session: SerlinkSession, reply: InteractionReply, draft: NoteDraft): Promise<void> {
        const path = await this.notebook.addToInbox(session, draft.plain());
        const saved: SavedDraft = { draft, path, brain: session.brain, brainName: session.brainName };
        const choice = this.accounts.ai(session.userId);
        if (!this.available || choice === 'off') {
            await reply.editOrReply(this.views.saved(session, path));
            return;
        }
        if (choice === 'unknown') {
            await reply.editOrReply(this.views.consent(session, path, this.drafts.add(session.userId, saved)));
            return;
        }
        await this.propose(session, reply, saved);
    }

    async choose(session: SerlinkSession, reply: InteractionReply, enabled: boolean, id: string | null): Promise<void> {
        this.accounts.chooseAi(session.userId, enabled ? 'on' : 'off');
        const saved = id ? this.drafts.take(id, session.userId) : null;
        if (!saved) {
            await reply.editOrReply(this.views.ai(enabled ? 'on' : 'off'));
            return;
        }
        const target = session.withBrain(saved.brain, saved.brainName);
        if (enabled && this.available) await this.propose(target, reply, saved);
        else await reply.editOrReply(this.views.saved(target, saved.path));
    }

    async accept(session: SerlinkSession, id: string): Promise<View> {
        const proposal = this.proposals.take(id, session.userId);
        if (!proposal) return this.expired();
        const target = session.withBrain(proposal.brain, proposal.brainName);
        const result = await this.notebook.improve(target, proposal.path, proposal.draft, proposal.improvement);
        return this.views.improved(target, proposal.path, proposal.improvement, result);
    }

    keep(session: SerlinkSession, id: string): View {
        const proposal = this.proposals.take(id, session.userId);
        if (!proposal) return this.expired();
        return this.views.saved(session.withBrain(proposal.brain, proposal.brainName), proposal.path);
    }

    private async propose(session: SerlinkSession, reply: InteractionReply, saved: SavedDraft): Promise<void> {
        await reply.editOrReply(this.views.saved(session, saved.path, '-# La IA la está mirando…'));
        await reply.editOrReply(await this.proposal(session, saved));
    }

    private async proposal(session: SerlinkSession, saved: SavedDraft): Promise<View> {
        if (!this.enhancer) return this.views.saved(session, saved.path);
        try {
            const result = await this.enhancer.improve(session, saved.draft.text);
            if (result.status === 'limit') return this.views.saved(session, saved.path, '-# Hoy ya no quedan usos de la IA.');
            if (result.status === 'nothing') return this.views.saved(session, saved.path);
            const id = this.proposals.add(session.userId, { ...saved, improvement: result.improvement });
            return this.views.proposal(session, saved.path, result.improvement, id);
        } catch (error) {
            this.logger.warn('IA no disponible:', error instanceof Error ? error.name : 'desconocido');
            return this.views.saved(session, saved.path, '-# La IA no ha respondido, pero tu nota está guardada.');
        }
    }

    private expired(): View {
        return this.views.message('Esta propuesta ha caducado. Tu nota sigue guardada como la escribiste.');
    }
}
