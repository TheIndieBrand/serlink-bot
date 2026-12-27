import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export class TokenCipher {
    private static readonly algorithm = 'aes-256-gcm';
    private static readonly ivLength = 12;
    private static readonly tagLength = 16;

    constructor(private readonly key: Buffer) {}

    encrypt(token: string, userId: string): Uint8Array {
        const iv = randomBytes(TokenCipher.ivLength);
        const cipher = createCipheriv(TokenCipher.algorithm, this.key, iv);
        cipher.setAAD(Buffer.from(userId));
        const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
        return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
    }

    decrypt(sealed: Uint8Array, userId: string): string {
        const bytes = Buffer.from(sealed);
        const tagStart = TokenCipher.ivLength;
        const textStart = tagStart + TokenCipher.tagLength;
        const decipher = createDecipheriv(TokenCipher.algorithm, this.key, bytes.subarray(0, tagStart), {
            authTagLength: TokenCipher.tagLength
        });
        decipher.setAAD(Buffer.from(userId));
        decipher.setAuthTag(bytes.subarray(tagStart, textStart));
        return Buffer.concat([decipher.update(bytes.subarray(textStart)), decipher.final()]).toString('utf8');
    }
}
