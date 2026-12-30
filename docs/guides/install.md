---
id: install
title: Install the SDK
---

import ExampleEmbed from '@site/src/components/ExampleEmbed';

The Hartren SDK packages are published on the public npm registry under the `@hartren` scope. Install them with `npm` (or `pnpm` / `yarn`) without any private registry configuration.

## Requirements

- Node.js 20 or later for tooling and server-side code.
- A modern browser for the Reporting widget and Assistant client.

## Packages

| Package | Install | What it provides |
|---|---|---|
| `@hartren/reporting` | `npm install @hartren/reporting` | Core TypeScript SDK: API client, report items and commands, `ViewerAdapter` contract, embed envelope v1, FHIRcast helpers, and the `@hartren/reporting/testing` conformance kit. |
| `@hartren/reporting-ui` | `npm install @hartren/reporting-ui` | Reporting UI widget as a web component and as React components, for structured report authoring and template editing. |
| `@hartren/assistant-js` | `npm install @hartren/assistant-js` | Browser client for Hartren Assistant: dictation, speech WebSocket, and AI requests. |
| `@hartren/auth` | `npm install @hartren/auth` | Browser authentication: user tokens, rotating refresh tokens, and origin-checked iframe token handoff (`@hartren/auth/frame`, `@hartren/auth/ohif`). |

### OHIF Viewer

| Package | Install | What it provides |
|---|---|---|
| `@hartren/ohif-reporting-extension` | `npm install @hartren/ohif-reporting-extension` | Adds the Hartren Reporting panel to OHIF Viewer. |
| `@hartren/ohif-assistant-extension` | `npm install @hartren/ohif-assistant-extension` | Adds Hartren Assistant to OHIF Viewer. |
| `@hartren/ohif-reporting-mode` | `npm install @hartren/ohif-reporting-mode` | OHIF mode that combines the viewer with Reporting and Assistant. |

See the [OHIF example](https://github.com/Hartren/sdk-examples/tree/main/ohif) for a working OHIF configuration, or try the [OHIF integration demo live](https://examples.hartren.com/?example=ohif).

<ExampleEmbed example="ohif" title="Interactive OHIF integration demo" />

The viewer's bearer token is set at the top level as `window.config.accessToken` (a token string or a getter function), not under `window.config.hartren`. Never embed a tenant PAT in browser config.

#### OHIF viewer configuration (`window.config.hartren`)

Configure all Hartren OHIF extension options under `window.config.hartren`:

| Option | Type | Default | `preset: 'playground'` default | Description |
|---|---|---|---|---|
| `apiUrl` | `string` | `'https://api.hartren.com/api'` | same | Base URL for the Hartren API. |
| `reportApiUrl` | `string` | `apiUrl` | same | Optional separate base URL for report API calls. |
| `webUrl` | `string` | `'https://www.hartren.com'` | same | Base URL for Template Builder and standalone Reporting links. |
| `templateBuilderUrl` | `string` | `${webUrl}/user/templateBuilder` | same | Explicit URL override for the Template Builder link. |
| `reportingWebUrl` | `string` | `${webUrl}/user/reportCreator` | same | Explicit URL override for the standalone Reporting web link. |
| `clientId` | `string` | `'hartren-ohif'` | same | OAuth client ID for "Sign in with Hartren". |
| `authorizeUrl` | `string` | derived from `apiUrl` | same | Optional OAuth authorize endpoint override. |
| `hostOrigins` | `string \| string[]` | `[]` | same | Trusted parent origins allowed to send host `postMessage` commands when framed. |
| `preset` | `'playground'` | `undefined` | `'playground'` | Named preset. `'playground'` sets `sessionStartMode: 'new'`, `fhircast: false`, `allowSign: false`, `showInvestigationalUseDialog: false`, and `hostMicControl: true`. |
| `sessionStartMode` | `'resume' \| 'new'` | `'resume'` | `'new'` | Whether opening a study resumes the latest reporting session (`'resume'`) or starts a fresh session while keeping prior sessions in the dropdown (`'new'`). |
| `fhircast` | `boolean` | `true` | `false` | Whether the Reporting panel connects to the tenant's FHIRcast hub on mount. |
| `allowSign` | `boolean` | `true` | `false` | Whether signing reports is enabled in the viewer UI and Assistant `signReport` action. |
| `showInvestigationalUseDialog` | `boolean` | OHIF default | `false` | Set `false` to suppress OHIF's investigational-use dialog. |
| `hostMicControl` | `boolean` | `false` | `true` | Allow a trusted parent origin (listed in `hostOrigins`) to trigger mic start and receive study-displayed events. |
| `layout` | `{ assistantPanelOpen?, studiesPanelOpen? }` | `{ assistantPanelOpen: true, studiesPanelOpen: false }` | same | Desktop default panel open/closed state. |
| `reporting` | `{ measurementSync?, dicomSr?: { stowRsUrl? }, showJumpBar? }` | `{ measurementSync: true, showJumpBar: false }` | same | Reporting panel options: tracked measurement sync, optional DICOM SR STOW-RS endpoint, and section jump bar. |
| `labels` | `{ signDisabledReason?, signedBannerText?, startNewReportLabel? }` | built-in defaults | same | Optional UI label overrides for disabled-Sign tooltip and signed-report banner. |

#### Reporting panel presentation (`window.config.hartren.reporting.presentation`)

Optional choices for the Reporting panel's layout and shared styles. Unknown or invalid values use the default.

| Key | Purpose | Default |
|---|---|---|
| `formattingToolbar` | `'contextual'` floats the formatting toolbar beside the field being edited. `'pinned'` keeps it in a row above the report. | `'contextual'` |
| `expandedLayout` | Layout each expansion of the panel starts in: `'single'` or `'split'`. | `'single'` |
| `showLayoutControls` | Whether the expanded header offers Single view and Split view. | `true` |
| `splitMinWidth` | Below this panel width (px), split view falls back to a single view. | `640` |
| `narrowPanelWidth` | Below this panel width (px), Check report collapses to an icon and jumping to a section collapses the results. | `420` |
| `notices` | `'shared'` shows one notice with the rest behind +N. `'stacked'` lists every notice. | `'shared'` |
| `autoOpenOrderDetails` | Whether order details open by themselves when an order needs attention. | `true` |
| `fhircastStatus` | Where normal FHIRcast status shows: `'header'` or `'notice'`. Warnings always use the notice row. | `'header'` |
| `saveStatus` | Whether the save state sits inside the status chip (`'chip'`) or beside it (`'separate'`). | `'chip'` |
| `templatePicker` | `'popover'` or a native `'select'`. | `'popover'` |
| `autoOptions` | Auto-generate and Auto-check in split-button menus (`'menu'`) or beside their buttons (`'inline'`). | `'menu'` |
| `stalePreview` | An out-of-date preview shown on Generate/Update (`'button'`) or in a row above the footer (`'hint'`). | `'button'` |
| `dicomSrLoadedDismissMs` | How long (ms) a loaded DICOM SR entry stays in its banner. `0` keeps it. | `4000` |
| `reportCheckResults` | Where Report Check results show: `'drawer'`, `'popover'` or `'inline'`. | `'drawer'` |
| `reportCheckMaxHeight` | Largest share (percent, 10 to 100) of the panel height the results take. | `35` |
| `signedPresentation` | `'compact'` shows a lock in the Assistant bar, the signed message in place of the chat input, and a signed footer. `'banner'` keeps the earlier banners. | `'compact'` |
| `theme` | Overrides of panel styles: `panel`, `header`, `data`, `preview`, `text`, `muted`, `line`, `accent`, `onAccent`, `warning`, `danger`, `paper`, `paperInk`, `radius`, `controlHeight`, `sidePadding`, `sectionGap`. | `{}` |

```js
window.config = {
  hartren: {
    reporting: {
      presentation: { expandedLayout: "split", reportCheckResults: "drawer" },
    },
  },
};
```

Any option explicitly set on `window.config.hartren` overrides the preset default. Legacy top-level keys (`hartrenApiUrl`, `ohifBaseUrl`, `hartrenAuthHostOrigins`, `window.config.reporting.*`, and the `?playground=1` query parameter) remain supported as deprecated fallbacks.

```js
window.config = {
  hartren: {
    apiUrl: "https://api.hartren.com/api",
    webUrl: "https://www.hartren.com",
    hostOrigins: ["https://host.example.org"],
    sessionStartMode: "resume", // 'resume' | 'new'
    fhircast: true,
    allowSign: true,
    layout: { assistantPanelOpen: true, studiesPanelOpen: false },
    reporting: { measurementSync: true, showJumpBar: false },
  },
};
```

## Install everything for a typical web integration

```bash
npm install @hartren/reporting @hartren/reporting-ui @hartren/auth @hartren/assistant-js
```

## Use the SDK in code

```ts
import type { StudyContext, ViewerAdapter } from "@hartren/reporting";
import { EMBED_SOURCE, EMBED_VERSION } from "@hartren/reporting";
```

Point the SDK at `https://api.hartren.com`. The same host serves Sandbox and Production tenants; use an `hrt_test_` key while developing. See [Sandbox](/guides/sandbox) and [Keys & Auth](/guides/keys-and-auth).

## Versions

| Package | Current SDK release |
|---|---|
| `@hartren/reporting` | `0.4.1` (Hartren Commercial SDK License) |
| `@hartren/reporting-ui` | `0.5.1` (Apache-2.0) |
| `@hartren/assistant-js` | `4.0.2` (Hartren Commercial SDK License) |
| `@hartren/auth` | `0.3.2` (Hartren Commercial SDK License) |
| `@hartren/ohif-reporting-extension`, `@hartren/ohif-assistant-extension`, `@hartren/ohif-reporting-mode` | `0.4.1` (MIT) |

See [SDK Architecture](/guides/architecture) for package boundaries and [Changelog & Versioning](/guides/changelog-and-versioning) for release history.

## Previous package name

`@hartren/reporting-ui` replaces the earlier `@hartren/radreport-template-builder` package. New integrations should install `@hartren/reporting-ui`.

## Next steps

- [Quickstart](/guides/quickstart) — your first report draft through the API.
- [Widget Guide](/guides/widget) — embed the Reporting widget.
- [Adapter Guide](/guides/adapter) — connect your viewer.
- [Interactive Examples](/guides/examples) — runnable demos.
