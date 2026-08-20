import type { LLMRawResponse, LumenProvider } from "./types.ts";

export interface LLMGenerateArgs {
    model: string;
    prompt: string;
}

export interface LLMClient{
    provider: LumenProvider;

    generateResponse(args : LLMGenerateArgs): Promise<LLMRawResponse>;

}