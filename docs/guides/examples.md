---
id: examples
title: Interactive Examples
---

import ExampleEmbed from '@site/src/components/ExampleEmbed';

The [Hartren SDK examples](https://github.com/Hartren/sdk-examples) repository contains interactive, browser-based demos of each way to integrate Hartren **Reporting** and **Assistant**. You can try every demo live at [examples.hartren.com](https://examples.hartren.com), or interact with it directly in the embeds below. Every image and identifier in the demos is synthetic.

> The Reporting widget in these demos is a simplified stand-in written for the examples repository, so the demos run in the browser with a built-in mock and no install. It follows the same API routes and embed envelope as the real SDK. For production integrations, use the [SDK packages](/guides/install).

## Run the examples locally

```bash
git clone https://github.com/Hartren/sdk-examples.git
cd sdk-examples
npm install && npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`). By default every demo uses the built-in mock reporting service, so no login, token, or API key is needed.

Each demo can also be opened live without installing anything at [examples.hartren.com](https://examples.hartren.com), using a deep link such as [https://examples.hartren.com/?example=fhircast](https://examples.hartren.com/?example=fhircast). Locally, each demo has a hash route, for example `http://localhost:5173/#/fhircast`. To try a demo against your own Hartren tenant, switch it to Live mode and give it an access token. See [Sandbox](/guides/sandbox) for Sandbox tenants and tokens.

### Use the real Hartren API (Live mode)

Click **Live Hartren API** in the top bar, then **Configure**. Choosing **Live Hartren API** with no token opens **Configure** for you. There are three ways to give Live mode an access token:

1. **Sign in with Hartren (recommended on the hosted demos):** click **Sign in with Hartren** in **Configure**. A popup opens the Hartren sign-in page; sign in, pick a tenant, and allow this site. The access token is filled in and applied right away, so every demo uses it. The panel then shows **Signed in as …** with **Sign out**. The token field stays masked; **Copy token** copies it for CLI or `curl` use. The token is refreshed automatically before it expires. If the session can no longer be refreshed, the token is cleared and the top bar shows **Session expired — sign in again.** The access token and its refresh token are kept in memory only, so reloading the page ends the sign-in. A sign-in token can be used for Reporting and Assistant endpoints; endpoints outside those, such as the HL7 orders API, can answer `403`, so paste a token that has that access instead.
2. **Paste a bearer token:** in **Configure**, enter the API base URL (default `https://api.hartren.com`) and a short-lived bearer token, for example one from your Sandbox, then click **Apply**. Nothing is sent while you type. The token is kept in memory only and is never written to browser storage.
3. **Config file (local dev only):** copy `.env.example` to `.env.local` and set the defaults the app starts with:

```bash
# .env.local
VITE_HARTREN_MODE=live                 # mock (default) or live
VITE_HARTREN_API_URL=https://api.hartren.com
VITE_HARTREN_API_TOKEN=                # optional bearer token
```

`VITE_HARTREN_API_TOKEN` is only read by local dev (`npm run dev`). Production builds (`npm run build`) intentionally strip it from `dist/`, so on a hosted build sign in or enter the token in the top-bar **Configure** panel instead. Vite inlines every `VITE_*` variable that the code reads into the browser bundle, so never put a secret in one that you plan to deploy.

Click **Built-in Mock** to switch back from Live mode.

![Diagram: your viewer or web app connects to the Hartren SDK through the Reporting UI, iframe embed, web component, headless client, or server API, which talks to the Hartren API](/img/examples/00-architecture.png)

<ExampleEmbed title="Interactive Hartren SDK demo gallery" height={820} />

## Demo map

| Demo | Live demo | Related docs |
|---|---|---|
| Inline React | [`?example=inline-react`](https://examples.hartren.com/?example=inline-react) | [Widget Guide](/guides/widget), [Adapter Guide](/guides/adapter) |
| Iframe | [`?example=iframe`](https://examples.hartren.com/?example=iframe) | [Widget Guide](/guides/widget), [Launch Context](/guides/launch-context) |
| Web Component | [`?example=web-component`](https://examples.hartren.com/?example=web-component) | [Widget Guide](/guides/widget) |
| Headless | [`?example=headless`](https://examples.hartren.com/?example=headless) | [Concepts](/guides/concepts) |
| Server-Only Derive | [`?example=server-derive`](https://examples.hartren.com/?example=server-derive) | [Keys & Auth](/guides/keys-and-auth) |
| OHIF | [`?example=ohif`](https://examples.hartren.com/?example=ohif) | [Adapter Guide](/guides/adapter), [Install the SDK](/guides/install) |
| Template Builder | [`?example=template-builder`](https://examples.hartren.com/?example=template-builder) | [Concepts](/guides/concepts) |
| FHIRcast & SMART-on-FHIR | [`?example=fhircast`](https://examples.hartren.com/?example=fhircast) | [FHIRcast & SMART-on-FHIR](/guides/fhircast-and-smart) |
| HL7 v2 & Orders | [`?example=hl7-orders`](https://examples.hartren.com/?example=hl7-orders) | [HL7 v2 & Orders](/guides/hl7-and-orders) |
| Assistant & Audio Transcription | [`?example=assistant`](https://examples.hartren.com/?example=assistant) | [Assistant & Audio Transcription](/guides/assistant-and-transcription) |
| Document & Export | [`?example=document-export`](https://examples.hartren.com/?example=document-export) | [Documents & Export](/guides/documents-and-export) |
| DICOM SR Export | [`?example=dicom-sr-export`](https://examples.hartren.com/?example=dicom-sr-export) | [DICOM SR Export & Import](/guides/dicom-sr#export-tid-1500-measurement-report) |
| DICOM SR Import | [`?example=dicom-sr-import`](https://examples.hartren.com/?example=dicom-sr-import) | [DICOM SR Export & Import](/guides/dicom-sr#import-tid-1500-and-tid-2000) |
| Finding-Measurement Links | [`?example=dicom-sr-finding-links`](https://examples.hartren.com/?example=dicom-sr-finding-links) | [DICOM SR Export & Import](/guides/dicom-sr#finding-measurement-links) |
| External Image-AI | [`?example=external-image-ai`](https://examples.hartren.com/?example=external-image-ai) | [External Image-AI](/guides/external-image-ai) |

## Inline React — `#/inline-react`

<ExampleEmbed example="inline-react" title="Interactive Inline React demo" />

![Inline React demo: a chest CT viewer with a caliper measurement next to the Hartren Reporting panel, with a generated, preliminary report](/img/examples/02-inline-viewer.png)

A canvas mini-viewer beside the Reporting panel. A caliper measurement and a pinned finding appear in the Reporting tray, Assistant dictation is added, and Generate fills Findings, Impression, and Recommendation. [Source](https://github.com/Hartren/sdk-examples/tree/main/inline-react).

## Iframe — `#/iframe`

<ExampleEmbed example="iframe" title="Interactive Iframe demo" />

![Iframe demo: the Reporting widget inside an iframe with a postMessage wire inspector showing the embed envelope messages](/img/examples/04-iframe.png)

The Reporting widget runs in an isolated iframe. The wire inspector shows the versioned embed envelope v1 messages between the host page and the frame (`ready`, `context.set`, `measurements.changed`, `report.drafted`). [Source](https://github.com/Hartren/sdk-examples/tree/main/iframe).

## Web Component — `#/web-component`

<ExampleEmbed example="web-component" title="Interactive Web Component demo" />

![Web Component demo: the hartren-reporting custom element mounted in a plain HTML page](/img/examples/05-web-component.png)

A `<hartren-reporting>` custom element with shadow DOM, usable from plain HTML or any framework. [Source](https://github.com/Hartren/sdk-examples/tree/main/web-component).

## Headless — `#/headless`

<ExampleEmbed example="headless" title="Interactive Headless demo" />

![Headless demo: a host-owned UI driving report generation with an inline template](/img/examples/06-headless.png)

Your own UI drives Reporting through the API, sending a host-owned template inline on Generate. [Source](https://github.com/Hartren/sdk-examples/tree/main/headless-host).

## Server-Only Derive — `#/server-derive`

<ExampleEmbed example="server-derive" title="Interactive Server-Only Derive demo" />

![Server-Only Derive demo: a backend exchanging a PAT for a user token and calling the derive endpoint](/img/examples/07-server-derive.png)

A Node.js backend exchanges a server-only PAT for a short-lived user token (`POST /api/Token/user-exchange`), then calls `POST /api/StructuredReport/Derive`. [Source](https://github.com/Hartren/sdk-examples/tree/main/server-only-derive).

## OHIF — `#/ohif`

<ExampleEmbed example="ohif" title="Interactive OHIF demo" />

![OHIF demo: OHIF Viewer with the Hartren Reporting and Assistant panels](/img/examples/08-ohif.png)

How an OHIF Viewer integration fits around Reporting and Assistant. [Source](https://github.com/Hartren/sdk-examples/tree/main/ohif).

## Template Builder — `#/template-builder`

<ExampleEmbed example="template-builder" title="Interactive Template Builder demo" />

![Template Builder demo: authoring a structured report template and previewing it as a report form](/img/examples/09-template-builder.png)

Start from a starter template, edit it in the builder, preview it as a report form, check the required-to-sign rules, and save it (`PUT /api/StructuredReportTemplate/{templateId}` in Live mode).

## FHIRcast & SMART-on-FHIR — `#/fhircast`

<ExampleEmbed example="fhircast" title="Interactive FHIRcast & SMART-on-FHIR demo" />

![FHIRcast and SMART demo: hub topic subscription, ImagingStudy-open and DiagnosticReport-update controls, SMART launch context inspector, synchronized viewer and Reporting state](/img/examples/10-fhircast.png)

Subscribe to a FHIRcast hub topic, fire `ImagingStudy-open`, `DiagnosticReport-update`, and `ImagingStudy-close` events, and watch the viewer and Reporting stay in sync. The SMART panel inspects the launch context. Guide: [FHIRcast & SMART-on-FHIR](/guides/fhircast-and-smart).

## HL7 v2 & Orders — `#/hl7-orders`

<ExampleEmbed example="hl7-orders" title="Interactive HL7 v2 & Orders demo" />

![HL7 v2 and Orders demo: inbound ORM order editor, parsed worklist context, report sign controls, outbound ORU result message, and ACK inspector](/img/examples/11-hl7-orders.png)

Parse an inbound `ORM^O01` order into worklist context, sign the report to produce an outbound `ORU^R01`, and inspect `MSA|AA` / `MSA|AE` acknowledgements. Guide: [HL7 v2 & Orders](/guides/hl7-and-orders).

## Assistant & Audio Transcription — `#/assistant`

<ExampleEmbed example="assistant" title="Interactive Assistant & Audio Transcription demo" />

![Assistant and Audio Transcription demo: streaming dictation, Assistant panel with voice commands and Q&A, and report draft with one-click insertion](/img/examples/12-assistant.png)

Stream dictation or transcribe an audio file, send voice commands or questions to Assistant, and insert findings into the report draft. Guide: [Assistant & Audio Transcription](/guides/assistant-and-transcription).

## Document & Export — `#/document-export`

<ExampleEmbed example="document-export" title="Interactive Document & Export demo" />

![Document and Export demo: export switcher showing Structured JSON, FHIR R4 DiagnosticReport, and a printable clinical document](/img/examples/13-document-export.png)

View a finalized report as Structured JSON, a FHIR R4 `DiagnosticReport`, or a printable clinical document, and extract text from uploaded documents. Guide: [Documents & Export](/guides/documents-and-export).

## DICOM SR Export — `?example=dicom-sr-export`

<ExampleEmbed example="dicom-sr-export" title="Interactive DICOM SR export demo" />

Export a report as a TID 1500 Measurement Report (`.dcm`) with its measurements, image references, finding-measurement links, and report text, and see the optional STOW-RS write-back settings. Guide: [DICOM SR Export & Import](/guides/dicom-sr#export-tid-1500-measurement-report).

## DICOM SR Import — `?example=dicom-sr-import`

<ExampleEmbed example="dicom-sr-import" title="Interactive DICOM SR import demo" />

Drop a synthetic TID 1500 or TID 2000 DICOM SR to parse its measurements into Report Data as candidates to accept, edit, or ignore, or add a Basic Text SR to Priors. Guide: [DICOM SR Export & Import](/guides/dicom-sr#import-tid-1500-and-tid-2000).

## Finding-Measurement Links — `?example=dicom-sr-finding-links`

<ExampleEmbed example="dicom-sr-finding-links" title="Interactive finding-measurement links demo" />

Link a viewer measurement to a finding and see the link kept through draft generation and carried into the exported report and DICOM SR. Guide: [DICOM SR Export & Import](/guides/dicom-sr#finding-measurement-links).

## External Image-AI — `?example=external-image-ai`

<ExampleEmbed example="external-image-ai" title="Interactive External Image-AI demo" />

Load synthetic two-timepoint results as External AI JSON or as DICOM SR TID 1500 files. Every candidate arrives as pending with its model name and version. Compare current and prior lesions matched by tracking identifier, accept, edit, reject, or restore each candidate, generate findings from reviewed candidates only, and export the reviewer audit trail as JSON or CSV. A headless script in `external-image-ai/` pushes candidates from a vendor backend. Guide: [External Image-AI](/guides/external-image-ai).

