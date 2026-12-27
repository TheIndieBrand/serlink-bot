import { Command, Declare, Options, createStringOption, type CommandContext } from 'seyfert';

const options = {
    texto: createStringOption({ description: 'Palabras que quieres encontrar', required: true, max_length: 150 })
};

@Declare({
    name: 'buscar',
    description: 'Busca en tus notas y léelas aquí',
    integrationTypes: ['UserInstall'],
    contexts: ['Guild', 'BotDM', 'PrivateChannel']
})
@Options(options)
export default class SearchCommand extends Command {
    override async run(context: CommandContext<typeof options>): Promise<void> {
        await context.deferReply(true);
        const { browser, runner } = context.client.services;
        await runner.run(context, async session => {
            await context.editOrReply(await browser.search(session, context.options.texto.trim()));
        });
    }
}
