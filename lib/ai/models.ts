import { createProviderRegistry } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { DEFAULT_AI_MODEL } from "../constants";

const google = createGoogleGenerativeAI({
  apiKey: process.env.GOOGLE_AI_API_KEY || process.env.GEMINI_API_KEY,
});

const openai = createOpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const anthropic = createAnthropic({
  baseURL: process.env.ANTHROPIC_BASE_URL || process.env.LLM_PROXY_URL,
  apiKey: process.env.ANTHROPIC_API_KEY || process.env.LLM_PROXY_API_KEY,
});

const registry = createProviderRegistry({ google, openai, anthropic });

export const AVAILABLE_MODELS: {
  id: string;
  label: string;
  provider: string;
}[] = [
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite", provider: "google" },
  { id: "gemini-3.5-flash", label: "Gemini 3.5 Flash", provider: "google" },
  { id: "gpt-4o-mini", label: "GPT-4o Mini", provider: "openai" },
  { id: "gpt-4o", label: "GPT-4o", provider: "openai" },
  {
    id: "claude-sonnet-5-6",
    label: "Claude Sonnet 5.6",
    provider: "anthropic",
  },
  { id: "claude-opus-4-6", label: "Claude Opus 4.6", provider: "anthropic" },
];

/** Models available to regular (non-admin) users in the chat UI. */
export const CHAT_AVAILABLE_MODELS = AVAILABLE_MODELS.filter(
  (m) => m.provider === "google" || m.provider === "openai" || m.id === "claude-sonnet-5-6",
);

function isProviderConfigured(provider: string): boolean {
  switch (provider) {
    case "openai": return Boolean(process.env.OPENAI_API_KEY?.trim());
    case "google": return Boolean((process.env.GOOGLE_AI_API_KEY || process.env.GEMINI_API_KEY)?.trim());
    case "anthropic": return Boolean((process.env.ANTHROPIC_API_KEY || process.env.LLM_PROXY_API_KEY)?.trim());
    default: return false;
  }
}

/** Comma-separated list of admin emails loaded from env. */
const ADMIN_EMAILS: string[] = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.toLowerCase());
}

/** Returns the model list appropriate for the given user email. */
export function getModelsForUser(email: string | null | undefined) {
  const models = isAdminEmail(email) ? AVAILABLE_MODELS : CHAT_AVAILABLE_MODELS;
  return models.filter((model) => isProviderConfigured(model.provider));
}

/** Old saved preferences must not route requests to an unconfigured provider. */
export function resolveUserModel(
  requested: string | null | undefined,
  email: string | null | undefined,
): string | undefined {
  const models = getModelsForUser(email);
  return (models.find((model) => model.id === requested)
    ?? models.find((model) => model.id === DEFAULT_AI_MODEL)
    ?? models[0])?.id;
}

export function getModel(id: string) {
  const model = AVAILABLE_MODELS.find((m) => m.id === id);
  if (!model) throw new Error("Unsupported AI model");
  const resolved = model.provider + ":" + id;
  return registry.languageModel(
    resolved as Parameters<typeof registry.languageModel>[0],
  );
}
