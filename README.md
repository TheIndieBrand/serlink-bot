# Bot de SerLink

SerLink en Discord. Se instala en tu cuenta y funciona en servidores, grupos y privados. Todo lo que responde lo ves solo tú, salvo la constelación cuando decides enseñarla.

| Qué | Para qué |
|---|---|
| Clic derecho en un mensaje → Aplicaciones → **Guardar en SerLink** | Guarda el mensaje en tu bandeja |
| `/nota` | Apunta algo; si activas la IA, propone título, etiquetas, enlaces y sitio |
| `/diario` | Añade una línea a tu diario de hoy |
| `/buscar` | Busca y lee tus notas |
| `/recientes` | Lo último que has tocado |
| `/constelacion` | Tu constelación, o la de alguien que la tenga visible |
| `/cerebro` | Elige en qué cerebro guardas y buscas |
| `/ia` | Activa o desactiva la IA |
| `/desconectar` | Quita el acceso y borra el token |

La bandeja es una nota por mes: `Discord/2026-12`.

## Ponerlo en marcha

1. En el [portal de Discord](https://discord.com/developers/applications), crea la aplicación. En **Installation**, deja marcado solo **User Install**, con el permiso `applications.commands`. No necesita ningún *privileged intent*.
2. Copia `.env.example` a `.env` y rellénalo. `TOKENS_KEY` y `SERLINK_BOT_KEY` salen de `openssl rand -hex 32`, una para cada una.
3. Pon la misma `SERLINK_BOT_KEY` en el entorno de SerLink y reinícialo.
4. `bun install` y `bun start`.

Sin `DEEPSEEK_API_KEY`, `/nota` guarda igual y la IA queda apagada.

`TOKENS_KEY` cifra los tokens de la gente. Si se pierde o se cambia, todos tienen que volver a conectarse.

## Pruebas

`bun run check` revisa los tipos. `bun test` necesita un SerLink local en `http://127.0.0.1:8790` (o `TEST_SERLINK_URL`) con un servidor de login de prueba; Discord y DeepSeek se simulan.
