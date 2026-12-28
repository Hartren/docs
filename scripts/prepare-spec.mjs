import fs from "node:fs";
import path from "node:path";

const rootDir = path.resolve(import.meta.dirname, "..");
const inputPath = path.join(rootDir, "specs", "hartren-public-openapi.json");
const outDir = path.join(rootDir, "specs", ".generated");
const outputPath = path.join(outDir, "hartren-public-openapi.build.json");

const rawBaseUrl = (process.env.HARTREN_API_BASE_URL || "https://api.hartren.com").trim();

let parsed;
try {
  parsed = new URL(rawBaseUrl);
} catch {
  throw new Error(`Invalid HARTREN_API_BASE_URL: "${rawBaseUrl}"`);
}
if (parsed.protocol !== "https:") {
  throw new Error(`HARTREN_API_BASE_URL must use https: "${rawBaseUrl}"`);
}
if (parsed.username || parsed.password) {
  throw new Error("HARTREN_API_BASE_URL must not contain credentials");
}
if (rawBaseUrl.includes("?") || rawBaseUrl.includes("#")) {
  throw new Error(`HARTREN_API_BASE_URL must not contain a query or fragment: "${rawBaseUrl}"`);
}
if (parsed.pathname !== "/") {
  throw new Error(`HARTREN_API_BASE_URL must be an origin without a path: "${rawBaseUrl}"`);
}

const baseUrl = parsed.origin;
const serverLabels = {
  "api.hartren.com": "Hartren API",
};

const spec = JSON.parse(fs.readFileSync(inputPath, "utf8"));
spec.servers = [
  {
    url: baseUrl,
    description: serverLabels[parsed.hostname] ?? "Hartren API",
  },
];

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outputPath, JSON.stringify(spec, null, 2) + "\n");
console.log(`Prepared OpenAPI spec for ${baseUrl} -> ${path.relative(rootDir, outputPath)}`);
