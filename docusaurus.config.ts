import type { Config } from "@docusaurus/types";
import type * as Preset from "@docusaurus/preset-classic";
import type * as OpenApiPlugin from "docusaurus-plugin-openapi-docs";
import searchPlugin, { type SearchPluginOptions } from "./plugins/search";

const siteUrl = (process.env.HARTREN_DOCS_SITE_URL || "https://docs.hartren.com").trim().replace(/\/+$/, "");

const config: Config = {
  future: { faster: true, v4: true },
  title: "Hartren Developers",
  tagline: "Reporting and Assistant SDKs and public API reference",
  url: siteUrl,
  baseUrl: "/",
  favicon: "img/favicon.svg",
  onBrokenLinks: "throw",
  markdown: {
    hooks: {
      onBrokenMarkdownLinks: "throw",
    },
  },
  i18n: { defaultLocale: "en", locales: ["en"] },

  presets: [
    [
      "classic",
      {
        docs: {
          routeBasePath: "/",
          sidebarPath: "./sidebars.ts",
          docItemComponent: "@theme/ApiItem",
        },
        blog: false,
        theme: { customCss: "./src/css/custom.css" },
      } satisfies Preset.Options,
    ],
  ],

  plugins: [
    [
      "docusaurus-plugin-openapi-docs",
      {
        id: "api",
        docsPluginId: "classic",
        config: {
          hartrenApi: {
            specPath: "specs/.generated/hartren-public-openapi.build.json",
            outputDir: "docs/api",
            sidebarOptions: {
              groupPathsBy: "tag",
              categoryLinkSource: "tag",
            },
          } satisfies OpenApiPlugin.Options,
        },
      },
    ],
    [
      searchPlugin,
      {
        openApiSpec: "specs/.generated/hartren-public-openapi.build.json",
        apiDocDirectory: "api",
      } satisfies SearchPluginOptions,
    ],
  ],

  themes: ["docusaurus-theme-openapi-docs"],

  themeConfig: {
    navbar: {
      title: "Hartren Developers",
      items: [
        { type: "doc", docId: "guides/quickstart", label: "Quickstart", position: "left" },
        { type: "doc", docId: "guides/sandbox", label: "Sandbox", position: "left" },
        { type: "doc", docId: "guides/examples", label: "Examples", position: "left" },
        { type: "doc", docId: "guides/concepts", label: "Guides", position: "left" },
        { type: "doc", docId: "api/hartren-api", label: "API Reference", position: "left" },
        { type: "doc", docId: "guides/changelog-and-versioning", label: "Changelog", position: "left" },
        { href: "https://www.hartren.com", label: "Hartren", position: "right" },
        { href: "https://www.hartren.com/playground", label: "Playground", position: "right" },
        { href: "https://www.hartren.com/demos", label: "Demos", position: "right" },
      ],
    },
    footer: {
      style: "dark",
      links: [
        {
          title: "Guides",
          items: [
            { label: "Quickstart", to: "/guides/quickstart" },
            { label: "Concepts", to: "/guides/concepts" },
            { label: "Widget Guide", to: "/guides/widget" },
            { label: "Adapter Guide", to: "/guides/adapter" },
          ],
        },
        {
          title: "Platform",
          items: [
            { label: "Launch Context", to: "/guides/launch-context" },
            { label: "Keys & Auth", to: "/guides/keys-and-auth" },
            { label: "Sandbox", to: "/guides/sandbox" },
            { label: "API Reference", to: "/api/hartren-api" },
          ],
        },
        {
          title: "Trust & Versioning",
          items: [
            { label: "Changelog & Versioning", to: "/guides/changelog-and-versioning" },
            { label: "Security & Partner Terms", to: "/guides/security-and-partner-terms" },
          ],
        },
      ],
      copyright: `HIPAA compliant • © ${new Date().getFullYear()} Hartren`,
    },
    colorMode: { respectPrefersColorScheme: true },
    api: {
      authPersistence: "sessionStorage",
      sidebarMethodBadges: true,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
