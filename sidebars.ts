import type { SidebarsConfig } from "@docusaurus/plugin-content-docs";
import apiSidebar from "./docs/api/sidebar";

const sidebars: SidebarsConfig = {
  docs: [
    "intro",
    {
      type: "category",
      label: "Getting Started",
      collapsed: false,
      items: [
        "guides/quickstart",
        "guides/install",
        "guides/examples",
        "guides/concepts",
        "guides/sandbox",
      ],
    },
    {
      type: "category",
      label: "SDK Integration",
      collapsed: false,
      items: [
        "guides/architecture",
        "guides/widget",
        "guides/adapter",
        "guides/launch-context",
        "guides/keys-and-auth",
      ],
    },
    {
      type: "category",
      label: "Platform Integrations",
      collapsed: false,
      items: [
        "guides/fhircast-and-smart",
        "guides/hl7-and-orders",
        "guides/assistant-and-transcription",
        "guides/documents-and-export",
        "guides/dicom-sr",
        "guides/report-check",
        "guides/external-image-ai",
        "guides/longitudinal-comparison",
      ],
    },
    {
      type: "category",
      label: "API Reference",
      link: { type: "doc", id: "api/hartren-api" },
      items: apiSidebar,
    },
    {
      type: "category",
      label: "Reference & Trust",
      collapsed: false,
      items: [
        "guides/changelog-and-versioning",
        "guides/security-and-partner-terms",
      ],
    },
  ],
};

export default sidebars;
