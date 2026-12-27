import { Database } from 'bun:sqlite';
import { chmodSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Logger } from 'seyfert';
import { AccountStore } from '../accounts/AccountStore.ts';
import { ConnectionService } from '../accounts/ConnectionService.ts';
import { TokenCipher } from '../accounts/TokenCipher.ts';
import { AiUsage } from '../ai/AiUsage.ts';
import { DeepSeekClient } from '../ai/DeepSeekClient.ts';
import { ImprovementParser } from '../ai/ImprovementParser.ts';
import { NoteEnhancer } from '../ai/NoteEnhancer.ts';
import type { Settings } from '../config/Settings.ts';
import { Calendar } from '../notes/Calendar.ts';
import { MarkdownEscaper } from '../notes/MarkdownEscaper.ts';
import { MessageFormatter } from '../notes/MessageFormatter.ts';
import { Notebook } from '../notes/Notebook.ts';
import { SerlinkApi } from '../serlink/SerlinkApi.ts';
import { NoteReader } from '../views/NoteReader.ts';
import { SiteLinks } from '../views/SiteLinks.ts';
import { Views } from '../views/Views.ts';
import { ConstellationService } from './ConstellationService.ts';
import { InteractionRunner } from './InteractionRunner.ts';
import { NoteAssistant } from './NoteAssistant.ts';
import { NoteBrowser } from './NoteBrowser.ts';

export class Services {
    readonly calendar: Calendar;
    readonly formatter: MessageFormatter;
    readonly notebook: Notebook;
    readonly views: Views;
    readonly accounts: AccountStore;
    readonly runner: InteractionRunner;
    readonly assistant: NoteAssistant;
    readonly browser: NoteBrowser;
    readonly constellations: ConstellationService;
    private readonly database: Database;

    constructor(settings: Settings, logger: Logger) {
        const escaper = new MarkdownEscaper();
        const api = new SerlinkApi(settings.serlinkUrl, settings.botKey);
        this.database = this.open(settings.dataDir);
        this.calendar = new Calendar(settings.timeZone);
        this.formatter = new MessageFormatter(this.calendar, escaper);
        this.notebook = new Notebook(this.calendar);
        this.views = new Views(new SiteLinks(settings.serlinkUrl), escaper, new NoteReader());
        this.accounts = new AccountStore(this.database, new TokenCipher(settings.encryptionKey), api);
        this.runner = new InteractionRunner(this.accounts, new ConnectionService(api, this.accounts), this.views, logger);
        this.assistant = new NoteAssistant(this.accounts, this.notebook, this.enhancer(settings), this.views, logger);
        this.browser = new NoteBrowser(this.views);
        this.constellations = new ConstellationService(api, this.accounts);
    }

    close(): void {
        this.database.close();
    }

    private open(directory: string): Database {
        mkdirSync(directory, { recursive: true, mode: 0o700 });
        const path = join(directory, 'bot.db');
        const database = new Database(path, { create: true, strict: true });
        chmodSync(path, 0o600);
        database.run('PRAGMA journal_mode = WAL');
        return database;
    }

    private enhancer(settings: Settings): NoteEnhancer | null {
        if (!settings.deepseekKey) return null;
        return new NoteEnhancer(
            new DeepSeekClient(settings.deepseekUrl, settings.deepseekKey, settings.deepseekModel),
            new ImprovementParser(),
            new AiUsage(this.database, this.calendar, settings.aiGlobalDaily),
            { free: settings.aiFreeDaily, plus: settings.aiPlusDaily }
        );
    }
}
