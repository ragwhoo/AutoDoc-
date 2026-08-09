import type { DocumentSchema } from "@/domain/schema";
import { GeminiProvider } from "./gemini";
import { OpenRouterProvider } from "./openrouter";

export interface AIProvider {
  generateDocument(prompt: string): Promise<DocumentSchema>;
  editDocument(document: DocumentSchema, instruction: string): Promise<DocumentSchema>;
  importDocument(text: string): Promise<DocumentSchema>;
}

export function makeProvider(): AIProvider {
  const provider = process.env.AI_PROVIDER ?? "gemini";
  switch (provider) {
    case "gemini":
      return new GeminiProvider();
    case "openrouter":
      return new OpenRouterProvider();
    default:
      throw new Error(`Unknown AI_PROVIDER: ${provider}`);
  }
}
