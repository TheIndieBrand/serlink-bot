import { ComponentCommand, type ComponentContext } from 'seyfert';

export default class ProposalButton extends ComponentCommand {
    override componentType = 'Button' as const;
    override customId = /^proposal:(?:accept|keep):[\w-]+$/;

    override async run(context: ComponentContext<'Button'>): Promise<void> {
        await context.deferUpdate();
        const { assistant, runner } = context.client.services;
        const [, action, id = ''] = context.customId.split(':');
        await runner.run(context, async session => {
            await context.editOrReply(action === 'accept' ? await assistant.accept(session, id) : assistant.keep(session, id));
        });
    }
}
