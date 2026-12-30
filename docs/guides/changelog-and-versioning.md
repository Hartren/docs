---
id: changelog-and-versioning
title: Changelog & Versioning
---

Hartren uses dated API versions, additive evolution, and standardized RFC 9457 error responses so client integrations stay predictable.

## API version header (`Hartren-Version`)

Send the `Hartren-Version` header on every API request:

```http
Hartren-Version: 2026-12-14
```

- **Current version**: `2026-12-14`
- **Additive changes**: New optional fields, new endpoints, and new enum values may be added without bumping the version date.
- **Unknown or malformed date**: Sending an unsupported or malformed `Hartren-Version` returns `400 Bad Request`.
- **Compatibility**: When a breaking change is ever required, it will ship under a new date while older supported dates continue to be served through a documented deprecation window.

## Standard error envelope (RFC 9457)

Every error response from the public API uses `Content-Type: application/problem+json` with a stable machine-readable `code` and a `requestId`:

```json
{
  "type": "about:blank",
  "title": "Not Found",
  "status": 404,
  "detail": "Template not found.",
  "code": "not_found",
  "requestId": "4f1c2e0a9b7d4c3e8a6f5b2d1c0e9f8a"
}
```

- **`code`**: Stable `snake_case` machine identifier (for example `not_found`, `access_denied`, `auth_required`, `rate_limited`, `validation_failed`).
- **`requestId`**: Matches the `Hartren-Request-Id` response header. Include it when reporting an issue to Hartren support.
- **`errors`**: Optional field-level validation map on `400` responses.
- **OAuth endpoints**: `POST /api/oauth/token` and `POST /api/Token/user-exchange` also preserve RFC 6749 `error` and `error_description` fields.

## Changelog

### 2026-12-30

- `@hartren/reporting@0.4.1`: added `missing-indication`, `unanswered-indication`, and `missing-comparison` to `ReportCheckCategory`, shared per-category Report Check status helpers (`parseReportCheckResult`, `summarizeReportCheckCategories`), and shared export header metadata/HTML helpers (`ExportHeaderConfig`, `resolveExportHeaderMetadata`, `renderExportHeaderHtml`, `injectExportHeaderIntoHtml`) plus optional `header` and `studyMetadata` fields on the report model.
- `@hartren/reporting-ui@0.5.1`: added an expandable per-category Report Check breakdown (`Show categories` / `Hide categories`) with `missing-indication`, `unanswered-indication`, and `missing-comparison` support, configurable `exportHeader` on PDF, HTML, and print exports, updated default template Impression guidance, and improved light-theme contrast in the Report Check breakdown.
- `@hartren/ohif-reporting-extension@0.4.1`, released together with `@hartren/ohif-assistant-extension@0.4.1` and `@hartren/ohif-reporting-mode@0.4.1`: added the expandable per-category Report Check breakdown, optional `window.config.hartren.reporting.exportHeader` support for PDF/HTML/print exports, an opt-in v1 `postMessage` host bridge (`playgroundBridge`) with passive spotlight ring and `data-tour` landmarks, removed the split-button chevron dot badge, and fixed Report preview Copy button alignment, contextual toolbar focus handling, plain field deletion, Generate pending indicator, and linked measurement Key image updates.

### 2026-12-29

- `@hartren/reporting@0.4.0`: FHIRcast content sharing keeps the hub measurements saved in a report when it is reopened, and `FhircastSession.hubReferencesFor(study)` and `hubReferencesOf(context)` return the patient and ImagingStudy references the hub used for the followed study, so they can be saved with a report created for it.
- `@hartren/reporting-ui@0.5.0`: Report Check with flags for synced measurements that no finding references, an on-demand **Check report** action and an optional **Auto-check before Sign** preference; automatic template recommendation with a **Suggested** section and a dismissible suggestion banner on new reports; AI content highlights in the report preview; and an optional `composerReplacement` for `AssistantChat`. A report created for a study opened through FHIRcast stores the Study Instance UID, and DICOM SR import keeps Finding Site codes and measurement geometry.
- `@hartren/ohif-reporting-extension@0.4.0`, released together with `@hartren/ohif-assistant-extension@0.4.0` and `@hartren/ohif-reporting-mode@0.4.0`: Reporting panel presentation options, Single view and Split view, Report Check, template recommendation, AI content highlights, a contextual formatting toolbar, a compact header with one notice row, the signed-report presentation, and OHIF Viewer 3.14 compatibility.

### 2026-12-28

- `@hartren/reporting-ui@0.4.2`: the report preview formatting toolbar is shown by default, field labels are locked so they cannot be deleted while typing in a field, and prior lesion comparison shows suggested prior matches with **Link to prior**, **Not a match**, and **Unlink** actions plus a manual **Link to prior…** picker. DICOM SR TID 1500 import keeps the structured Finding Site coded concept as `findingSiteCode`.
- `@hartren/ohif-reporting-extension@0.3.2`, released together with `@hartren/ohif-assistant-extension@0.3.2` and `@hartren/ohif-reporting-mode@0.3.2`: suggested prior matches and manual Link to prior in Report data, a resizable docked Reporting panel, DICOM SR model provenance and slice and segment references, an optional `noticeBanner`, the two-study compare layout with linked slice scrolling, and the formatting toolbar shown by default with locked field labels.

### 2026-12-26

- `@hartren/assistant-js@4.0.2`: turning the Assistant off with `enable(false)` now stops listening and speaking, `AssistantWidgetResult.result` is required, and the README describes semantic versioning.
- `@hartren/reporting-ui@0.4.1`: Template Builder improvements, including an editable Default value for text, date, and time fields, unsaved-change tracking with Save draft, viewport-clamped Add menus, and a Delete group confirmation for inline field groups.
- `@hartren/ohif-reporting-extension@0.3.1`, released together with `@hartren/ohif-assistant-extension@0.3.1` and `@hartren/ohif-reporting-mode@0.3.1`: a visible line when a typed message is dropped while the viewer is hidden, and signed-report links on the order card when different reports answered different orders.

### 2026-12-25

- `@hartren/reporting@0.3.0`: external image-AI candidate, provenance, tracking, and DICOM SR TID 1500 models; the `ExternalAiIntakeClient` intake client; and review-audit export helpers.
- `@hartren/reporting-ui@0.4.0`: external image-AI and DICOM SR candidate review (Accept, Edit, Reject, Restore) with provenance badges, lesion comparison by tracking identity, admin batch `.zip` template import, a fix for the header date overlapping the status pill at narrow container widths, and `--hartren-*` theming with a light preset and custom branding for `<hartren-reporting>`.
- `@hartren/ohif-reporting-extension@0.3.0`, released together with `@hartren/ohif-assistant-extension@0.3.0` and `@hartren/ohif-reporting-mode@0.3.0`: candidate review controls in Report data, candidate jump and `box`, `seg`, and `slice-range` overlays, and a fix so typing in the report document does not trigger viewer shortcuts.
- Public API: external AI candidate intake (`POST /api/external-ai/candidates`, `POST /api/external-ai/candidates/upload`, `GET /api/external-ai/candidates`), prior comparison (`POST /api/StructuredReport/prior-comparison`), and reviewer audit export (`GET /api/StructuredReport/{reportId}/review-audit`).

### 2026-12-24

- Added the [SDK Architecture](/guides/architecture) guide covering package layers, licensing, domain models, and embedding flows.
- Added the `<hartren-reporting>` Custom Element web component and two-frame embed (`TwoFrameHostRelay` / `TwoFrameClient`) in `@hartren/reporting-ui@0.3.0`.
- Aligned `@hartren/assistant-js@4.0.1` and `@hartren/auth@0.3.2` under the Hartren Commercial SDK License alongside `@hartren/reporting@0.2.0`.

### 2026-12-14 (v0 SDK release)

- Published the 51-endpoint public OpenAPI specification (`/swagger/public/swagger.json`) with request/response examples and RFC 9457 error definitions.
- Consolidated template generation onto `POST /api/StructuredReport/Generate` and template management onto `/api/StructuredReportTemplate`.
- Added dated `Hartren-Version: 2026-12-14` contract and `Hartren-Request-Id` response headers.
- Released initial `@hartren/reporting`, `@hartren/auth`, Reporting UI, and `@hartren/assistant-js` SDK surface.

### Developer portal: Sandbox and Production

- The developer portal now describes one API host, `https://api.hartren.com`, with an opt-in Sandbox tenant next to your Production tenant. See [Sandbox](/guides/sandbox).
- The Reporting UI package is published as `@hartren/reporting-ui`, replacing `@hartren/radreport-template-builder`. See [Install the SDK](/guides/install).
- Refreshed the public OpenAPI specification from `https://api.hartren.com`; OAuth URLs now use `https://accounts.hartren.com`.
- Added the install page, the interactive examples page, a favicon, and `robots.txt`.
