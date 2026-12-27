import { Command, Declare, type CommandContext } from 'seyfert';

@Declare({
    name: 'ia',
    description: 'Activa o desactiva la IA que ordena tus notas',
    integrationTypes: ['UserInstall'],
    contexts: ['Guild', 'BotDM', 'PrivateChannel']
})
export default class AiCommand extends Command {
    override async run(context: CommandContext): Promise<void> {
        await context.deferReply(true);
        const { accounts, assistant, runner, views } = context.client.services;
        await runner.run(context, async session => {
            await context.editOrReply(assistant.available
                ? views.ai(accounts.ai(session.userId))
                : views.message('La IA todavía no está disponible.'));
        });
    }
}
