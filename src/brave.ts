import type { BraveCandidate } from "./types.js";

interface BraveWebResult {
  title?: string;
  url?: string;
  description?: string;
  extra_snippets?: string[];
}

interface BraveResponse {
  web?: { results?: BraveWebResult[] };
}

export async function searchBrave(
  query: string,
  apiKey: string | undefined,
  limit = 8,
  fetcher: typeof fetch = fetch,
): Promise<BraveCandidate[]> {
  if (!apiKey) {
    throw new Error("BRAVE_API_KEY is required in --mode brave. See .env.example.");
  }

  const endpoint = new URL("https://api.search.brave.com/res/v1/web/search");
  endpoint.searchParams.set("q", query);
  endpoint.searchParams.set("count", String(Math.min(Math.max(limit, 1), 20)));
  endpoint.searchParams.set("country", "us");
  endpoint.searchParams.set("search_lang", "en");

  const response = await fetcher(endpoint, {
    headers: {
      Accept: "application/json",
      "X-Subscription-Token": apiKey,
    },
  });
  if (!response.ok) {
    throw new Error(`Brave Search failed with HTTP ${response.status}.`);
  }

  const payload = (await response.json()) as BraveResponse;
  return (payload.web?.results ?? []).map((result) => {
    const evidence = [result.description ?? "", ...(result.extra_snippets ?? [])]
      .filter((snippet) => /pepperoni/i.test(snippet) || /jalape(?:n|ñ)o/i.test(snippet));
    return {
      title: result.title ?? "Untitled result",
      url: result.url ?? "",
      description: result.description ?? "",
      evidence,
    };
  });
}
