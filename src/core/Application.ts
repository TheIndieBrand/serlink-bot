import { join } from 'node:path';
import { Settings } from '../config/Settings.ts';
import { BotClient } from './BotClient.ts';

export class Application {
    private readonly settings = new Settings(process.env);
    private readonly client = new BotClient(this.settings);

    async start(): Promise<void> {
        process.once('SIGINT', () => this.stop());
        process.once('SIGTERM', () => this.stop());
        await this.client.start();
        await this.client.uploadCommands({ cachePath: join(this.settings.dataDir, 'commands.json') });
    }

    private stop(): void {
        this.client.services.close();
        process.exit(0);
    }
}
