import { Command, Declare, Options, createStringOption, type CommandContext } from 'seyfert';

const options = {
    texto: createStringOption({ description: 'Lo que quieres añadir', required: true, max_length: 4000 })
};

@Declare({
    name: 'diario',
    description: 'Añade una línea a tu diario de hoy',
    integrationTypes: ['UserInstall'],
    contexts: ['Guild', 'BotDM', 'PrivateChannel']
})
@Options(options)
export default class DailyCommand extends Command {
    override async run(context: CommandContext<typeof options>): Promise<void> {
        await context.deferReply(true);
        const { notebook, runner, views } = context.client.services;
        await runner.run(context, async session => {
            const path = await notebook.addToDaily(session, context.options.texto.trim());
            await context.editOrReply(views.saved(session, path));
        });
    }
}
