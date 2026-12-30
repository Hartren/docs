import fs from "node:fs/promises";
import path from "node:path";
import { inflateSync } from "node:zlib";
import { load } from "cheerio";
import type { LoadContext, Plugin, PluginOptions } from "@docusaurus/types";
import type { DocMetadata } from "@docusaurus/plugin-content-docs";
import type { Endpoint, EntryKind, SearchDocument, SearchEntry, SearchIndex } from "../../src/search/types";

export interface SearchPluginOptions extends PluginOptions {
  openApiSpec: string;
  apiDocDirectory: string;
}

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
const object = (value: unknown): JsonObject => (isObject(value) ? value : {});
const string = (value: unknown): string => (typeof value === "string" ? value : "");
const array = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const clean = (value: string): string =>
  value.replaceAll("\u200b", "").split(/\s+/).filter(Boolean).join(" ");

interface HtmlNode {
  type: string;
  name?: string;
  data?: string;
  children?: HtmlNode[];
  attribs?: Record<string, string>;
}

const BLOCK_ELEMENTS = new Set([
  "address", "article", "aside", "blockquote", "br", "dd", "details", "dialog",
  "div", "dl", "dt", "figcaption", "figure", "footer", "h1", "h2", "h3", "h4",
  "h5", "h6", "header", "hr", "li", "main", "ol", "p", "pre", "section",
  "summary", "table", "tbody", "td", "th", "thead", "tr", "ul",
]);
const HEADINGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);

function textOf(node: HtmlNode): string {
  if (node.type === "text") return node.data ?? "";
  const content = (node.children ?? []).map(textOf).join("");
  return node.name && BLOCK_ELEMENTS.has(node.name) ? " " + content + " " : content;
}

function extractSections($: ReturnType<typeof load>, title: string): SearchEntry[] {
  const root = $("article .theme-doc-markdown").first();
  if (!root.length) {
    throw new Error("Cannot index documentation page without article content: " + title);
  }
  root.find("script, style, svg, button, .hash-link, .theme-doc-toc-mobile, nav").remove();

  const sections: SearchEntry[] = [];
  let current: SearchEntry = { kind: "section", label: title, name: "", text: "", anchor: "" };
  sections.push(current);

  function visit(node: HtmlNode): void {
    const id = node.attribs?.id;
    if (node.name && HEADINGS.has(node.name) && id) {
      current = {
        kind: "section",
        label: clean(textOf(node)),
        name: clean(textOf(node)),
        text: "",
        anchor: "#" + id,
      };
      sections.push(current);
      return;
    }
    if (node.type === "text") {
      current.text += node.data ?? "";
      return;
    }
    const block = Boolean(node.name && BLOCK_ELEMENTS.has(node.name));
    if (block) current.text += " ";
    for (const child of node.children ?? []) visit(child);
    if (block) current.text += " ";
  }

  const element: HtmlNode | undefined = root.get(0);
  if (element) visit(element);
  return sections
    .map((section) => ({ ...section, text: clean(section.text) }))
    .filter((section) => section.text || section.name);
}

const HTTP_METHODS = new Set(["get", "put", "post", "delete", "options", "head", "patch", "trace"]);

function schemaType(schema: JsonObject): string {
  if (Array.isArray(schema.type)) return schema.type.map(String).join(" | ");
  return string(schema.type);
}

function createApiExtractor(spec: JsonObject) {
  function resolve(value: unknown): { value: JsonObject; name: string; ref: string } {
    let current = object(value);
    let name = "";
    let ref = "";
    const seen = new Set<string>();
    while (typeof current.$ref === "string") {
      ref = current.$ref;
      if (seen.has(ref)) break;
      seen.add(ref);
      if (!ref.startsWith("#/")) throw new Error("Unsupported external OpenAPI reference: " + ref);
      const parts = ref
        .slice(2)
        .split("/")
        .map((part) => part.replace(/~1/g, "/").replace(/~0/g, "~"));
      let target: unknown = spec;
      for (const part of parts) target = object(target)[part];
      if (!isObject(target)) throw new Error("Unresolved OpenAPI reference: " + ref);
      name = parts[parts.length - 1] ?? "";
      current = target;
    }
    return { value: current, name, ref };
  }

  return function extract(frontMatter: unknown, ids: Set<string>): { endpoint: Endpoint; entries: SearchEntry[] } {
    let metadata: JsonObject;
    if (typeof frontMatter === "string") {
      const decoded: unknown = JSON.parse(inflateSync(Buffer.from(frontMatter, "base64")).toString("utf8"));
      metadata = object(decoded);
    } else {
      metadata = object(frontMatter);
    }
    const apiPath = string(metadata.path);
    const method = string(metadata.method).toLowerCase();
    if (!apiPath || !HTTP_METHODS.has(method)) {
      throw new Error("Generated API documentation is missing its HTTP method or path.");
    }
    const pathItem = resolve(object(spec.paths)[apiPath]).value;
    const operation = resolve(pathItem[method]).value;
    if (!Object.keys(operation).length) {
      throw new Error("OpenAPI operation not found: " + method.toUpperCase() + " " + apiPath);
    }
    const endpoint: Endpoint = {
      method: method.toUpperCase(),
      path: apiPath,
      operationId: string(operation.operationId),
      tags: array(operation.tags).filter((tag): tag is string => typeof tag === "string"),
    };

    const entries: SearchEntry[] = [];
    const seenEntries = new Set<string>();
    const existingAnchor = (candidates: string[], fallback: string): string => {
      for (const candidate of candidates) if (ids.has(candidate)) return "#" + candidate;
      const fallbackId = fallback.startsWith("#") ? fallback.slice(1) : fallback;
      return ids.has(fallbackId) ? "#" + fallbackId : "";
    };
    function add(entry: SearchEntry): void {
      const cleaned = { ...entry, text: clean(entry.text) };
      const key = JSON.stringify([cleaned.kind, cleaned.name, cleaned.text]);
      if (seenEntries.has(key)) return;
      seenEntries.add(key);
      entries.push(cleaned);
    }

    function walkSchema(
      raw: unknown,
      context: {
        kind: EntryKind;
        label: string;
        name: string;
        prefix: string;
        fallback: string;
        continuation?: boolean;
      },
      branch: Set<string>,
      example?: unknown,
    ): void {
      const resolved = resolve(raw);
      const schema = resolved.value;
      const { kind, label, name, prefix, fallback } = context;
      const anchor = existingAnchor([prefix + name], fallback);

      if (resolved.ref && branch.has(resolved.ref)) return;
      const nextBranch = new Set(branch);
      if (resolved.ref) nextBranch.add(resolved.ref);

      let type = schemaType(schema);
      if (type === "array") {
        const item = resolve(schema.items);
        type = (item.name || schemaType(item.value) || "object") + "[]";
      }
      const enumValues = array(schema.enum)
        .filter((v) => ["string", "number", "boolean"].includes(typeof v))
        .map(String);

      const description = string(schema.description);

      if ((name || resolved.name || string(schema.title)) && (!context.continuation || resolved.name || description || enumValues.length)) {
        const details = [
          name ? name + (type ? " (" + type + (schema.nullable === true ? ", nullable" : "") + ")" : "") : resolved.name || string(schema.title),
          resolved.name && name ? "Schema: " + resolved.name : "",
          description,
          enumValues.length ? "Values: " + enumValues.join(", ") : "",
        ];
        add({
          kind,
          label,
          name: name || resolved.name || string(schema.title),
          text: details.filter(Boolean).join(". "),
          anchor,
        });
      }

      const properties = Object.entries(object(schema.properties));
      for (const [property, child] of properties) {
        walkSchema(
          child,
          {
            kind,
            label,
            name: name ? name + "." + property : property,
            prefix,
            fallback: anchor || fallback,
          },
          nextBranch,
          object(example)[property],
        );
      }

      if (schema.items !== undefined) {
        const itemResolved = resolve(schema.items);
        const firstExample = Array.isArray(example) ? example[0] : undefined;
        // Preserve the property path for array items, matching generated field anchors.
        walkSchema(
          schema.items,
          { kind, label, name, prefix, fallback: anchor || fallback, continuation: true },
          itemResolved.ref && itemResolved.ref === resolved.ref ? new Set(nextBranch) : nextBranch,
          firstExample,
        );
      }

      for (const key of ["allOf", "oneOf", "anyOf"]) {
        for (const child of array(schema[key])) {
          walkSchema(child, { kind, label, name, prefix, fallback: anchor || fallback, continuation: true }, nextBranch, example);
        }
      }
      if (isObject(schema.additionalProperties)) {
        walkSchema(
          schema.additionalProperties,
          { kind, label, name, prefix, fallback: anchor || fallback, continuation: true },
          nextBranch,
        );
      }

      // Some operations describe a generic object only through its example.
      // Read the example's field names without storing its values.
      const hasStructure =
        properties.length > 0 ||
        schema.items !== undefined ||
        ["allOf", "oneOf", "anyOf"].some((key) => array(schema[key]).length > 0) ||
        isObject(schema.additionalProperties);
      if (!hasStructure && (type === "object" || (!type && Array.isArray(example)))) {
        walkExample(example, context, anchor || fallback);
      }
    }

    function walkExample(
      example: unknown,
      context: { kind: EntryKind; label: string; name: string; prefix: string; fallback: string },
      fallback: string,
    ): void {
      if (Array.isArray(example)) {
        for (const item of example) walkExample(item, context, fallback);
        return;
      }
      if (!isObject(example)) return;
      for (const [property, value] of Object.entries(example)) {
        const name = context.name ? context.name + "." + property : property;
        const type = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
        add({
          kind: context.kind,
          label: context.label + " example",
          name,
          text: name + " (" + type + ")",
          anchor: existingAnchor([context.prefix + name], fallback),
        });
        walkExample(value, { ...context, name }, fallback);
      }
    }

    // Operation-level parameters override path-level parameters with the same name and location.
    const parameters = new Map<string, JsonObject>();
    for (const raw of [...array(pathItem.parameters), ...array(operation.parameters)]) {
      const parameter = resolve(raw).value;
      parameters.set(string(parameter.in) + ":" + string(parameter.name), parameter);
    }
    for (const parameter of parameters.values()) {
      const name = string(parameter.name);
      const location = string(parameter.in);
      const schema = resolve(parameter.schema).value;
      const type = schemaType(schema);
      const enums = array(schema.enum).filter((v) => ["string", "number", "boolean"].includes(typeof v));
      add({
        kind: "parameter",
        label: location ? location[0].toUpperCase() + location.slice(1) + " parameter" : "Parameter",
        name,
        text: [
          name + (type ? " (" + type + ")" : ""),
          parameter.required === true ? "Required" : "Optional",
          string(parameter.description),
          enums.length ? "Values: " + enums.join(", ") : "",
        ].filter(Boolean).join(". "),
        anchor: existingAnchor(["param-" + location + "-" + name], "request"),
      });
      if (schema.properties || schema.items) {
        walkSchema(parameter.schema, {
          kind: "parameter",
          label: "Parameter",
          name,
          prefix: "",
          fallback: "request",
        }, new Set());
      }
    }

    const request = resolve(operation.requestBody).value;
    for (const rawMedia of Object.values(object(request.content))) {
      const media = object(rawMedia);
      walkSchema(
        media.schema,
        { kind: "request", label: "Request body", name: "", prefix: "request-", fallback: "request" },
        new Set(),
        media.example,
      );
      if (string(request.description)) {
        add({
          kind: "request",
          label: "Request body",
          name: "",
          text: string(request.description),
          anchor: existingAnchor([], "request"),
        });
      }
    }

    for (const [status, rawResponse] of Object.entries(object(operation.responses))) {
      const response = resolve(rawResponse).value;
      const kind: EntryKind = status.startsWith("4") || status.startsWith("5") ? "error" : "response";
      const label = "Response " + status;
      add({
        kind,
        label,
        name: status,
        text: status + " " + string(response.description),
        anchor: existingAnchor([], "responses"),
      });
      for (const [header, rawHeader] of Object.entries(object(response.headers))) {
        const h = resolve(rawHeader).value;
        add({
          kind,
          label: label + " header",
          name: header,
          text: [header, string(h.description)].filter(Boolean).join(". "),
          anchor: existingAnchor([], "responses"),
        });
      }
      for (const rawMedia of Object.values(object(response.content))) {
        const media = object(rawMedia);
        const firstExample = Object.values(object(media.examples))[0];
        const example = media.example !== undefined ? media.example : resolve(firstExample).value.value;
        walkSchema(
          media.schema,
          { kind, label, name: "", prefix: "response-" + status + "-", fallback: "responses" },
          new Set(),
          example,
        );
      }
    }
    return { endpoint, entries };
  };
}

async function readHtml(outDir: string, relative: string): Promise<string> {
  const candidates = [
    path.join(outDir, relative, "index.html"),
    path.join(outDir, relative + ".html"),
  ];
  for (const candidate of candidates) {
    try {
      return await fs.readFile(candidate, "utf8");
    } catch (error) {
      if (!isObject(error) || error.code !== "ENOENT") throw error;
    }
  }
  throw new Error("Built HTML not found for documentation route: /" + relative);
}

export default function searchPlugin(context: LoadContext, options: SearchPluginOptions): Plugin {
  return {
    name: "docs-search",
    async postBuild(props) {
      const parsed: unknown = JSON.parse(
        await fs.readFile(path.resolve(context.siteDir, options.openApiSpec), "utf8"),
      );
      if (!isObject(parsed)) throw new Error("OpenAPI specification must be an object.");
      const extractApi = createApiExtractor(parsed);
      const documents: SearchDocument[] = [];

      for (const plugin of props.plugins.filter((p) => p.name === "docusaurus-plugin-content-docs")) {
        const content = plugin.content;
        if (!isObject(content) || !Array.isArray(content.loadedVersions)) {
          throw new Error("Documentation content is unavailable for search indexing.");
        }
        for (const version of content.loadedVersions) {
          if (!isObject(version) || !Array.isArray(version.docs)) {
            throw new Error("Invalid documentation version for search indexing.");
          }
          if (version.isLast === false) continue;
          for (const rawDoc of version.docs) {
            if (!isDoc(rawDoc)) throw new Error("Invalid documentation metadata for search indexing.");
            const doc = rawDoc;
            if (doc.draft || doc.unlisted) continue;

            const relative = decodeURIComponent(doc.permalink.slice(context.baseUrl.length)).replace(/^\/+|\/+$/g, "");
            const $ = load(await readHtml(props.outDir, relative));
            const ids = new Set<string>();
            $("article [id]").each((_, element) => {
              const id = $(element).attr("id");
              if (id) ids.add(id);
            });
            const base = { url: doc.permalink, title: doc.title, description: clean(doc.description) };

            const isApi = doc.id.startsWith(options.apiDocDirectory + "/");
            if (isApi && doc.frontMatter.api) {
              const { endpoint, entries } = extractApi(doc.frontMatter.api, ids);
              documents.push({ ...base, category: "api", endpoint, entries });
            } else if (isApi) {
              documents.push({ ...base, category: "api", endpoint: null, entries: extractSections($, doc.title) });
            } else {
              documents.push({ ...base, category: "guides", entries: extractSections($, doc.title) });
            }
          }
        }
      }

      documents.sort((a, b) => a.url.localeCompare(b.url));
      const index: SearchIndex = { documents };
      await fs.writeFile(path.join(props.outDir, "search-index.json"), JSON.stringify(index));
      console.log("[docs-search] Indexed " + documents.length + " documentation pages.");
    },
  };
}

function isDoc(value: unknown): value is Pick<
  DocMetadata,
  "id" | "permalink" | "title" | "description" | "draft" | "unlisted" | "frontMatter"
> {
  return (
    isObject(value) &&
    typeof value.id === "string" &&
    typeof value.permalink === "string" &&
    typeof value.title === "string" &&
    typeof value.description === "string" &&
    typeof value.draft === "boolean" &&
    typeof value.unlisted === "boolean" &&
    isObject(value.frontMatter)
  );
}
