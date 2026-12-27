import { ComponentCommand, type ComponentContext } from 'seyfert';

export default class AiButton extends ComponentCommand {
    override componentType = 'Button' as const;
    override customId = /^ai:(?:on|off)(?::[\w-]+)?$/;

    override async run(context: ComponentContext<'Button'>): Promise<void> {
        await context.deferUpdate();
        const { assistant, runner } = context.client.services;
        const [, choice, id] = context.customId.split(':');
        await runner.run(context, session => assistant.choose(session, context, choice === 'on', id ?? null));
    }
}
