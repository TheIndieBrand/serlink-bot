import type { Logger } from 'seyfert';
import type { AccountStore } from '../accounts/AccountStore.ts';
import type { ConnectionFailure, ConnectionService, ConnectionWaiter } from '../accounts/ConnectionService.ts';
import { SerlinkError } from '../serlink/SerlinkError.ts';
import type { SerlinkSession } from '../serlink/SerlinkSession.ts';
import type { View, Views } from '../views/Views.ts';

export interface InteractionReply {
    readonly author: { readonly id: string };
    editOrReply(view: View): Promise<unknown>;
}

export type SessionJob = (session: SerlinkSession) => Promise<void>;

export class InteractionRunner {
    constructor(
        private readonly accounts: AccountStore,
        private readonly connections: ConnectionService,
        private readonly views: Views,
        private readonly logger: Logger
    ) {}

    async run(reply: InteractionReply, job: SessionJob): Promise<void> {
        await this.guard(reply, async () => {
            const session = this.accounts.session(reply.author.id);
            if (!session) return this.connect(reply, job);
            try {
                await job(session);
            } catch (error) {
                if (!(error instanceof SerlinkError) || error.status !== 401) throw await this.explain(session, error);
                this.accounts.remove(session.userId);
                await this.connect(reply, job);
            }
        });
    }

    async guard(reply: InteractionReply, work: () => Promise<void>): Promise<void> {
        try {
            await work();
        } catch (error) {
            const known = error instanceof SerlinkError;
            if (!known) this.logger.error('Interacción fallida:', error instanceof Error ? `${error.name}: ${error.message}` : 'desconocido');
            const text = known ? this.sentence(error.message) : 'Algo ha fallado por nuestra parte. Prueba otra vez en un rato.';
            await reply.editOrReply(this.views.message(text)).catch(() => undefined);
        }
    }

    private async connect(reply: InteractionReply, job: SessionJob): Promise<void> {
        const waiter: ConnectionWaiter = {
            connected: session => this.guard(reply, async () => {
                await job(session).catch(async (error: unknown) => {
                    throw await this.explain(session, error);
                });
            }),
            failed: (reason: ConnectionFailure) => this.guard(reply, async () => {
                await reply.editOrReply(this.views.connectionFailed(reason));
            })
        };
        const url = await this.connections.request(reply.author.id, waiter);
        await reply.editOrReply(this.views.connect(url));
    }

    private async explain(session: SerlinkSession, error: unknown): Promise<unknown> {
        if (!(error instanceof SerlinkError) || session.isMain || error.status >= 500) return error;
        const space = await session.space().catch(() => null);
        if (!space) {
            return new SerlinkError(404, `Ya no puedes entrar en el cerebro «${session.brainName}» y no se ha guardado nada. Elige otro con /cerebro.`);
        }
        if (!space.writable) return new SerlinkError(403, `En «${session.brainName}» solo puedes leer. Elige otro con /cerebro.`);
        return error;
    }

    private sentence(message: string): string {
        const text = message.charAt(0).toUpperCase() + message.slice(1);
        return /[.!?]$/.test(text) ? text : `${text}.`;
    }
}
