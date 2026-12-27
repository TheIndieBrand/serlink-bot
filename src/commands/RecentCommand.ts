import { Command, Declare, type CommandContext } from 'seyfert';

@Declare({
    name: 'recientes',
    description: 'Las últimas notas que has tocado',
    integrationTypes: ['UserInstall'],
    contexts: ['Guild', 'BotDM', 'PrivateChannel']
})
export default class RecentCommand extends Command {
    override async run(context: CommandContext): Promise<void> {
        await context.deferReply(true);
        const { browser, runner } = context.client.services;
        await runner.run(context, async session => {
            await context.editOrReply(await browser.recent(session));
        });
    }
}
