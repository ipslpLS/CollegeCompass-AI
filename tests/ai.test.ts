import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { generateValidatedJson } from "@/lib/ai";

const originalApiKey = process.env.FEATHERLESS_API_KEY;
const originalModel = process.env.FEATHERLESS_MODEL_DEFAULT;

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalApiKey === undefined) delete process.env.FEATHERLESS_API_KEY;
  else process.env.FEATHERLESS_API_KEY = originalApiKey;
  if (originalModel === undefined) delete process.env.FEATHERLESS_MODEL_DEFAULT;
  else process.env.FEATHERLESS_MODEL_DEFAULT = originalModel;
});

describe("generateValidatedJson", () => {
  it("uses Featherless JSON mode and disables Qwen thinking", async () => {
    process.env.FEATHERLESS_API_KEY = "test-key";
    process.env.FEATHERLESS_MODEL_DEFAULT = "test-model";
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      model: "test-model",
      choices: [{ message: { content: '{"answer":"OK"}' } }],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await generateValidatedJson({
      action: "question",
      schema: z.object({ answer: z.string() }),
      system: "Return JSON.",
      prompt: "Test prompt",
    });

    expect(result.data).toEqual({ answer: "OK" });
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const body = JSON.parse(String(request.body));
    expect(body).toMatchObject({
      response_format: { type: "json_object" },
      chat_template_kwargs: { enable_thinking: false },
    });
    expect(body.messages[0].content).toContain('"answer":"string"');
  });

  it("returns a safe error when Featherless has no visible completion", async () => {
    process.env.FEATHERLESS_API_KEY = "test-key";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { reasoning: "hidden" } }] }), { status: 200 })));

    await expect(generateValidatedJson({
      action: "question",
      schema: z.object({ answer: z.string() }),
      system: "Return JSON.",
      prompt: "Test prompt",
    })).rejects.toMatchObject({
      name: "AIProviderError",
      message: "The AI service returned no usable result. Please try again.",
    });
  });
});
