import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { World } from './support/World.ts';

const text = (value: string): object[] => [{ name: 'texto', type: 3, value }];

describe('el bot contra un SerLink de verdad', () => {
    const world = new World({ AI_FREE_DAILY: '5', AI_PLUS_DAILY: '5' });
    const { discord, mine, theirs, me, friend, deepseek } = world;

    beforeAll(async () => {
        await mine.revokeTokens();
        await theirs.revokeTokens();
        await mine.remove(world.inbox);
        await mine.write('Proyectos/Bot de música.md', '# Bot de música\n\nIdeas del reproductor.\n');
        await discord.load();
    });
    afterAll(() => world.close());

    test('el primer clic conecta y guarda los dos mensajes pendientes', async () => {
        const first = await discord.save(me, { content: 'uno #trampa [[Inicio]] ![x](https://espia.example/a.png) <@555>', mentions: [discord.user('555')] });
        expect(first.ephemeral).toBe(true);
        const second = await discord.save(me, { content: 'dos' });
        await second.until(message => JSON.stringify(message).includes('Conectar SerLink'));
        expect(second.button('Conectar SerLink').url).toBe(first.button('Conectar SerLink').url);
        expect(await theirs.answer(first.button('Conectar SerLink').url ?? '', true)).toBe(403);
        await world.allow(first, mine);
        await first.until(message => message.content?.startsWith('Guardado') ?? false);
        await second.until(message => message.content?.startsWith('Guardado') ?? false);
        const note = await mine.note(world.inbox);
        expect(note).toContain('# Discord, ');
        expect(note).toContain('> uno \\#trampa \\[\\[Inicio]] !\\[x](https://espia.example/a.png) @Lúa *la* \\#1');
        expect(note).toContain('**Lúa \\*la\\* \\#1** en \\#ideas · 24 dic 2026, 12:30 · [ver mensaje](https://discord.com/channels/99/5/8)');
        expect(note).toContain('> dos');
        expect(await mine.tags()).not.toContain('trampa');
        expect(world.storedBytes()).not.toContain('slk_');
    }, 20_000);

    test('guarda adjuntos, embeds, reenviados y mensajes vacíos', async () => {
        for (const message of [
            { attachments: [{ id: '1', filename: 'foto [1].png', url: 'https://cdn.discordapp.com/a?x=1', size: 1, proxy_url: '' }] },
            { embeds: [{ title: 'Noticia', url: 'https://example.com', description: 'cuerpo' }] },
            { message_snapshots: [{ message: { content: 'original', embeds: [], attachments: [], mentions: [], mention_roles: [], timestamp: '2026-12-24T11:30:00.000Z', edited_timestamp: null, type: 0 } }] },
            {}
        ]) {
            const saved = await discord.save(me, message);
            await saved.until(sent => sent.content?.startsWith('Guardado') ?? false);
        }
        const note = await mine.note(world.inbox);
        expect(note).toContain('> Adjunto: [foto \\[1\\].png](<https://cdn.discordapp.com/a?x=1>)');
        expect(note).toContain('> [Noticia](<https://example.com>)\n>\n> cuerpo');
        expect(note).toContain('reenviado · [ver mensaje]');
        expect(note).toContain('> original');
        expect(note).toContain('> *Mensaje sin texto*');
    });

    test('no se pierde nada al guardar a la vez', async () => {
        const saves = await Promise.all(Array.from({ length: 12 }, (_, index) => discord.save(me, { content: `a la vez ${index}.` })));
        await Promise.all(saves.map(saved => saved.until(message => message.content?.startsWith('Guardado') ?? false)));
        const note = await mine.note(world.inbox);
        for (let index = 0; index < 12; index += 1) expect(note).toContain(`> a la vez ${index}.`);
    });

    test('/nota pide permiso para la IA, propone y aplica', async () => {
        deepseek.answer = JSON.stringify({ titulo: 'Bot con [[SQLite]]', etiquetas: ['Idea', 'e0c36a', 7], enlaces: [1, 99], destino: null });
        const note = await discord.slash(me, 'nota', text('Usar sqlite en el bot de música'));
        await note.until(message => message.embeds?.[0]?.description?.includes('DeepSeek') ?? false);
        expect(deepseek.requests).toHaveLength(0);
        const consent = await discord.press(me, note.button('Activar IA'));
        await consent.until(message => message.embeds?.[0]?.title === 'Propuesta de la IA');
        expect(deepseek.requests[0]?.thinking.type).toBe('disabled');
        expect(deepseek.requests[0]?.messages[1]?.content).toContain('1. Proyectos/Bot de música');
        expect(JSON.stringify(deepseek.requests)).not.toContain(me);
        const stranger = await discord.press(friend, consent.button('Aceptar'));
        await stranger.until(message => message.content?.includes('Conecta') ?? false);
        const accepted = await discord.press(me, consent.button('Aceptar'));
        await accepted.until(message => message.content === 'Nota ordenada.');
        const saved = await mine.note(world.inbox);
        expect(saved).toMatch(/### Bot con SQLite\n\n\*.+\*\n\nUsar sqlite en el bot de música\n\n#idea\n\nEnlaces: \[\[Proyectos\/Bot de música\]\]\n/);
        expect(saved.match(/Usar sqlite/g)).toHaveLength(1);
    }, 20_000);

    test('/nota mueve a otra nota solo al aceptar', async () => {
        deepseek.answer = JSON.stringify({ titulo: 'Cola aleatoria', etiquetas: [], enlaces: [], destino: 1 });
        const note = await discord.slash(me, 'nota', text('Que la música tenga cola aleatoria'));
        await note.until(message => message.embeds?.[0]?.description?.includes('Moverla a') ?? false);
        expect(await mine.note('Proyectos/Bot de música.md')).not.toContain('cola aleatoria');
        const accepted = await discord.press(me, note.button('Aceptar'));
        await accepted.until(message => message.content?.includes('movida') ?? false);
        expect(await mine.note('Proyectos/Bot de música.md')).toContain('### Cola aleatoria');
        expect(await mine.note(world.inbox)).not.toContain('cola aleatoria');
        const again = await discord.press(me, note.button('Aceptar'));
        await again.until(message => message.content?.includes('caducado') ?? false);
    });

    test('aceptar una propuesta respeta el cerebro donde se guardó', async () => {
        const brain = await mine.createBrain('Trabajo');
        const { accounts, calendar } = world.client.services;
        accounts.chooseBrain(me, brain, 'Trabajo');
        accounts.chooseAi(me, 'on');
        deepseek.answer = JSON.stringify({ titulo: 'Castor ordenado', etiquetas: [], enlaces: [], destino: null });
        const note = await discord.slash(me, 'nota', text('apunte castor'));
        await note.until(message => message.embeds?.[0]?.title === 'Propuesta de la IA');
        accounts.chooseBrain(me, 'main', 'Principal');
        const accepted = await discord.press(me, note.button('Aceptar'));
        await accepted.until(message => message.content === 'Nota ordenada.');
        expect(await mine.note(world.inbox, `?brain=${brain}`)).toContain('### Castor ordenado');
        expect(await mine.note(`Discord/${calendar.month(new Date())}.md`)).not.toContain('astor');
    });

    test('si la IA falla o se agota, la nota queda guardada', async () => {
        deepseek.status = 500;
        const failed = await discord.slash(me, 'nota', text('con la ia caída'));
        await failed.until(message => message.content?.includes('no ha respondido') ?? false);
        deepseek.status = 200;
        deepseek.answer = '   ';
        const blank = await discord.slash(me, 'nota', text('respuesta vacía'));
        await blank.until(message => message.content?.startsWith('Guardado') === true && !message.content.includes('mirando'));
        const limited = await discord.slash(me, 'nota', text('ya sin usos'));
        await limited.until(message => message.content?.includes('no quedan usos') ?? false);
        const note = await mine.note(world.inbox);
        for (const expected of ['con la ia caída', 'respuesta vacía', 'ya sin usos']) expect(note).toContain(expected);
        const settings = await discord.slash(me, 'ia');
        await settings.until(message => message.content?.includes('activada') ?? false);
        const off = await discord.press(me, settings.button('Desactivar IA'));
        await off.until(message => message.content?.includes('desactivada') ?? false);
    });

    test('/buscar enseña el índice, lee la corta y enlaza la larga', async () => {
        await mine.write('Largo zarzuela.md', `# Largo zarzuela\n\n${'palabra '.repeat(900)}`);
        await mine.write('Corto zarzuela.md', '# Corto zarzuela\n\nVer [[Inicio|la portada]].\n');
        const search = await discord.slash(me, 'buscar', text('zarzuela'));
        await search.until(message => message.embeds?.[0]?.title?.includes('zarzuela') ?? false);
        const menu = search.components[0];
        if (!menu?.options) throw new Error('sin menú');
        const short = await discord.select(me, menu, String(menu.options.findIndex(option => option.label.includes('Corto'))));
        await short.until(message => message.embeds?.[0]?.description?.includes('Ver la portada.') ?? false);
        const long = await discord.select(me, menu, String(menu.options.findIndex(option => option.label.includes('Largo'))));
        const shown = await long.until(message => message.embeds?.[0]?.footer?.text.includes('Es larga') ?? false);
        expect(shown.embeds?.[0]?.description?.length).toBeLessThan(1000);
        expect(long.button('Abrir en SerLink').url).toBe(`${World.url}/#/note/Largo%20zarzuela.md`);
        const nothing = await discord.slash(me, 'buscar', text('xyzxyzxyz'));
        await nothing.until(message => message.content?.startsWith('No he encontrado') ?? false);
    });

    test('/diario y /cerebro', async () => {
        const daily = await discord.slash(me, 'diario', text('he probado el bot'));
        await daily.until(message => message.content?.includes('Diario/') ?? false);
        const day = world.client.services.calendar.day(new Date());
        expect(await mine.note(`Diario/${day}.md`)).toMatch(/- \d\d:\d\d · he probado el bot\n/);
        const brain = await discord.slash(me, 'cerebro');
        await brain.until(message => message.content?.includes('Principal') ?? false);
        world.client.services.accounts.chooseBrain(me, 'b0000000000000000', 'Perdido');
        const lost = await discord.save(me, { content: 'no debe ir al principal' });
        await lost.until(message => message.content?.includes('/cerebro') ?? false);
        expect(await mine.note(world.inbox)).not.toContain('no debe ir al principal');
        world.client.services.accounts.chooseBrain(me, 'main', 'Principal');
    });

    test('con otro cerebro elegido, todo va a ese y nada al principal', async () => {
        const brain = await mine.createBrain('Trabajo');
        const choose = await discord.slash(me, 'cerebro');
        await choose.until(message => message.content?.includes('¿En cuál') ?? false);
        const menu = choose.components[0];
        if (!menu) throw new Error('sin menú');
        const chosen = await discord.select(me, menu, brain);
        await chosen.until(message => message.content?.includes('**Trabajo**') ?? false);
        const saved = await discord.save(me, { content: 'solo en trabajo marmota\n```c\n#include <x>\n[[ -f a ]]\n```' });
        await saved.until(message => message.content?.includes('de **Trabajo**') ?? false);
        world.client.services.accounts.chooseAi(me, 'off');
        const note = await discord.slash(me, 'nota', text('apunte de trabajo nutria'));
        await note.until(message => message.content?.startsWith('Guardado') ?? false);
        const inside = await mine.note(world.inbox, `?brain=${brain}`);
        const main = await mine.note(world.inbox);
        for (const expected of ['marmota', 'nutria']) {
            expect(inside).toContain(expected);
            expect(main).not.toContain(expected);
        }
        expect(await mine.tags()).not.toContain('include');
        expect(await mine.tags(`?brain=${brain}`)).not.toContain('include');
        const search = await discord.slash(me, 'buscar', text('marmota'));
        await search.until(message => message.embeds?.[0]?.title?.includes('marmota') ?? false);
        const list = search.components[0];
        if (!list) throw new Error('sin lista');
        const opened = await discord.select(me, list, '0');
        await opened.until(message => message.embeds?.[0]?.description?.includes('nutria') ?? false);
        expect(opened.button('Abrir en SerLink').url).toContain(`/?brain=${brain}#/note/Discord/`);
        world.client.services.accounts.chooseBrain(me, 'main', 'Principal');
    });

    test('/constelacion respeta quién la enseña', async () => {
        const own = await discord.slash(me, 'constelacion');
        await own.until(message => message.content?.startsWith('Tu constelación') ?? false);
        expect(own.ephemeral).toBe(true);
        expect([...(own.files[0]?.slice(1, 4) ?? [])]).toEqual([80, 78, 71]);
        const shared = await discord.press(me, own.button('Enseñar en el canal'));
        await shared.until(message => message.content?.includes('en SerLink') ?? false);
        expect(shared.ephemeral).toBe(false);
        expect(shared.last.allowed_mentions?.parse).toEqual([]);
        const target = [{ name: 'usuario', type: 6, value: me }];
        const resolved = { users: { [me]: discord.user(me) } };
        const hidden = await discord.slash(friend, 'constelacion', target, resolved);
        await hidden.until(message => message.content === 'No hay constelación para mostrar.');
        await mine.showConstellation(true);
        const visible = await discord.slash(friend, 'constelacion', target, resolved);
        await visible.until(message => message.content?.startsWith('La constelación') ?? false);
        await mine.showConstellation(false);
    }, 20_000);

    test('un token borrado vuelve a pedir conexión y /desconectar lo quita', async () => {
        await mine.revokeTokens();
        const save = await discord.save(me, { content: 'después de borrar' });
        await world.allow(save, mine);
        await save.until(message => message.content?.startsWith('Guardado') ?? false);
        const bye = await discord.slash(me, 'desconectar');
        await bye.until(message => message.content?.startsWith('Desconectado') ?? false);
        expect(world.client.services.accounts.session(me)).toBeNull();
        const denied = await discord.save(me, { content: 'denegado' });
        await denied.until(message => JSON.stringify(message).includes('Conectar SerLink'));
        await mine.answer(denied.button('Conectar SerLink').url ?? '', false);
        await denied.until(message => message.content?.startsWith('No has dado permiso') ?? false);
        expect(await mine.note(world.inbox)).not.toContain('denegado');
    }, 25_000);
});
