import { ComponentCommand, type ComponentContext } from 'seyfert';
import { SerlinkSession } from '../serlink/SerlinkSession.ts';

export default class BrainSelect extends ComponentCommand {
    override componentType = 'StringSelect' as const;
    override customId = 'brain';

    override async run(context: ComponentContext<'StringSelect'>): Promise<void> {
        await context.deferUpdate();
        const { accounts, runner, views } = context.client.services;
        const brain = context.interaction.values[0] ?? SerlinkSession.mainBrain;
        await runner.run(context, async session => {
            const target = session.withBrain(brain, session.brainName);
            const name = target.isMain ? 'Principal' : (await target.space()).name;
            accounts.chooseBrain(session.userId, brain, name);
            await context.editOrReply(views.brains(session.withBrain(brain, name), await session.spaces()));
        });
    }
}
