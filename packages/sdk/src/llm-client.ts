import type { LLMClientResponse, LumenProvider } from "./types.ts";

export interface LLMGenerateArgs {
    model: string;
    prompt: string;
}


export interface LLMClient{
    provider: LumenProvider;
    apiKey: string;

    generateResponse(args : LLMGenerateArgs): Promise<LLMClientResponse>;

}