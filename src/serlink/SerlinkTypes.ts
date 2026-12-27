export interface ConnectRequest {
    readonly device_code: string;
    readonly connect_url: string;
    readonly expires_in: number;
    readonly interval: number;
}

export type ConnectClaim =
    | { readonly status: 'pending' | 'confirm' | 'denied' | 'gone' }
    | { readonly status: 'ok'; readonly token: string; readonly accountId: string };

export interface NoteSummary {
    readonly path: string;
    readonly title: string;
    readonly tags: readonly string[];
    readonly mtime: number;
}

export interface SearchHit extends NoteSummary {
    readonly snippet: string;
    readonly score: number;
}

export interface Note {
    readonly path: string;
    readonly title: string;
    readonly content: string;
    readonly hash: string;
}

export interface OwnBrain {
    readonly ref: string;
    readonly name: string;
}

export interface JoinedBrain extends OwnBrain {
    readonly owner: string;
    readonly role: string;
}

export interface Spaces {
    readonly brains: readonly OwnBrain[];
    readonly joined: readonly JoinedBrain[];
    readonly plus: boolean;
}

export interface Space {
    readonly name: string;
    readonly writable: boolean;
}

export interface ToolResponse {
    readonly result?: {
        readonly content: readonly { readonly text: string }[];
        readonly isError: boolean;
    };
    readonly error?: { readonly message: string };
}
