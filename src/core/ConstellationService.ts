import type { AccountStore } from '../accounts/AccountStore.ts';
import type { SerlinkApi } from '../serlink/SerlinkApi.ts';

export class ConstellationService {
    constructor(private readonly api: SerlinkApi, private readonly accounts: AccountStore) {}

    async visibleTo(viewerId: string, userId: string): Promise<Uint8Array | null> {
        const session = viewerId === userId ? this.accounts.session(userId) : null;
        return session ? session.constellation() : this.api.publicConstellation(userId);
    }
}
