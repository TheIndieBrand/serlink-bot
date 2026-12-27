import { ComponentCommand, type ComponentContext } from 'seyfert';

export default class ConstellationButton extends ComponentCommand {
    override componentType = 'Button' as const;
    override customId = /^constellation:\d+$/;

    override async run(context: ComponentContext<'Button'>): Promise<void> {
        await context.deferReply();
        const { constellations, runner, views } = context.client.services;
        const userId = context.customId.slice('constellation:'.length);
        await runner.guard(context, async () => {
            const image = await constellations.visibleTo(context.author.id, userId);
            await context.editOrReply(image
                ? views.sharedConstellation(image, userId)
                : views.message('No hay constelación para mostrar.'));
        });
    }
}
