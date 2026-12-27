import { Command, Declare, Options, createUserOption, type CommandContext } from 'seyfert';

const options = {
    usuario: createUserOption({ description: 'De quién. Si no eliges a nadie, la tuya', required: false })
};

@Declare({
    name: 'constelacion',
    description: 'Mira tu constelación o la de otra persona',
    integrationTypes: ['UserInstall'],
    contexts: ['Guild', 'BotDM', 'PrivateChannel']
})
@Options(options)
export default class ConstellationCommand extends Command {
    override async run(context: CommandContext<typeof options>): Promise<void> {
        await context.deferReply(true);
        const { constellations, runner, views } = context.client.services;
        const userId = context.options.usuario?.id ?? context.author.id;
        if (userId === context.author.id) {
            await runner.run(context, async session => {
                await context.editOrReply(views.constellation(await session.constellation(), userId, true));
            });
            return;
        }
        await runner.guard(context, async () => {
            const image = await constellations.visibleTo(context.author.id, userId);
            await context.editOrReply(image
                ? views.constellation(image, userId, false)
                : views.message('No hay constelación para mostrar.'));
        });
    }
}
