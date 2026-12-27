import assert from "node:assert/strict";

const names = ["OPENAI_API_KEY", "GOOGLE_AI_API_KEY", "GEMINI_API_KEY", "ANTHROPIC_API_KEY", "LLM_PROXY_API_KEY", "ADMIN_EMAILS"];
const original = names.map((name) => process.env[name]);

try {
  for (const name of names) delete process.env[name];
  process.env.ADMIN_EMAILS = "admin@example.invalid";
  const { getModelsForUser, resolveUserModel } = await import("../lib/ai/models");
  const regular = "learner@example.invalid";
  const admin = "admin@example.invalid";

  assert.deepEqual(getModelsForUser(regular), []);
  assert.equal(resolveUserModel("claude-sonnet-4-6", regular), undefined);

  process.env.OPENAI_API_KEY = "test-only-not-a-real-key";
  assert.deepEqual(new Set(getModelsForUser(regular).map((model) => model.provider)), new Set(["openai"]));
  assert.equal(resolveUserModel("claude-sonnet-4-6", regular), "gpt-4o-mini",
    "A saved Claude preference must fall back to configured OpenAI");
  assert.equal(resolveUserModel("gpt-4o", regular), "gpt-4o");
  assert.equal(resolveUserModel("unknown-model", admin), "gpt-4o-mini");

  process.env.LLM_PROXY_API_KEY = "test-only-not-a-real-key";
  assert.equal(resolveUserModel("claude-sonnet-5-6", regular), "claude-sonnet-5-6");
  assert(!getModelsForUser(regular).some((model) => model.id === "claude-opus-4-6"));
  assert(getModelsForUser(admin).some((model) => model.id === "claude-opus-4-6"));

  delete process.env.OPENAI_API_KEY;
  assert.equal(resolveUserModel("gpt-4o-mini", regular), "claude-sonnet-5-6");
  delete process.env.LLM_PROXY_API_KEY;
  process.env.GOOGLE_AI_API_KEY = "test-only-not-a-real-key";
  assert.equal(getModelsForUser(admin).every((model) => model.provider === "google"), true);
  assert.equal(getModelsForUser(regular).every((model) => model.provider === "google"), true);
  assert.equal(resolveUserModel(undefined, regular), "gemini-3.5-flash-lite");
  assert.equal(resolveUserModel("claude-sonnet-4-6", regular), "gemini-3.5-flash-lite");
  assert.equal(resolveUserModel("gemini-3.5-flash", regular), "gemini-3.5-flash");

  process.env.OPENAI_API_KEY = "test-only-not-a-real-key";
  process.env.ANTHROPIC_API_KEY = "test-only-not-a-real-key";
  assert.equal(resolveUserModel(undefined, regular), "gemini-3.5-flash-lite",
    "Gemini remains the default with all providers configured");
  assert.equal(resolveUserModel("claude-sonnet-5-6", regular), "claude-sonnet-5-6");
  delete process.env.GOOGLE_AI_API_KEY;
  process.env.GEMINI_API_KEY = "test-only-not-a-real-key";
  assert.equal(resolveUserModel(undefined, regular), "gemini-3.5-flash-lite",
    "The GEMINI_API_KEY alias is supported");

  console.log("AI provider availability and model fallback checks passed");
} finally {
  names.forEach((name, index) => {
    const value = original[index];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  });
}
