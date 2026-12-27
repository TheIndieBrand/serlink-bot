import { ComponentCommand, type ComponentContext } from 'seyfert';

export default class NoteSelect extends ComponentCommand {
    override componentType = 'StringSelect' as const;
    override customId = /^notes:[\w-]+$/;

    override async run(context: ComponentContext<'StringSelect'>): Promise<void> {
        await context.deferUpdate();
        const { browser, runner } = context.client.services;
        const id = context.customId.slice('notes:'.length);
        const index = Number(context.interaction.values[0]);
        await runner.run(context, async session => {
            await context.editOrReply(await browser.open(session, id, index));
        });
    }
}
