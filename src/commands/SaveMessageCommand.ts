import { ContextMenuCommand, Declare, type MenuCommandContext, type MessageCommandInteraction } from 'seyfert';
import { ApplicationCommandType } from 'seyfert/lib/types';
import { MessageReader } from '../notes/MessageReader.ts';

@Declare({
    name: 'Guardar en SerLink',
    type: ApplicationCommandType.Message,
    integrationTypes: ['UserInstall'],
    contexts: ['Guild', 'BotDM', 'PrivateChannel']
})
export default class SaveMessageCommand extends ContextMenuCommand {
    override async run(context: MenuCommandContext<MessageCommandInteraction>): Promise<void> {
        await context.deferReply(true);
        const { formatter, notebook, runner, views } = context.client.services;
        await runner.run(context, async session => {
            const entry = formatter.format(new MessageReader(context.interaction).read(context.target));
            await context.editOrReply(views.saved(session, await notebook.addToInbox(session, entry)));
        });
    }
}
