import type { EntryKind, SearchDocument, SearchEntry, SearchIndex, SearchScope } from "./types";

const HTTP_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS", "TRACE"]);

const WEIGHTS: Record<EntryKind, number> = {
  parameter: 1,
  request: 0.95,
  schema: 0.9,
  section: 0.8,
  response: 0.8,
  error: 0.3,
};

interface PreparedText {
  text: string;
  expanded: string;
  words: string[];
}

interface PreparedEntry {
  entry: SearchEntry;
  name: PreparedText;
  text: PreparedText;
  label: PreparedText;
}

interface PreparedDocument {
  doc: SearchDocument;
  title: PreparedText;
  description: PreparedText;
  tags: PreparedText[];
  operation: PreparedText;
  path: PreparedText;
  entries: PreparedEntry[];
}

export interface PreparedIndex {
  documents: PreparedDocument[];
}

export interface SearchResult {
  document: SearchDocument;
  score: number;
  url: string;
  snippet: string;
  label: string;
}

export function splitIdentifier(value: string): string {
  // Split camel-case identifiers only for matching individual query words.
  return value.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");
}

function wordsOf(value: string): string[] {
  return value.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [];
}

function prepare(value: string): PreparedText {
  const text = value.toLowerCase();
  const expanded = splitIdentifier(value).toLowerCase();
  return {
    text,
    expanded,
    words: [...new Set([...wordsOf(value), ...wordsOf(expanded)])],
  };
}

export function prepareIndex(index: SearchIndex): PreparedIndex {
  return {
    documents: index.documents.map((doc) => ({
      doc,
      title: prepare(doc.title),
      description: prepare(doc.description),
      tags: doc.category === "api" && doc.endpoint ? doc.endpoint.tags.map(prepare) : [],
      operation: prepare(doc.category === "api" && doc.endpoint ? doc.endpoint.operationId : ""),
      path: prepare(doc.category === "api" && doc.endpoint ? doc.endpoint.path : ""),
      entries: doc.entries.map((entry) => ({
        entry,
        name: prepare(entry.name),
        text: prepare(entry.text),
        label: prepare(entry.label),
      })),
    })),
  };
}

export function queryTerms(query: string): string[] {
  return [...new Set(
    query
      .trim()
      .split(/\s+/)
      .map((term) => term.replace(/^["'`]+|["'`]+$/g, ""))
      .filter(Boolean),
  )];
}

function matchText(field: PreparedText, term: string): number {
  if (!field.text) return 0;
  if (field.text === term) return 4;
  if (field.words.includes(term)) return 3;

  // A path or compound identifier must match as a whole phrase or through all
  // of its component words.
  const parts = wordsOf(term);
  if (parts.length === 0) return 0;
  if (parts.length === 1) {
    const part = parts[0];
    if (field.words.includes(part)) return 3;
    if (field.words.some((word) => word.startsWith(part))) return 2;
    if (part.length >= 4 && part.endsWith("s")) {
      const singular = part.slice(0, -1);
      if (field.words.includes(singular)) return 2;
    }
    if (part.length >= 3 && (field.text.includes(part) || field.expanded.includes(part))) return 1;
    return 0;
  }

  if (normalizePath(field.text).includes(normalizePath(term))) return 2.5;
  // Package names, paths, and dotted fields are single identifiers; matching
  // their separate words in unrelated places produces too many false results.
  if (term.includes("/") || term.includes(".")) return 0;
  let minimum = 3;
  for (const part of parts) {
    let score = 0;
    if (field.words.includes(part)) score = 3;
    else if (field.words.some((word) => word.startsWith(part))) score = 2;
    else if (part.length >= 3 && field.expanded.includes(part)) score = 1;
    minimum = Math.min(minimum, score);
    if (minimum === 0) return 0;
  }
  return minimum * 0.7;
}

function normalizePath(value: string): string {
  // Treat the path notation rendered by the API theme (:id) and OpenAPI ({id}) alike.
  return value
    .toLowerCase()
    .replace(/:([\p{L}_][\p{L}\p{N}_]*)/gu, "{$1}")
    .replace(/\/+$/, "");
}

function parseQuery(query: string): { terms: string[]; method: string | null; strictMethod: boolean } {
  const terms = queryTerms(query);
  const first = terms[0]?.toUpperCase() ?? "";
  if (HTTP_METHODS.has(first)) {
    if (terms.length === 1) return { terms: [], method: first, strictMethod: false };
    if (terms[1]?.startsWith("/")) {
      return { terms: terms.slice(1), method: first, strictMethod: true };
    }
  }
  return { terms, method: null, strictMethod: false };
}

export function highlightTerms(query: string): string[] {
  const parsed = parseQuery(query);
  const terms = new Set<string>();
  for (const term of parsed.terms) {
    terms.add(term.toLowerCase());
    for (const word of wordsOf(term)) if (word.length > 1) terms.add(word);
  }
  if (parsed.method) terms.add(parsed.method.toLowerCase());
  return [...terms].sort((a, b) => b.length - a.length);
}

function snippetAround(text: string, terms: string[]): string {
  const maxLength = 190;
  if (text.length <= maxLength) return text;
  const lower = text.toLowerCase();
  let position = -1;
  for (const term of terms) {
    const index = lower.indexOf(term.toLowerCase());
    if (index >= 0 && (position < 0 || index < position)) position = index;
  }
  let start = position < 0 ? 0 : Math.max(0, position - 55);
  if (start > 0) {
    const space = text.indexOf(" ", start);
    if (space >= 0 && space < position) start = space + 1;
  }
  let end = Math.min(text.length, start + maxLength);
  if (end < text.length) {
    const space = text.lastIndexOf(" ", end);
    if (space > start + 100) end = space;
  }
  return (start > 0 ? "…" : "") + text.slice(start, end).trim() + (end < text.length ? "…" : "");
}

function pathScore(path: string, term: string, preparedPath: PreparedText): number {
  const normalizedPath = normalizePath(path);
  let normalizedTerm = normalizePath(term);
  // Allow a full URL to be pasted into search.
  if (normalizedTerm.startsWith("https://") || normalizedTerm.startsWith("http://")) {
    try {
      normalizedTerm = normalizePath(new URL(term).pathname);
    } catch {
      return 0;
    }
  }
  if (normalizedPath === normalizedTerm) return 120;
  if (normalizedTerm.startsWith("/") && normalizedPath.startsWith(normalizedTerm)) return 85;
  if (normalizedPath.includes(normalizedTerm)) return 70;
  return matchText(preparedPath, term) * 20;
}

export interface SearchOutput {
  results: SearchResult[];
  counts: Record<SearchScope, number>;
}

export function search(index: PreparedIndex, query: string, scope: SearchScope = "all"): SearchOutput {
  const parsed = parseQuery(query);
  const terms = parsed.terms.map((term) => term.toLowerCase());
  const phrase = terms.join(" ");
  if (!terms.length && !parsed.method) {
    return { results: [], counts: { all: 0, api: 0, guides: 0 } };
  }

  const all: SearchResult[] = [];
  for (const prepared of index.documents) {
    const { doc } = prepared;
    const endpoint = doc.category === "api" ? doc.endpoint : null;

    if (parsed.method) {
      if (parsed.strictMethod && endpoint?.method !== parsed.method) continue;
      if (!parsed.strictMethod) {
        if (endpoint?.method === parsed.method) {
          all.push({
            document: doc,
            score: 100,
            url: doc.url,
            snippet: doc.description || doc.title,
            label: "",
          });
        } else if (!endpoint) {
          // A method on its own can also be a topic discussed in the guides.
          const method = parsed.method.toLowerCase();
          const entry = prepared.entries.find((item) => item.text.words.includes(method));
          if (entry) {
            all.push({
              document: doc,
              score: 10,
              url: doc.url + entry.entry.anchor,
              snippet: snippetAround(entry.entry.text, [method]),
              label: entry.entry.name ? entry.entry.label : "",
            });
          }
        }
        continue;
      }
    }

    let total = 0;
    let matchedAll = true;
    const entryScores = new Array<number>(prepared.entries.length).fill(0);
    const entryMatches = new Array<number>(prepared.entries.length).fill(0);

    for (const term of terms) {
      let best = Math.max(
        matchText(prepared.title, term) * 22,
        matchText(prepared.description, term) * 10,
        matchText(prepared.operation, term) * 18,
        ...prepared.tags.map((tag) => matchText(tag, term) * 20),
        endpoint ? pathScore(endpoint.path, term, prepared.path) : 0,
      );

      prepared.entries.forEach((entry, i) => {
        const weight = WEIGHTS[entry.entry.kind];
        const leaf = entry.entry.name.split(".").pop()?.toLowerCase() ?? "";
        let score = 0;
        if (entry.entry.kind !== "section" && entry.name.text) {
          if (entry.name.text === term || leaf === term) score = 75;
          else score = matchText(entry.name, term) * 12;
        } else if (entry.name.text) {
          score = matchText(entry.name, term) * 16;
        }
        score = Math.max(score, matchText(entry.text, term) * 6);
        score *= weight;
        if (score > 0) {
          entryScores[i] += score;
          entryMatches[i] += 1;
        }
        best = Math.max(best, score);
      });

      if (best === 0) {
        matchedAll = false;
        break;
      }
      total += best;
    }
    if (!matchedAll) continue;

    if (phrase) {
      if (prepared.title.text === phrase) total += 250;
      else if (prepared.title.text.startsWith(phrase)) total += 60;
      if (prepared.tags.some((tag) => tag.text === phrase)) total += 120;
      if (endpoint && normalizePath(endpoint.path) === normalizePath(phrase)) total += 400;
    }

    let bestIndex = -1;
    let bestEntryScore = 0;
    let bestIsField = false;
    prepared.entries.forEach((entry, i) => {
      const value = entryScores[i] + (entryMatches[i] === terms.length ? 8 : 0);
      if (entryScores[i] > 0 && value > bestEntryScore) {
        bestIndex = i;
        bestEntryScore = value;
        bestIsField = entry.entry.kind !== "section" || Boolean(entry.entry.name);
      }
    });

    const titleOrPathMatch =
      terms.every((term) =>
        matchText(prepared.title, term) >= 2 ||
        (endpoint !== null && (pathScore(endpoint.path, term, prepared.path) >= 40 ||
          prepared.tags.some((tag) => matchText(tag, term) >= 3))),
      );

    let selected = bestIndex >= 0 ? prepared.entries[bestIndex].entry : null;
    const exactField =
      selected !== null &&
      selected.kind !== "section" &&
      terms.some((term) => {
        const name = selected?.name.toLowerCase() ?? "";
        return name === term || name.split(".").pop() === term;
      });
    const exactEndpoint = endpoint !== null && normalizePath(endpoint.path) === normalizePath(phrase);

    if (titleOrPathMatch && (!exactField || exactEndpoint)) {
      selected = null;
    } else if (selected) {
      if (entryMatches[bestIndex] === terms.length) total += 12;
    }

    let snippet = doc.description;
    if (selected) {
      snippet = snippetAround(selected.text || selected.label, [...terms, ...terms.flatMap(wordsOf)]);
    } else if (!snippet) {
      snippet = snippetAround(doc.entries.find((entry) => entry.text)?.text ?? "", terms);
    }
    // If the description contains the query and the selected entry is weak,
    // prefer the description.
    if (
      selected &&
      !titleOrPathMatch &&
      terms.every((term) => matchText(prepared.description, term) >= 3) &&
      bestEntryScore < 50
    ) {
      selected = null;
      snippet = snippetAround(doc.description, terms);
    }

    let label = "";
    if (selected && bestIsField) {
      label = doc.category === "api" || selected.name ? selected.label : "";
    }
    all.push({
      document: doc,
      score: total,
      url: doc.url + (selected?.anchor ?? ""),
      snippet,
      label,
    });
  }

  all.sort(
    (a, b) =>
      b.score - a.score ||
      a.document.title.localeCompare(b.document.title) ||
      a.document.url.localeCompare(b.document.url),
  );
  const api = all.filter((result) => result.document.category === "api").length;
  return {
    results: scope === "all" ? all : all.filter((result) => result.document.category === scope),
    counts: { all: all.length, api, guides: all.length - api },
  };
}
