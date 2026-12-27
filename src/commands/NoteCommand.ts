import { Command, Declare, Options, createStringOption, type CommandContext } from 'seyfert';
import type { SerlinkSession } from '../serlink/SerlinkSession.ts';
import { NoteDraft } from '../notes/NoteDraft.ts';

const options = {
    texto: createStringOption({ description: 'Lo que quieres apuntar', required: true, max_length: 4000 })
};

@Declare({
    name: 'nota',
    description: 'Apunta algo rápido en tu cerebro',
    integrationTypes: ['UserInstall'],
    contexts: ['Guild', 'BotDM', 'PrivateChannel']
})
@Options(options)
export default class NoteCommand extends Command {
    override async run(context: CommandContext<typeof options>): Promise<void> {
        await context.deferReply(true);
        const { assistant, calendar, runner } = context.client.services;
        const draft = new NoteDraft(context.options.texto.trim(), calendar.moment(new Date()));
        await runner.run(context, (session: SerlinkSession) => assistant.save(session, context, draft));
    }
}
