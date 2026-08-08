import type { DocumentSchema } from "@/domain/schema";

export interface AIProvider {
  generateDocument(prompt: string): Promise<DocumentSchema>;
  editDocument(document: DocumentSchema, instruction: string): Promise<DocumentSchema>;
}

export function makeProvider(): AIProvider {
  const provider = process.env.AI_PROVIDER ?? "openrouter";
  if (provider === "openrouter") {
    // lazy require to avoid bundling issues
    const { OpenRouterProvider } = require("./openrouter");
    return new OpenRouterProvider();
  }
  throw new Error(`Unknown AI_PROVIDER: ${provider}`);
}
