
import type { EntryKind, SearchDocument, SearchEntry, SearchIndex } from "./types";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const kinds: readonly EntryKind[] = ["section", "parameter", "request", "response", "error", "schema"];

function isEntry(value: unknown): value is SearchEntry {
  return (
    isObject(value) &&
    kinds.some((kind) => kind === value.kind) &&
    typeof value.label === "string" &&
    typeof value.name === "string" &&
    typeof value.text === "string" &&
    typeof value.anchor === "string"
  );
}

function isDocument(value: unknown): value is SearchDocument {
  if (
    !isObject(value) ||
    typeof value.url !== "string" ||
    typeof value.title !== "string" ||
    typeof value.description !== "string" ||
    !Array.isArray(value.entries) ||
    !value.entries.every(isEntry)
  ) return false;
  if (value.category === "guides") return true;
  if (value.category !== "api") return false;
  if (value.endpoint === null) return true;
  const endpoint = value.endpoint;
  return (
    isObject(endpoint) &&
    typeof endpoint.method === "string" &&
    typeof endpoint.path === "string" &&
    typeof endpoint.operationId === "string" &&
    Array.isArray(endpoint.tags) &&
    endpoint.tags.every((tag) => typeof tag === "string")
  );
}

export async function loadSearchIndex(baseUrl: string): Promise<SearchIndex> {
  const response = await fetch(baseUrl + "search-index.json", { cache: "no-cache" });
  if (!response.ok) throw new Error("Search index request failed with status " + response.status);
  const data: unknown = await response.json();
  if (!isObject(data) || !Array.isArray(data.documents) || !data.documents.every(isDocument)) {
    throw new Error("Search index has an invalid format.");
  }
  return { documents: data.documents };
}
