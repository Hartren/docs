# Hartren Developer Documentation

Static developer portal for Hartren Reporting and Assistant SDKs and the public Hartren API, built with Docusaurus 3.10+ and `docusaurus-plugin-openapi-docs`.

## Build target

There is one public documentation build. It points to `https://docs.hartren.com` and documents the single public API host, `https://api.hartren.com`, which serves both Sandbox and Production tenants.

- `npm run build` generates the API docs and builds the site with the defaults above.
- `npm run build:prod` does the same with the production URLs set explicitly.

To override the defaults, set `HARTREN_API_BASE_URL` (the API host shown in the API reference) and `HARTREN_DOCS_SITE_URL` (the site's canonical URL). Each must be an `https://` origin with no credentials, path, query, or fragment.

## Updating the OpenAPI spec

Download the public spec from `/swagger/public/swagger.json` on the API host and save it as `specs/hartren-public-openapi.json`:

```bash
curl -sS https://api.hartren.com/swagger/public/swagger.json -o specs/hartren-public-openapi.json
```

Then regenerate and build:

```bash
npm run gen-api
npm run build
```
