import { describe, expect, test } from 'bun:test';
import { Database } from 'bun:sqlite';
import { AccountStore } from '../src/accounts/AccountStore.ts';
import { TokenCipher } from '../src/accounts/TokenCipher.ts';
import { ImprovementParser } from '../src/ai/ImprovementParser.ts';
import { Settings } from '../src/config/Settings.ts';
import { MarkdownEscaper } from '../src/notes/MarkdownEscaper.ts';
import { SerlinkApi } from '../src/serlink/SerlinkApi.ts';
import { ExpiringStore } from '../src/shared/ExpiringStore.ts';
import { NoteReader } from '../src/views/NoteReader.ts';
import { World } from './support/World.ts';

describe('piezas sueltas', () => {
    test('el cifrado ata cada token a su dueño', () => {
        const cipher = new TokenCipher(Buffer.alloc(32, 7));
        const sealed = cipher.encrypt('slk_secreto', '1');
        expect(cipher.decrypt(sealed, '1')).toBe('slk_secreto');
        expect(() => cipher.decrypt(sealed, '2')).toThrow();
        expect(() => new TokenCipher(Buffer.alloc(32, 8)).decrypt(sealed, '1')).toThrow();
        expect(cipher.encrypt('slk_secreto', '1')).not.toEqual(sealed);
    });

    test('si cambia la clave de cifrado, la cuenta puede volver a conectarse', () => {
        const database = new Database(':memory:', { strict: true });
        const api = new SerlinkApi('http://127.0.0.1:1', 'x');
        const before = new AccountStore(database, new TokenCipher(Buffer.alloc(32, 1)), api);
        const after = new AccountStore(database, new TokenCipher(Buffer.alloc(32, 2)), api);
        before.save('1', 'slk_a');
        expect(after.session('1')).toBeNull();
        expect(after.save('1', 'slk_b').userId).toBe('1');
        expect(after.session('1')).not.toBeNull();
    });

    test('la respuesta de la IA solo puede elegir entre lo ofrecido', () => {
        const parser = new ImprovementParser();
        expect(parser.parse(null, [])).toBeNull();
        expect(parser.parse({ titulo: '', etiquetas: 'x', enlaces: ['Secreta'], destino: 'Secreta' }, ['A'])).toBeNull();
        expect(parser.parse({ titulo: 'x'.repeat(200), etiquetas: ['#Dos Palabras', 'fff000', 'a]b', 'idea', 'idea'], enlaces: [0, 1, 1, 2, 5], destino: 2 }, ['A', 'B']))
            .toEqual({ title: null, tags: ['dos-palabras', 'idea'], links: ['A'], destination: 'B' });
    });

    test('el código se guarda sin tocar y el resto queda neutralizado', () => {
        const escaper = new MarkdownEscaper();
        expect(escaper.text('`[[a]]` #b <https://x.es> <img>')).toBe('`[[a]]` \\#b https://x.es \\<img>');
        expect(escaper.text('```c\n#include\n```')).toBe('```c\n#include\n```');
        expect(escaper.text('[[[x]]]')).not.toContain('[[');
    });

    test('los datos temporales son de quien los creó y caducan', async () => {
        const store = new ExpiringStore<string>(30, 2);
        const id = store.add('1', 'a');
        expect(store.get(id, '2')).toBeNull();
        expect(store.take(id, '1')).toBe('a');
        expect(store.take(id, '1')).toBeNull();
        const old = store.add('1', 'b');
        await Bun.sleep(40);
        expect(store.get(old, '1')).toBeNull();
    });

    test('las notas largas se cortan sin dejar código abierto', () => {
        const note = new NoteReader().read(`---\ntags: [a]\n---\n\`\`\`\n${'línea de código\n'.repeat(400)}\`\`\``);
        expect(note.complete).toBe(false);
        expect(note.text.match(/```/g)).toHaveLength(2);
    });

    test('la configuración avisa de lo que falta', () => {
        expect(() => new Settings({})).toThrow('DISCORD_TOKEN');
        expect(() => new Settings({ DISCORD_TOKEN: 'a', SERLINK_BOT_KEY: 'b', TOKENS_KEY: 'corta' })).toThrow('TOKENS_KEY');
    });

    test('todos los comandos se instalan en usuarios y funcionan en cualquier chat', async () => {
        const world = new World();
        await world.discord.load();
        const commands = (world.client.commands.values ?? []).map(command => command.toJSON());
        expect(commands.map(command => command.name).sort()).toEqual([
            'Guardar en SerLink', 'buscar', 'cerebro', 'constelacion', 'desconectar', 'diario', 'ia', 'nota', 'recientes'
        ]);
        for (const command of commands) {
            expect(command.integration_types).toEqual([1]);
            expect(command.contexts).toEqual([0, 1, 2]);
        }
        await world.close();
    });
});
