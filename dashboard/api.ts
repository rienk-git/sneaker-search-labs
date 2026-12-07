import { createParser } from "eventsource-parser";
import type { SearchRequest } from "../src/search.js";
import type { SearchRecord, SearchResult } from "../src/persistence.js";

export type HistoryRecord = Omit<SearchRecord, "status"> & {
  status: SearchRecord["status"] | "unknown";
};
export type SearchEvent =
  | { event: "started"; id: string }
  | { event: "progress"; id: string; kind: "activity"; message: string }
  | { event: "progress"; id: string; kind: "reasoning"; delta: string }
  | { event: "completed"; id: string; result: SearchResult }
  | { event: "failed"; id: string; error: string };

export async function getFeatures(): Promise<{
  localLlmEnabled: boolean;
  openaiEnabled: boolean;
}> {
  const response = await fetch("/api/features");
  if (!response.ok) throw new Error("Could not load search settings");
  return response.json();
}

export async function getHistory(): Promise<HistoryRecord[]> {
  const response = await fetch("/api/searches");
  if (!response.ok)
    throw new Error(
      "Could not load search history. Check that the backend is running.",
    );
  const data = (await response.json()) as { searches: HistoryRecord[] };
  return data.searches;
}

export async function deleteSearch(id: string): Promise<void> {
  const response = await fetch(`/api/searches/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!response.ok)
    throw new Error(
      response.status === 409
        ? "That search is still running. Refresh and try again later."
        : "Could not remove the search. Please retry.",
    );
}

export async function clearSearches(): Promise<{
  deleted: number;
  active: number;
}> {
  const response = await fetch("/api/searches", { method: "DELETE" });
  if (!response.ok)
    throw new Error("Could not clear search history. Please retry.");
  return response.json();
}

export async function startSearch(
  criteria: SearchRequest,
  onEvent: (event: SearchEvent) => void,
): Promise<void> {
  let response: Response;
  try {
    response = await fetch("/api/searches", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify(criteria),
    });
  } catch {
    throw new Error(
      "Could not connect to the search. Check history before retrying; the search may have started.",
    );
  }
  if (response.status === 400 && criteria.provider === "local")
    throw new Error(
      "Could not start local analysis. Use an HTTPS product URL from a supported retailer and check that local mode is enabled.",
    );
  if (!response.ok || !response.body)
    throw new Error(
      "Could not start the search. Check that the backend is running and try again.",
    );
  let finished = false;
  const parser = createParser({
    onEvent(message) {
      if (
        message.event !== "started" &&
        message.event !== "progress" &&
        message.event !== "completed" &&
        message.event !== "failed"
      )
        return;
      const data = JSON.parse(message.data) as {
        id: string;
        result?: SearchResult;
        error?: string;
        kind?: "activity" | "reasoning";
        message?: string;
        delta?: string;
      };
      if (
        message.event === "progress" &&
        data.kind === "activity" &&
        typeof data.message === "string"
      ) {
        onEvent({
          event: "progress",
          id: data.id,
          kind: "activity",
          message: data.message,
        });
      } else if (
        message.event === "progress" &&
        data.kind === "reasoning" &&
        typeof data.delta === "string"
      ) {
        onEvent({
          event: "progress",
          id: data.id,
          kind: "reasoning",
          delta: data.delta,
        });
      } else if (message.event === "completed" && data.result) {
        finished = true;
        onEvent({ event: "completed", id: data.id, result: data.result });
      } else if (message.event === "failed") {
        finished = true;
        onEvent({
          event: "failed",
          id: data.id,
          error: data.error ?? "Search failed. Check history before retrying.",
        });
      } else if (message.event === "started")
        onEvent({ event: "started", id: data.id });
    },
  });
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      parser.feed(decoder.decode(value, { stream: true }));
    }
    parser.feed(decoder.decode());
  } catch {
    throw new Error(
      "The search connection was interrupted. Check history before retrying; the search may still be running.",
    );
  }
  if (!finished)
    throw new Error(
      "The connection ended before the search finished. Check history before retrying; the search may still be running.",
    );
}
