import type { LLMRawResponse, LumenProvider } from './types.js';

export interface LLMGenerateArgs {
    model: string;
    prompt: string;
}

export interface LLMClient{
    provider: LumenProvider;

    wrap<T>(
        provider: T,
        onStart: () => number,
        onSuccess: (response: unknown, startedAt: number) => void,
        onError: (error: unknown, startedAt: number) => void,
    ): T;

    generateResponse(args : LLMGenerateArgs): Promise<LLMRawResponse>;

    normalizeSuccessResponse(response: unknown): LLMRawResponse;

    computeCost(raw: LLMRawResponse): number;
}
