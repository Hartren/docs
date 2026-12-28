---
id: intro
title: Hartren Developer Documentation
slug: /
---

import ExampleEmbed from '@site/src/components/ExampleEmbed';

Welcome to the Hartren developer portal. Hartren provides **Reporting** and **Assistant** SDKs and a REST API for embedding structured radiology reporting directly into imaging viewers, worklists, and clinical applications.

Drafts assist; a human clinician reviews and signs every report. Hartren is HIPAA compliant.

## Choose your starting point

<div className="row">
  <div className="col col--4 margin-bottom--lg">
    <div className="card padding--md" style={{height: "100%"}}>
      <h3>1. Try Playground</h3>
      <p>See Hartren Reporting and Assistant in the viewer without writing code or creating an account. Pick a sample case and generate a draft report.</p>
      <a className="button button--secondary button--block" href="https://hartren.com/playground">Open the Playground</a>
    </div>
  </div>
  <div className="col col--4 margin-bottom--lg">
    <div className="card padding--md" style={{height: "100%"}}>
      <h3>2. Build in Sandbox</h3>
      <p>Create a free Sandbox tenant in your Hartren account, get an <code>hrt_test_</code> key, and build against <code>api.hartren.com</code> with test data only.</p>
      <a className="button button--primary button--block" href="/guides/sandbox">Set up your Sandbox</a>
    </div>
  </div>
  <div className="col col--4 margin-bottom--lg">
    <div className="card padding--md" style={{height: "100%"}}>
      <h3>3. Integrate SDK &amp; API</h3>
      <p>Install the <code>@hartren/*</code> packages, embed the Reporting widget, connect your viewer, and call the public API from your backend.</p>
      <a className="button button--secondary button--block" href="/guides/install">Install the SDK</a>
    </div>
  </div>
</div>

:::tip[New: Longitudinal lesion comparison]
Hartren **Reporting** matches lesions across current and prior studies by their DICOM SR TID 1500 tracking identifiers, and pairs each measurement by its standard coded concept (`conceptCode`) with automatic unit conversion. It works the same way in the OHIF viewer, embedded widgets, and the headless API, and never guesses a match. [Read the Longitudinal Lesion Comparison guide](/guides/longitudinal-comparison).
:::

New to the API? The [Quickstart](/guides/quickstart) takes you from a Sandbox key to your first generated report draft, and explains how `session` IDs work.

## Playground vs. Sandbox vs. Production

| | Playground | Sandbox tenant | Production tenant |
|---|---|---|---|
| **Who it is for** | Anyone who wants to try Hartren | Developers building an integration | Live clinical use |
| **Account needed** | No | Yes, opt in from your account | Yes (your regular workspace) |
| **Where it runs** | [hartren.com/playground](https://hartren.com/playground) | `https://api.hartren.com` | `https://api.hartren.com` |
| **API keys** | None | `hrt_test_` keys | `hrt_live_` keys (and earlier unprefixed keys) |
| **Data** | Sample cases or your own local files, no patient identifiers | Synthetic or de-identified test data only; deleted after 7 days | Your organization's data |
| **Limits** | Fair-use limits | 30 reports per month, 5 AI generations per minute | Your plan's limits |
| **Sign** | Not available | Simulated Sign; every output is stamped `SANDBOX — NOT FOR CLINICAL USE` | Real Sign |
| **Embedding origins** | Not applicable | `localhost` plus up to 2 staging origins | Your tenant's allowed sites |

Both tenant kinds use the same API host. The tenant, and therefore whether a request runs in Sandbox or Production, is decided by the key or token you send, never by the URL. See [Sandbox](/guides/sandbox) for details.

## Interactive examples

The [Hartren SDK examples](https://github.com/Hartren/sdk-examples) are runnable browser demos of each integration pattern. They run locally with a built-in mock, so you need no key to explore them. See [Interactive Examples](/guides/examples) for screenshots, live links, and an interactive embed of each demo.

<ExampleEmbed title="Interactive Hartren SDK demo gallery" />

![Demo gallery of the Hartren SDK examples, with cards for Reporting embeds, viewer adapter, auth, Template Builder, FHIRcast and SMART, HL7 v2 and Orders, Assistant and transcription, and Document and Export](/img/examples/01-gallery.png)

## Guides

- **[Quickstart](/guides/quickstart)** — Get a Sandbox key, start a session, create a report, and generate your first structured report draft.
- **[Install the SDK](/guides/install)** — `npm install` commands for the public `@hartren/*` packages.
- **[Interactive Examples](/guides/examples)** — Runnable demos for every integration pattern, with screenshots.
- **[Sandbox](/guides/sandbox)** — The opt-in Sandbox tenant: test keys, quotas, data retention, allowed origins, simulated Sign, and the HL7 v2 Payload Inspector.
- **[Concepts](/guides/concepts)** — How Reporting, Assistant, templates, report items, and sessions fit together.
- **[Widget Guide](/guides/widget)** — Embed the Reporting widget as a web component or isolated iframe.
- **[Adapter Guide](/guides/adapter)** — Implement `ViewerAdapter` to connect your viewer's study context, current image, and measurements.
- **[Launch Context](/guides/launch-context)** — Pass study identifiers via URL parameters or the versioned `postMessage` embed envelope.
- **[Keys & Auth](/guides/keys-and-auth)** — Sandbox and Production keys, token exchange, OAuth 2.0, and browser session handling with `@hartren/auth`.
- **[FHIRcast & SMART-on-FHIR](/guides/fhircast-and-smart)**, **[HL7 v2 & Orders](/guides/hl7-and-orders)**, **[Assistant & Audio Transcription](/guides/assistant-and-transcription)**, **[Documents & Export](/guides/documents-and-export)**, **[DICOM SR Export & Import](/guides/dicom-sr)**, **[External Image-AI](/guides/external-image-ai)**, **[Longitudinal Lesion Comparison](/guides/longitudinal-comparison)** — Platform integration guides.
- **[API Reference](/api/hartren-api)** — Interactive reference for the public REST endpoints with request/response examples and try-it support.
- **[Changelog & Versioning](/guides/changelog-and-versioning)** — Dated API versioning (`Hartren-Version`), RFC 9457 error handling, and request IDs.
- **[Security & Partner Terms](/guides/security-and-partner-terms)** — Compliance posture and partner terms.

## SDK packages

| Package | Role |
|---|---|
| [`@hartren/reporting`](https://www.npmjs.com/package/@hartren/reporting) | Core TypeScript SDK: API client, report items, report commands, `ViewerAdapter` contract, embed envelope v1, FHIRcast helpers, and `@hartren/reporting/testing`. |
| [`@hartren/reporting-ui`](https://www.npmjs.com/package/@hartren/reporting-ui) | Reporting UI widget (web component and React) for structured report authoring and template editing. Replaces the earlier `@hartren/radreport-template-builder` package. |
| [`@hartren/auth`](https://www.npmjs.com/package/@hartren/auth) | Browser authentication helper (`@hartren/auth`, `@hartren/auth/ohif`, `@hartren/auth/frame`) for user tokens, rotating refresh tokens, and iframe token handoff. |
| [`@hartren/assistant-js`](https://www.npmjs.com/package/@hartren/assistant-js) | Browser client for Hartren Assistant: dictation, speech WebSocket, and AI requests. |
| `@hartren/ohif-reporting-extension`, `@hartren/ohif-assistant-extension`, `@hartren/ohif-reporting-mode` | OHIF Viewer extensions and mode that add Hartren Reporting and Assistant to OHIF. |

See [Install the SDK](/guides/install) for install commands.
