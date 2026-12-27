import { Command, Declare, type CommandContext } from 'seyfert';

@Declare({
    name: 'cerebro',
    description: 'Elige en qué cerebro guardas y buscas',
    integrationTypes: ['UserInstall'],
    contexts: ['Guild', 'BotDM', 'PrivateChannel']
})
export default class BrainCommand extends Command {
    override async run(context: CommandContext): Promise<void> {
        await context.deferReply(true);
        const { runner, views } = context.client.services;
        await runner.run(context, async session => {
            await context.editOrReply(views.brains(session, await session.spaces()));
        });
    }
}
