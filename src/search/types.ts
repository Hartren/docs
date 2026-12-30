export type SearchCategory = "api" | "guides";
export type SearchScope = "all" | SearchCategory;

export type EntryKind = "section" | "parameter" | "request" | "response" | "error" | "schema";

export interface SearchEntry {
  kind: EntryKind;
  label: string;
  name: string;
  text: string;
  anchor: string;
}

export interface Endpoint {
  method: string;
  path: string;
  operationId: string;
  tags: string[];
}

interface DocumentBase {
  url: string;
  title: string;
  description: string;
  entries: SearchEntry[];
}

export type SearchDocument =
  | (DocumentBase & { category: "guides" })
  | (DocumentBase & { category: "api"; endpoint: Endpoint | null });

export interface SearchIndex {
  documents: SearchDocument[];
}
