export class WebSearchError extends Error {
  constructor(message: string, public readonly status: 502 | 504 = 502) {
    super(message);
    this.name = "WebSearchError";
  }
}

type TavilySearchResponse = {
  results?: Array<{
    title?: unknown;
    url?: unknown;
    content?: unknown;
    score?: unknown;
  }>;
};

export type WebSearchResult = {
  title: string;
  url: string;
  content: string;
  score: number | null;
};

export async function searchTavily(query: string, options?: { includeDomains?: string[]; maxResults?: number }) {
  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) throw new Error("Tavily web search is not configured. Add TAVILY_API_KEY to your server environment.");

  let response: Response;
  try {
    response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        query,
        // Tavily basic search costs one credit while still returning a useful
        // source snippet. We keep the result set small and only use it to
        // discover an official page that the student explicitly selects.
        search_depth: "basic",
        max_results: options?.maxResults ?? 5,
        include_domains: options?.includeDomains,
        include_raw_content: false,
        include_answer: false,
      }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") throw new WebSearchError("Web search took too long. Please try again.", 504);
    throw new WebSearchError("Web search is temporarily unavailable. Please try again.");
  }
  if (!response.ok) throw new WebSearchError("Web search could not complete this request. Please try again.");

  let payload: TavilySearchResponse;
  try {
    payload = await response.json() as TavilySearchResponse;
  } catch {
    throw new WebSearchError("Web search returned an unreadable response. Please try again.");
  }

  return (payload.results ?? []).flatMap((item): WebSearchResult[] => {
    if (typeof item.title !== "string" || typeof item.url !== "string" || typeof item.content !== "string") return [];
    return [{ title: item.title, url: item.url, content: item.content, score: typeof item.score === "number" ? item.score : null }];
  });
}
