---
id: architecture
title: SDK Architecture
---

The Hartren SDK is organized into focused packages so hosts can adopt as little or as much as they need — from server-only structured report derivation to a full inline, web-component, iframe, or OHIF Viewer integration.

AI-generated drafts assist the clinician; a qualified human radiologist reviews, edits, and signs every report.

## Package layers and licensing

| Layer | Package | License | Responsibility |
|---|---|---|---|
| Core SDK | `@hartren/reporting` | Hartren Commercial SDK License | Typed API client, `ReportItem` model, data `ReportCommands`, `ViewerAdapter` contract, embed envelope v1, FHIRcast helpers, and the `@hartren/reporting/testing` conformance kit. |
| Authentication | `@hartren/auth` | Hartren Commercial SDK License | Browser OAuth PKCE popup sign-in (`@hartren/auth/popup`), rotating session management, and origin-checked iframe token handoff (`@hartren/auth/frame`, `@hartren/auth/ohif`). |
| Assistant client | `@hartren/assistant-js` | Hartren Commercial SDK License | Headless browser client for dictation, speech WebSocket transport, microphone lifecycle, and AI tool calls. |
| Reporting UI | `@hartren/reporting-ui` | Apache-2.0 | `ReportCreator`, `TemplateBuilder`, `ReportingPanel`, shared Assistant chat UI, `<hartren-reporting>` Custom Element web component, and two-frame embed relay (`TwoFrameHostRelay` / `TwoFrameClient`). |
| Viewer adapters | `@hartren/ohif-reporting-extension`, `@hartren/ohif-assistant-extension`, `@hartren/ohif-reporting-mode` | MIT | Reference OHIF Viewer 3.x extensions and mode implementing `ViewerAdapter` over OHIF services. |

## Component boundaries

```text
Host Application (PACS / RIS / Portal / OHIF Viewer)
  ├── Authentication (@hartren/auth or host backend user-exchange)
  ├── ViewerAdapter (@hartren/reporting contract)
  │     ├── study context & prior study metadata
  │     ├── tracked measurements & finding-measurement focus
  │     └── optional DICOM SR import/export
  ├── Reporting Surface (@hartren/reporting-ui)
  │     ├── Inline React (ReportCreator / TemplateBuilder)
  │     ├── Web Component (<hartren-reporting> with Shadow DOM)
  │     ├── One-frame Iframe (Reporting + Assistant in one guest frame)
  │     └── Two-frame Iframe (Reporting + floating Assistant via TwoFrameHostRelay)
  ├── Headless Assistant (@hartren/assistant-js)
  │     └── speech socket, mic capture, tool dispatch -> ReportCommands
  └── Hartren Public API (https://api.hartren.com/api)
        ├── Sessions, Reports, ReportItems, Generate, Derive
        ├── StructuredReportTemplate library & tenant defaults
        ├── FHIRcast hub & outbound FHIR DiagnosticReport delivery
        └── OAuth / PAT user-exchange
```

## Core domain concepts

### Unified `ReportItem` model
Every structured report entry is represented as a typed `ReportItem` (findings, impressions, recommendations, indications, technique, comparison, clinical history, and key images) with optional organ tags and viewer measurement links. Finding-measurement links are preserved across AI draft generation, manual edits, DICOM SR export, and copy/PDF export.

### Data commands vs. UI controls
- **Data commands** (`@hartren/reporting` `ReportCommands`): single source of truth for reading, recording, updating, deleting, generating, and signing report items. Hosts register these tools on `@hartren/assistant-js` through its generic `commands` option.
- **UI controls** (`@hartren/reporting-ui`): layout state (`ReportingPanel`: `collapsed` / `docked` / `expanded`), Assistant open/close event bus, confirmation prompts, and the built-in report editor.

### Template library vs. report generation
Templates are managed as HTML documents with optional `<meta name="hartren.modality" content="CT,MR">` headers and tenant/user defaults via `/api/StructuredReportTemplate`. Generating a draft from dictated findings uses a single endpoint (`POST /api/StructuredReport/Generate`). Server-side derivation (`Derive`) produces downstream summaries or structured outputs from the persisted report without mutating the source report.

## Embedding & interaction flows

### 1. Inline React or `<hartren-reporting>` Web Component
1. Host supplies a `getAccessToken` / `tokenSource` callback and a `ViewerAdapter`.
2. `ReportCreator` (or `<hartren-reporting>`) mounts inside the host DOM (with Shadow DOM style isolation for the custom element).
3. Viewer selection or measurement changes flow into Reporting; clinician clicks on measurement links invoke `adapter.focusMeasurement`.
4. Lifecycle events (`report-drafted`, `report-updated`, `report-signed`, `auth-required`, `hartren-error`) notify the host.

### 2. One-frame Iframe Embed
1. Host renders a single sandboxed guest iframe with `allow="microphone"`.
2. Host exchanges its server-only tenant PAT for a short-lived user token (`POST /api/Token/user-exchange`) and serves tokens to the iframe via `@hartren/auth/frame` (`answerFrameTokenRequests`).
3. Host and frame exchange study context, measurements, and lifecycle events over the versioned embed envelope (`source: "hartren-reporting"`, `version: 1`).

### 3. Two-frame Iframe Embed (Floating Assistant)
When the host wants a draggable Assistant window that can float outside the Reporting iframe bounds:
1. Host mounts two iframes from the embed origin: `surface=reporting` (owns report state and executes tool commands) and `surface=assistant` (runs `@hartren/assistant-js` with `allow="microphone"` and forwards tool calls).
2. `TwoFrameHostRelay` verifies `event.origin` and `event.source` on every message, negotiates protocol version, and brokers a direct `MessageChannel` between both frames once both complete `hello`/`ready`.
3. If `MessageChannel` is disabled or unavailable, `TwoFrameHostRelay` transparently relays `tool.call` / `tool.result` and queues calls with a timeout while Reporting initializes.
4. Both frames authenticate independently through `@hartren/auth/frame` using `relay.isAllowedSource` so refresh tokens never cross frame boundaries.

## Security & tenancy principles

- **No long-lived credentials in the browser**: tenant PATs stay on the host backend; browsers receive only short-lived, user-scoped bearer tokens.
- **Strict origin and source verification**: every `postMessage` channel validates both `event.origin` against an explicit allowlist and `event.source` against the exact iframe window reference.
- **Fail-closed defaults**: missing or invalid tokens, disallowed origins, and incompatible protocol versions fail closed with structured error codes.
- **Clinician in the loop**: signing requires explicit clinician confirmation and can be disabled per host via `allowSign: false` or `readOnly: true`.

## Next steps

- [Widget Guide](/guides/widget) — inline React, `<hartren-reporting>` web component, and one-/two-frame embeds.
- [Adapter Guide](/guides/adapter) — implement and test a `ViewerAdapter`.
- [Keys & Auth](/guides/keys-and-auth) — PAT user-exchange, popup sign-in, and frame token handoff.
