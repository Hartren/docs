---
id: widget
title: Widget Guide
---

import ExampleEmbed from '@site/src/components/ExampleEmbed';

The Hartren Reporting widget lets host applications embed structured reporting without rebuilding the report editor. It ships from [`@hartren/reporting-ui`](/guides/install) alongside the core contracts in `@hartren/reporting`.

## Two embedding surfaces

1. **Web component**: Mount directly inside your page DOM for tight layout integration, shared theming via CSS custom properties, and direct JavaScript callbacks.
2. **Iframe**: Mount in a sandboxed `<iframe>` for strict CSS/JS isolation when embedding across different frameworks or security boundaries.

In both surfaces, UI labels default to **Reporting** and **Assistant** (`appConfig.labels` overrides the Sign tooltip and signed-report banner text, not these panel names), and both standalone Reporting and the OHIF viewer share the same built-in report editor (TinyMCE is no longer required or supported).

## Host configuration (`ReportingUiConfig`)

Pass a typed `ReportingUiConfig` object to `reportCreator.init({ appConfig, assistantAgent, getAccessToken, panel })`:

| Option | Type | Default | Description |
|---|---|---|---|
| `baseUrl` | `string` | required | Base URL for the Hartren API (for example `https://api.hartren.com/api`). |
| `apiUrl` | `string` | `baseUrl` | Alias for `baseUrl` (for parity with OHIF `window.config.hartren.apiUrl`). |
| `getAccessToken` | `() => Promise<string>` | — | Async bearer-token provider for authenticated API requests. |
| `sessionId` | `string` | — | Explicit session ID to open on mount. |
| `reportId` | `string` | — | Explicit report ID to open on mount. |
| `sessionStartMode` | `'resume' \| 'new'` | `'resume'` | Whether opening a case or reloading resumes an existing session (`'resume'`) or always starts a fresh session (`'new'`). |
| `allowSign` | `boolean` | `true` | Whether signing reports is enabled in the UI and Assistant `signReport` action. |
| `readOnly` | `boolean` | `false` | When `true`, disables editing, autosave, Prelim, and Sign. |
| `height` | `string` | `'950px'` | Default container height for `reportCreator.UI`. |
| `autoCreateSession` | `{ key?: string; name?: string }` | — | Automatically create or reuse a session for a host-opened case. |
| `fhircast` | `{ session?, controller?, content?, driver?, onClose?, caseName? }` | — | FHIRcast launch-context and content-sharing integration. |
| `preferredTemplateId` | `string` | — | Preferred template ID for new reports. |
| `autosaveDelayMs` | `number` | `1500` | Debounce delay (ms) before autosaving report edits. |
| `autosaveRetryBaseMs` | `number` | `2000` | Initial retry backoff (ms) when an autosave request fails. |
| `hideBrand` | `boolean` | `false` | Hide the Hartren brand mark when the host renders its own header. |
| `client_id` | `string` | — | Client identifier sent with report requests. |
| `assistantMode` | `'normal' \| 'minimal' \| 'silent'` | `'normal'` | Initial Assistant speaking mode. |
| `structuredReport` | `{ autoGenerateImpression?, autoGenerateRecommendations?, autoGenerateFriendlySummary? }` | `{}` | Optional structured-report auto-generation switches. |
| `suggestions` | `readonly string[]` | `[]` | Suggestion chips shown under the greeting in the empty Assistant chat. Tapping a chip sends it as a command. Blank, duplicate, and non-string entries are dropped. When omitted or empty, the chip row is hidden. Configure study-specific phrases per host or case. |
| `showFormattingToolbar` | `boolean` | `false` | Show the report preview formatting toolbar (font, size, bold, italic, underline, color, lists, indent). Hidden unless set to `true`. |
| `labels` | `{ signDisabledReason?, signedBannerText?, startNewReportLabel? }` | built-in defaults | Optional overrides for the disabled-Sign tooltip (`signDisabledReason`), the signed-report banner (`signedBannerText`), and its start-new-report button (`startNewReportLabel`). Only `signDisabledReason` is wired in the widget today. |
| `onNewReport`, `onSign`, `onPrelim`, `onSaveDraft`, `onLeaveSession`, `onSessionCreated`, `onCaseSessionOpened` | callbacks | — | Lifecycle hooks invoked as the clinician works through a report. |

### `ReportingPanel` options

`new ReportingPanel(options)` controls the host-facing panel layout state:

| Option | Type | Default | Description |
|---|---|---|---|
| `initialLayout` | `'collapsed' \| 'docked' \| 'expanded'` | `'collapsed'` | Starting layout state (the React and Web Component demos typically pass `'docked'`). |
| `available` | `boolean` | `true` | Whether the panel can open from `'collapsed'`. |
| `gate` | `() => boolean \| Promise<boolean>` | — | Optional async guard (for example sign-in check) run before leaving `'collapsed'`. |

## Lifecycle and events

When embedded via iframe, the widget communicates with the host page using the versioned embed envelope (`source: "hartren-reporting"`, `version: 1`) defined in `@hartren/reporting`:

| Event (`WidgetMessage.type`) | Payload | When it fires |
|---|---|---|
| `ready` | `{ version: 1 }` | Widget finished mounting and is ready to accept context. |
| `report.drafted` | `{ reportId }` | A structured draft was generated. |
| `report.updated` | `{ reportId }` | The clinician edited or saved the report. |
| `report.signed` | `{ reportId, studyInstanceUid? }` | The clinician signed the report. |
| `auth.required` | `{}` | No valid session token is available; host should supply a token via `@hartren/auth/frame`. |
| `measurement.focus` | `{ measurementId }` | Clinician clicked a measurement reference and the viewer should focus it. |
| `error` | `{ code, message }` | Recoverable error (for example `phi_rejected`, `unsupported_version`, `invalid_context`, or `unknown_keys_dropped`). |

## Host-to-widget commands

| Command (`HostMessage.type`) | Payload | Purpose |
|---|---|---|
| `context.set` | `{ study, templateId?, reportId? }` | Open a study (or pass `study: null` to close the active study). |
| `measurements.changed` | `{ measurements }` | Push updated viewer measurements to Reporting. |

## Authentication inside an iframe

Token handoff is intentionally separate from the launch context envelope. Use `@hartren/auth/frame` (`answerFrameTokenRequests` on the host page and `frameTokenSource` inside the Reporting frame) so short-lived tokens are delivered only to verified origins.

See [Launch Context](/guides/launch-context) for message validation rules and [Keys & Auth](/guides/keys-and-auth) for token acquisition.


## Web component (`<hartren-reporting>`)

Mount Reporting in plain HTML, Angular, Vue, or any non-React host using the `<hartren-reporting>` custom element from `@hartren/reporting-ui`:

```ts
import { registerHartrenReportingElement } from "@hartren/reporting-ui";

registerHartrenReportingElement();

const el = document.querySelector("hartren-reporting");
el.tokenSource = () => fetchShortLivedToken();
el.adapter = myViewerAdapter;
el.addEventListener("report-signed", (e) => console.log("Signed", e.detail));
```

```html
<hartren-reporting
  base-url="https://api.hartren.com/api"
  study-id="1.2.840.113619.2.55.3"
  surface="both"
  allow-sign="true"
  height="800px"
  theme-tokens='{"accent":"#d4af37"}'
></hartren-reporting>
```

- **Observed attributes**: `base-url` (or `api-url`), `study-id`, `session-id`, `report-id`, `surface` (`'reporting' | 'assistant' | 'both'`), `height`, `allow-sign`, `read-only`, `hide-brand`, `session-start-mode` (`'resume' | 'new'`), `preferred-template-id`, and `theme-tokens` (JSON map applied as `--hartren-*` CSS custom properties inside the Shadow Root).
- **JavaScript properties**: `tokenSource`, `adapter`, `assistantAgent`, `appConfig`, `themeTokens`, `styleHref`, and `styleText`.
- **Composed DOM events** (bubble across the Shadow DOM boundary): `hartren-ready`, `report-drafted`, `report-updated`, `report-signed`, `auth-required`, `hartren-error`, and `assistant-toggle-requested`.


<h2 id="sdk-embed">Embed Hartren Reporting in any web app</h2>

Install @hartren/reporting-ui, register the hartren-reporting web component, and mount Reporting in your own viewer or web app.

<video controls playsInline preload="metadata" poster="https://cdn.sanity.io/images/xafkcjt7/production/5a8a41e475efe1e1e0b5c609bf10ad995b896a01-1920x1080.jpg" style={{width: '100%', height: 'auto'}}>
  <source src="https://cdn.sanity.io/files/xafkcjt7/production/32b10cd47b6aaf978fa1170edc7c5261fd671e1b.mp4" type="video/mp4" />
  <track kind="captions" src="/captions/sdk-embed.vtt" srcLang="en" label="English" default />
</video>

## Two-frame embed (floating Assistant)

When you want the Assistant to float and drag outside the Reporting iframe bounds, mount `surface=reporting` and `surface=assistant` in separate iframes and coordinate them with `TwoFrameHostRelay` (host) and `TwoFrameClient` (guest frames) from `@hartren/reporting-ui`:

```ts
import { TwoFrameHostRelay, createDragShield } from "@hartren/reporting-ui";
import { answerFrameTokenRequests } from "@hartren/auth/frame";

const shield = createDragShield();
const relay = new TwoFrameHostRelay({
  reportingFrame: reportingIframe.contentWindow,
  assistantFrame: assistantIframe.contentWindow,
  reportingOrigin: "https://embed.hartren.com",
  onAssistantDrag: ({ dx, dy, phase }) => {
    if (phase === "start") shield.show();
    if (phase === "end") shield.hide();
    moveAssistantIframeBy(dx, dy);
  },
});
relay.start();

// Reuse relay.isAllowedSource so both verified frames can request short-lived tokens
answerFrameTokenRequests({
  allowedOrigins: ["https://embed.hartren.com"],
  isAllowedSource: (src) => relay.isAllowedSource(src),
  getToken: () => fetchShortLivedToken(),
});
```

- **Transport**: brokers a direct `MessageChannel` between Reporting and Assistant once both complete `hello`/`ready` (and re-brokers automatically if either frame reloads). Falls back transparently to host-side relaying of `tool.call` / `tool.result` with queueing and configurable timeouts when Reporting is still initializing.
- **Messages** (`source: "hartren-reporting"`, `version: 1`): `hello`, `ready`, `port.offer`, `assistant.drag`, `assistant.resize`, `assistant.setOpen`, `report.changed`, `tool.call`, `tool.result`, and `error`.
- **Resilience**: closing the Assistant iframe (`relay.setAssistantFrame(null)`) leaves the Reporting iframe operating normally.

## Try it

See both embedding surfaces in action with the built-in mock: the [Web Component demo](https://examples.hartren.com/?example=web-component), the [Iframe demo](https://examples.hartren.com/?example=iframe), and the [Two-frame embed demo](https://examples.hartren.com/?example=two-frame) for the floating Assistant in a separate iframe.

<ExampleEmbed example="web-component" title="Interactive Web Component demo" />

<ExampleEmbed example="iframe" title="Interactive Iframe demo" />

<ExampleEmbed example="two-frame" title="Interactive two-frame embed demo" />


## Theming & Custom Branding

`<hartren-reporting>` renders inside a Shadow DOM, so host page CSS does not reach the panel. Use the `theme` attribute, `--hartren-*` CSS custom properties, and the branding attributes below instead.

### Light and dark presets

The default preset is dark. Set `theme="light"` for the built-in light preset:

```html
<hartren-reporting base-url="https://api.hartren.com/api" theme="light"></hartren-reporting>
```

Changing `theme` at runtime switches the preset without remounting the panel. Removing the attribute returns to dark. The element reflects the value as `data-theme` on itself and on its shadow mount node.

### Theme tokens

Every panel color reads a `--hartren-*` custom property. Override tokens in three ways:

```html
<!-- 1. JSON attribute: keys without "--" get the --hartren- prefix -->
<hartren-reporting
  base-url="https://api.hartren.com/api"
  theme="light"
  theme-tokens='{"accent":"#0f62fe","accent-contrast":"#ffffff","surface":"#ffffff"}'
></hartren-reporting>
```

```js
// 2. JS property (overrides the same keys from the attribute)
const el = document.querySelector("hartren-reporting");
el.themeTokens = { "--hartren-accent": "#0f62fe", "--hartren-bg": "#f7f7fb" };
// Clear overrides
el.themeTokens = undefined;
```

```css
/* 3. CSS on the host element: custom properties inherit into the shadow root */
hartren-reporting {
  --hartren-accent: #0f62fe;
  --hartren-surface: #ffffff;
}
```

`theme-tokens` and `el.themeTokens` are applied as inline custom properties on the shadow mount node, so they win over both the dark defaults and the light preset.

Custom properties set on `hartren-reporting` in host CSS (method 3) inherit into the shadow root and override the dark defaults. They do not override the light preset, because the light preset declares its tokens on the shadow mount node itself, and those declarations take precedence over values inherited from the host. To change tokens while `theme="light"` is set, use `theme-tokens` or `el.themeTokens`.

| Token | Purpose | Dark default | Light preset |
|---|---|---|---|
| `--hartren-bg` | Panel background, inputs in the Assistant tray | `#10161E` | `#F3F5F8` |
| `--hartren-surface` | Header, toolbars, menus, dialogs' surrounding panels | `#1C2430` | `#FFFFFF` |
| `--hartren-surface-elevated` | Selected rows and chat bubbles | `#243140` | `#E4E9F0` |
| `--hartren-surface-subtle` | Report data column | `#171E28` | `#F8F9FB` |
| `--hartren-surface-sunken` | Section navigation | `#0C1218` | `#EAEEF3` |
| `--hartren-preview-bg` | Area around the report paper | `#1A212B` | `#E6EAF0` |
| `--hartren-border` | Subtle dividers | `rgba(236,232,224,.1)` | `rgba(28,36,48,.12)` |
| `--hartren-border-strong` | Control borders | `rgba(236,232,224,.18)` | `rgba(28,36,48,.22)` |
| `--hartren-text` | Primary text | `#F4EFE6` | `#1C2430` |
| `--hartren-text-muted` | Secondary text | `#9AA3B0` | `#4F5A68` |
| `--hartren-text-subtle` | Hints and counts | `#6E7886` | `#626D7B` |
| `--hartren-text-secondary` | Less prominent labels | `#C9D0DA` / `#D7D2C8` / `#ECE8E0` | `#3A4553` |
| `--hartren-accent` | Primary (gold) buttons, focus rings, highlights | `#C4A574` | `#8A6A34` |
| `--hartren-accent-hover` | Hover state of primary buttons | `#D1B588` | `#75592A` |
| `--hartren-accent-contrast` | Text on accent backgrounds | `#1C2430` | `#FFFFFF` |
| `--hartren-accent-text` | Accent-colored text on tinted badges | `#E2C58E` | `#75592A` |
| `--hartren-success` | Signed status | `#9FC7A4` | `#2E7D4F` |
| `--hartren-danger` | Failed save, cancel | `#E08A7A` | `#B3402F` |
| `--hartren-success-text`, `--hartren-info-text`, `--hartren-danger-text` | Candidate review badges | `#9CE3BC`, `#B4D7FA`, `#F1AEAE` | `#1F6B40`, `#1F5488`, `#A1332F` |
| `--hartren-input-bg` | Report data input background | `#fff` | `#fff` |
| `--hartren-input-text` | Report data input text | `#1C2430` | `#1C2430` |
| `--hartren-input-border` | Report data input border | `#B9B2A6` | `#B9B2A6` |
| `--hartren-overlay` | Modal backdrop | `rgba(8,10,14,.62)` | `rgba(28,36,48,.45)` |
| `--hartren-thumb-bg` | Background of image thumbnails | `#242c36` | `#DDE3EA` |
| `--hartren-accent-surface` | Tinted background of order chips and file marks | `#2A241C` | `#F6EEDF` |
| `--hartren-accent-strong` | Field labels on the report paper, paused microphone pill, finding link underlines | `#8C7350` | `#75592A` |
| `--hartren-border-color` | Base color mixed into dashed drop-zone borders, hover backgrounds, and the segmented control border | `#ECE8E0` | `#1C2430` |
| `--hartren-success-strong` | Confirm action on a draft | `#7CC49A` | `#2E7D4F` |
| `--hartren-danger-strong` | Microphone pill in the error state | `#C45C4A` | `#B3402F` |
| `--hartren-success-surface` | Tint behind accepted candidate badges | `#4AAD79` | `#4AAD79` |
| `--hartren-info-surface` | Tint behind edited candidate badges | `#629EE0` | `#3B82C4` |
| `--hartren-danger-surface` | Tint behind rejected candidate badges and the reject button hover | `#D16262` | `#C4504F` |
| `--hartren-input-placeholder` | Placeholder text in report data inputs | `#8A8F98` | `#8A8F98` |
| `--hartren-dialog-border` | Borders of inputs and buttons in dialogs | `rgba(28,36,48,.2)` | `rgba(28,36,48,.2)` |

The report paper, dialogs, and tips stay light surfaces in both presets because they represent the printed letter.

### Custom branding

Replace the logo and name in the header, or hide the brand block:

```html
<!-- Custom logo and name -->
<hartren-reporting
  base-url="https://api.hartren.com/api"
  brand-logo="/brand/clinic-logo.png"
  brand-name="Example Clinic"
></hartren-reporting>

<!-- Custom HTML or SVG branding through the brand slot -->
<hartren-reporting base-url="https://api.hartren.com/api">
  <span slot="brand" style="display:flex;align-items:center;gap:8px">
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#0f62fe"/></svg>
    <strong>Example Clinic</strong>
  </span>
</hartren-reporting>

<!-- Hide branding when the host page shows its own header -->
<hartren-reporting base-url="https://api.hartren.com/api" hide-brand></hartren-reporting>
```

```js
const el = document.querySelector("hartren-reporting");
el.brandLogo = "https://cdn.example.org/logo.png";
el.brandName = "Example Clinic";
```

```tsx
// React host using ReportCreator directly
reportCreator.init({
  appConfig: {
    baseUrl: "https://api.hartren.com/api",
    brandLogo: "/brand/clinic-logo.png",
    brandName: "Example Clinic",
    // hideBrand: true,
  },
  assistantAgent,
  getAccessToken,
});
```

| Option | Attribute | JS property / config | Description |
|---|---|---|---|
| Logo | `brand-logo` | `brandLogo` | Image URL shown instead of the Hartren mark. |
| Name | `brand-name` | `brandName` | Text shown instead of "Hartren Reporting". Also the logo's alt text. With a logo and no name, only the logo is shown. |
| Slot | `slot="brand"` on a child | — | Replaces the logo and name with the slotted content. |
| Hide | `hide-brand` | `hideBrand` | Hides the whole brand block, including custom branding. |

`brand-logo` accepts `https:` and `http:` URLs, protocol-relative URLs, relative paths, and `data:image` URLs of type png, jpeg, webp, or gif. Other values, including script URLs and SVG data URLs, are ignored and the default mark is shown. `sanitizeBrandLogoUrl(url)` is exported for hosts that want to check a URL first.

On narrow viewports (820px wide and below) the header hides the brand block, as it does for the default brand. The breakpoint follows the viewport width, not the width of the embedded panel.
