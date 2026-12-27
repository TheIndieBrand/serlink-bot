import { Client } from 'seyfert';
import type { Settings } from '../config/Settings.ts';
import { Services } from './Services.ts';

export class BotClient extends Client {
    readonly services: Services;

    constructor(settings: Settings) {
        super({ allowedMentions: { parse: [] } });
        this.setServices({ cache: { disabledCache: true } });
        this.services = new Services(settings, this.logger);
    }
}

declare module 'seyfert' {
    interface SeyfertRegistry {
        client: BotClient;
    }
}
