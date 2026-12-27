interface Completion {
    readonly choices?: readonly { readonly message?: { readonly content?: string } }[];
}

export class DeepSeekClient {
    private static readonly timeout = 20_000;
    private static readonly maxTokens = 400;

    constructor(
        private readonly url: string,
        private readonly key: string,
        private readonly model: string
    ) {}

    async json(system: string, user: string): Promise<unknown> {
        const response = await fetch(`${this.url}/chat/completions`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', authorization: `Bearer ${this.key}` },
            body: JSON.stringify({
                model: this.model,
                thinking: { type: 'disabled' },
                response_format: { type: 'json_object' },
                max_tokens: DeepSeekClient.maxTokens,
                messages: [
                    { role: 'system', content: system },
                    { role: 'user', content: user }
                ]
            }),
            signal: AbortSignal.timeout(DeepSeekClient.timeout)
        });
        if (!response.ok) throw new Error(`DeepSeek ha respondido ${response.status}`);
        const completion = await response.json() as Completion;
        const content = completion.choices?.[0]?.message?.content?.trim();
        return content ? JSON.parse(content) : null;
    }
}
