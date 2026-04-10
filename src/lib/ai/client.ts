import Anthropic from "@anthropic-ai/sdk";

// Singleton Anthropic client
export const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

// Always use this model
export const AI_MODEL = "claude-sonnet-4-6" as const;
