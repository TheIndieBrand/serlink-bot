import { config } from 'seyfert';

export default config.bot({
    token: process.env.DISCORD_TOKEN ?? '',
    intents: [],
    locations: { base: 'src', commands: 'commands', components: 'components' }
});
