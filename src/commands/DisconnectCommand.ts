import { Command, Declare, type CommandContext } from 'seyfert';
import { SerlinkError } from '../serlink/SerlinkError.ts';

@Declare({
    name: 'desconectar',
    description: 'Quita el acceso del bot a tu SerLink',
    integrationTypes: ['UserInstall'],
    contexts: ['Guild', 'BotDM', 'PrivateChannel']
})
export default class DisconnectCommand extends Command {
    override async run(context: CommandContext): Promise<void> {
        await context.deferReply(true);
        const { accounts, runner, views } = context.client.services;
        await runner.guard(context, async () => {
            const session = accounts.session(context.author.id);
            if (!session) {
                await context.editOrReply(views.message('No tienes ningún SerLink conectado.'));
                return;
            }
            await session.revoke().catch((error: unknown) => {
                if (!(error instanceof SerlinkError) || error.status !== 401) throw error;
            });
            accounts.remove(session.userId);
            await context.editOrReply(views.message('Desconectado. He borrado el acceso; tus notas siguen en SerLink.'));
        });
    }
}
