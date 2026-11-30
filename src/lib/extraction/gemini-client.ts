import { GoogleGenAI } from "@google/genai";

import { ModelBusyError, type ModelClient } from "./model-client";

export type GeminiClientOptions = {
  apiKey: string;
  model: string;
};

// 500/503 = the provider is busy or failing: often gone within seconds.
// 429 (quota) is deliberately not retried: it would only spend more quota.
const RETRYABLE_STATUSES = new Set([500, 503]);
const RETRY_DELAYS_MS = [1000, 3000];

function statusOf(error: unknown): number | undefined {
  if (typeof error === "object" && error !== null && "status" in error) {
    return typeof error.status === "number" ? error.status : undefined;
  }
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createGeminiClient({
  apiKey,
  model,
}: GeminiClientOptions): ModelClient {
  const ai = new GoogleGenAI({ apiKey });

  return {
    async generateJson({ system, user, jsonSchema }) {
      for (let attempt = 0; ; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents: user,
            config: {
              systemInstruction: system,
              temperature: 0,
              responseMimeType: "application/json",
              responseJsonSchema: jsonSchema,
            },
          });

          const text = response.text;
          if (!text) {
            throw new Error("Gemini returned an empty response.");
          }
          return text;
        } catch (error) {
          const status = statusOf(error);
          if (status === undefined || !RETRYABLE_STATUSES.has(status)) {
            throw error;
          }
          if (attempt >= RETRY_DELAYS_MS.length) {
            throw new ModelBusyError({ cause: error });
          }
          await sleep(RETRY_DELAYS_MS[attempt]);
        }
      }
    },
  };
}

export function createGeminiClientFromEnv(): ModelClient {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.EXTRACTION_MODEL;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set.");
  }
  if (!model) {
    throw new Error("EXTRACTION_MODEL is not set.");
  }

  return createGeminiClient({ apiKey, model });
}