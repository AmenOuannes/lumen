import type { LLMRawResponse, LumenProvider } from './types.js';

export interface LLMGenerateArgs {
    model: string;
    prompt: string;
}

export interface LLMClient{
    provider: LumenProvider;

    generateResponse(args : LLMGenerateArgs): Promise<LLMRawResponse>;

    normalizeSuccessResponse(response: unknown): LLMRawResponse;

    computeCost(raw: LLMRawResponse): number;
}
