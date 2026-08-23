import { afterEach, describe, expect, it, vi } from "vitest";
import { searchTavily } from "@/lib/tavily";

const originalApiKey = process.env.TAVILY_API_KEY;

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalApiKey === undefined) delete process.env.TAVILY_API_KEY;
  else process.env.TAVILY_API_KEY = originalApiKey;
});

describe("Tavily source discovery", () => {
  it("searches an official domain and returns usable page metadata", async () => {
    process.env.TAVILY_API_KEY = "test-key";
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      results: [{ title: "Admissions", url: "https://example.edu/admissions", content: "Application deadlines and requirements.", score: 0.91 }],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(searchTavily("Example University admissions", { includeDomains: ["example.edu"], maxResults: 4 })).resolves.toEqual([
      { title: "Admissions", url: "https://example.edu/admissions", content: "Application deadlines and requirements.", score: 0.91 },
    ]);
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(JSON.parse(String(request.body))).toMatchObject({
      include_domains: ["example.edu"],
      search_depth: "basic",
      max_results: 4,
    });
  });

  it("requires server-side Tavily configuration", async () => {
    delete process.env.TAVILY_API_KEY;
    await expect(searchTavily("Example University admissions")).rejects.toThrow("TAVILY_API_KEY");
  });
});
