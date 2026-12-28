---
id: external-image-ai
title: External Image-AI
---

import ExampleEmbed from '@site/src/components/ExampleEmbed';

External image-AI lets results from image-analysis models that run outside Hartren reach Hartren **Reporting** as labeled candidates that a radiologist reviews. This guide covers the review model, the standards-based path (DICOM SR TID 1500 and DICOM SEG), the External AI intake API, the TypeScript SDK and OHIF viewer overlays, and the worked examples.

> **Research demonstration. Not for diagnosis or clinical use.** The examples and sample data in this guide are synthetic.

## Overview and human-in-the-loop model

Hartren does not host or run diagnostic image models. Organizations, partners, and image-AI vendors run their own models and bring the results into Hartren. Hartren is the reporting layer: it is not a diagnostic device and not a PACS.

Every result from an outside model enters Reporting as a **candidate** with review state `pending`. The radiologist reviews each candidate:

| Action | Result | Recorded audit action |
|---|---|---|
| **Accept** | The candidate is kept as the model produced it. | `accepted` |
| **Edit** | The radiologist changes the candidate's text or measurements; the original values are kept in `review.original`. | `edited` |
| **Reject** | The candidate is excluded from the report. | `rejected` |
| **Restore** | A rejected candidate returns to `pending` so it can be reviewed again. A rejected candidate must be restored before it can be accepted or edited. | `restored` |

Only **accepted** and **edited** candidates are used by **Generate**. Pending and rejected candidates stay out of the draft. Drafts assist; the radiologist reviews, edits, and signs every report.

### Provenance

Each candidate carries immutable model provenance (`provenance`):

| Field | Description |
|---|---|
| `modelName` | Name of the model or algorithm that produced the result. Required on intake. |
| `modelVersion` | Version of that model. Required on intake through the External AI API. |
| `source` | `ExternalAi` for External AI JSON, or `DicomSr` for candidates imported from a DICOM SR. |
| `producer` | Optional name of the organization or product that ran the model. |

Accepting or editing a candidate never changes its `source` or `provenance`, so the report always shows where a finding came from (for example, **From external AI · ExampleLungNet 2.1.0** or **From DICOM SR · …**).

### Reviewer audit trail

Every review decision is appended to the report's reviewer audit log with the reviewer, the time, the action, the model provenance, and before/after snapshots of the item (text, draft text, organ, severity, measurements, and review state). The log can be exported as JSON or CSV; see [Reviewer audit export](#reviewer-audit-export).

### Two ways in

| Path | Input | How it reaches Reporting |
|---|---|---|
| Standards-based | DICOM SR TID 1500 Measurement Report, optionally with DICOM SEG | The SR is parsed in the browser and its measurements and findings are added to Report Data as candidates. |
| External AI intake API | External AI JSON | A vendor backend pushes or uploads a JSON batch; the stored candidates are loaded for the study. |

Both paths produce the same candidate model: tracking identity, provenance, measurements, optional geometry, optional location, optional `draftText`, and `review.state: "pending"`.

## Standards-based path: DICOM SR TID 1500 and DICOM SEG

Algorithms that already write DICOM can deliver results without any Hartren-specific format.

- **DICOM SR TID 1500 (Imaging Measurement Report)** carries one measurement group per finding or lesion: measurements such as long axis, short axis, volume, or SUVmax, the finding site and laterality, a reference to the source image, and the algorithm identification (name, version, manufacturer), which becomes the candidate's provenance.
- **Tracking across timepoints.** A measurement group can carry a **Tracking Identifier** (human-readable, for example `L1`) and a **Tracking Unique Identifier** (a UID). When the same lesion is measured on a prior and a current study, the algorithm writes the same tracking identifiers in both SRs. Reporting matches lesions across timepoints only by these identifiers; see [Prior comparison](#prior-comparison).
- **DICOM SEG** carries the segmentation masks. A measurement group can reference its SEG segment, so selecting the candidate in Reporting can jump the viewer to the image and highlight the segment.

TID 1500 SR files are imported into Report Data as candidates, and SRs of prior studies can be added to Priors. Import, file limits, parse errors, and SR auto-detection in the OHIF Reporting panel are described in [DICOM SR Export & Import](/guides/dicom-sr#import-tid-1500-and-tid-2000).

In `@hartren/reporting`, `DicomSrTid1500Adapter` implements `ExternalAiAdapter` (`kind: 'dicom-sr'`): `supports(input)` recognizes a parsed TID 1500 input, and `load(input)` returns normalized `ExternalAiCandidate` objects with provenance taken from the algorithm identification and SEG references linked by tracking identifier.

## External AI intake API

The intake API accepts External AI JSON from a vendor backend, including models that do not write DICOM.

| Endpoint | Purpose |
|---|---|
| `POST /api/external-ai/candidates` | Push a JSON batch of candidates for one study. |
| `POST /api/external-ai/candidates/upload` | Upload a `.json` file with the same batch payload (`multipart/form-data`). |
| `GET /api/external-ai/candidates?studyInstanceUid=...` | List the candidates stored for a study. |
| `GET /api/StructuredReport/{reportId}/review-audit?format=json\|csv` | Export a report's reviewer audit log. |

All intake and audit responses are sent with `Cache-Control: no-store` and `Pragma: no-cache`.

### Authentication and the `external-ai:ingest` scope

Send the token in the `Authorization` header, as for the rest of the API (see [Keys & Auth](/guides/keys-and-auth)).

- **`external-ai:ingest`** is a tenant-scoped API scope for headless vendor integrations. A token that carries only `external-ai:ingest` can call the three candidate intake endpoints and is refused (`403`) on unrelated reporting, orders, and administration endpoints.
- Tokens with the `reporting` or `reporting.draft` scope, and tokens without scopes, can also call the intake endpoints, within the access of their user and tenant.
- The tenant is always taken from the token. The payload has no tenant field, and candidates are only stored and listed within the caller's tenant.
- The reviewer audit export is a reporting read (`reporting.read`), not part of `external-ai:ingest`.

Keep ingest keys on your server. Never put them in browser code.

### `POST /api/external-ai/candidates`

```bash
curl -sS -X POST "$HARTREN_API/api/external-ai/candidates" \
  -H "Authorization: Bearer $HARTREN_INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: vendor-run-2026-001" \
  -d '{
    "schemaVersion": "1.0",
    "studyInstanceUid": "1.2.826.0.1.3680043.10.511.3.1001",
    "candidates": [
      {
        "candidateId": "cand-001",
        "provenance": { "modelName": "ExampleLungNet", "modelVersion": "2.1.0" },
        "tracking": {
          "trackingId": "L1",
          "trackingUniqueIdentifier": "2.25.100000000000000000000000000000000000003",
          "timepoint": "current"
        },
        "measurements": [
          { "name": "Long axis", "value": 12.4, "unit": "mm" },
          { "name": "SUVmax", "value": 5.6, "unit": "{SUVbw}g/ml" }
        ],
        "geometry": {
          "kind": "seg",
          "seriesInstanceUid": "1.2.826.0.1.3680043.10.511.3.2002",
          "sopInstanceUid": "1.2.826.0.1.3680043.10.511.3.4001",
          "segmentNumber": 4
        },
        "location": { "findingSite": "Lung", "laterality": "Right" },
        "draftText": "12.4 mm pulmonary nodule in the right lung."
      }
    ]
  }'
```

#### Batch fields

| Field | Type | Description |
|---|---|---|
| `studyInstanceUid` | string | Required. DICOM UID of the study (digits and dots, at most 64 characters). |
| `schemaVersion` | string | Required. Payload schema version, for example `"1.0"` (at most 32 characters). |
| `idempotencyKey` | string | Optional. At most 128 characters. Can also be sent as the `Idempotency-Key` header. |
| `candidates` | array | Required. 1 to 500 candidates. |

#### Candidate fields

| Field | Type | Description |
|---|---|---|
| `candidateId` | string | Optional. Your identifier for the candidate; must be unique within the batch. Generated when omitted. |
| `provenance` | object | Required. `modelName` and `modelVersion` are required; `producer` is optional. `source` is always stored as `ExternalAi`. |
| `tracking` | object | Optional. `trackingId`, `trackingUniqueIdentifier`, and `timepoint` (`current` by default, or `prior`). |
| `measurements` | array | Optional. Up to 100 entries of `name` (required), `value` (a finite number), `unit`, and an optional coded `code` (`value`, `scheme`, `meaning`). |
| `geometry` | object | Optional. Where the finding is in the images: `seg`, `box`, or `slice-range`. See below. |
| `image` | object | Optional. Image reference: `studyUid` (defaults to the batch study), `seriesUid`, `sopUid`, `frame` (1 or greater), `trackingId`, `trackingUid`. |
| `location` | object | Optional. `findingSite` and `laterality`. |
| `draftText` | string | Optional. Narrative text supplied by the vendor's model for this finding. Reviewed like any other candidate. |
| `review` | object | Ignored. Every stored candidate is forced to `review.state: "pending"`, and any reviewer metadata sent by the client is removed. |

#### Geometry

| `kind` | Required fields | Optional fields | Meaning |
|---|---|---|---|
| `seg` | `seriesInstanceUid` | `sopInstanceUid`, `segmentNumber` (1 or greater), `trackingId`, `trackingUniqueIdentifier` | A segment in a DICOM SEG series or instance. |
| `box` | `seriesInstanceUid`, `sopInstanceUid`, `x`, `y`, `width`, `height` | `frameNumber` (1 or greater) | A rectangle on one image, in image pixel coordinates: `x >= 0`, `y >= 0`, `width > 0`, `height > 0`. |
| `slice-range` | `seriesInstanceUid`, `startInstanceNumber`, `endInstanceNumber` | | A range of slices: `startInstanceNumber >= 1` and `endInstanceNumber >= startInstanceNumber`. |

Any other `kind`, or an invalid UID, is rejected with `400`.

#### Idempotency

Send an `idempotencyKey` in the body, an `Idempotency-Key` header, or both with the same value. If the header and the body disagree, the request is rejected with `400`.

A retry with the same key for the same study in the same tenant returns the batch stored by the first request, with `"deduplicated": true`, and stores nothing new. Use a new key for each new set of results.

#### Response

```json
{
  "batchId": "extai-0000000000000000000000000000example",
  "studyInstanceUid": "1.2.826.0.1.3680043.10.511.3.1001",
  "schemaVersion": "1.0",
  "idempotencyKey": "vendor-run-2026-001",
  "deduplicated": false,
  "submittedAt": "2026-12-25T12:00:00Z",
  "candidates": [
    {
      "candidateId": "cand-001",
      "batchId": "extai-0000000000000000000000000000example",
      "studyInstanceUid": "1.2.826.0.1.3680043.10.511.3.1001",
      "schemaVersion": "1.0",
      "submittedAt": "2026-12-25T12:00:00Z",
      "tracking": {
        "trackingId": "L1",
        "trackingUniqueIdentifier": "2.25.100000000000000000000000000000000000003",
        "timepoint": "current"
      },
      "provenance": { "modelName": "ExampleLungNet", "modelVersion": "2.1.0", "source": "ExternalAi" },
      "review": { "state": "pending" },
      "measurements": [
        { "name": "Long axis", "value": 12.4, "unit": "mm" },
        { "name": "SUVmax", "value": 5.6, "unit": "{SUVbw}g/ml" }
      ],
      "geometry": {
        "kind": "seg",
        "seriesInstanceUid": "1.2.826.0.1.3680043.10.511.3.2002",
        "sopInstanceUid": "1.2.826.0.1.3680043.10.511.3.4001",
        "segmentNumber": 4
      },
      "location": { "findingSite": "Lung", "laterality": "Right" },
      "draftText": "12.4 mm pulmonary nodule in the right lung."
    }
  ]
}
```

### `POST /api/external-ai/candidates/upload`

Uploads a `.json` file that contains the same batch payload. The multipart form has:

| Form field | Description |
|---|---|
| `file` | Required. A non-empty `.json` file. |
| `studyInstanceUid` | Optional. Fills `studyInstanceUid` when the JSON file omits it. |
| `idempotencyKey` | Optional. Fills `idempotencyKey` when the JSON file omits it. |

If a form field and the JSON file both set `studyInstanceUid` or `idempotencyKey` and the values differ, the upload is rejected with `400`. The `Idempotency-Key` header works as for the JSON push.

```bash
curl -sS -X POST "$HARTREN_API/api/external-ai/candidates/upload" \
  -H "Authorization: Bearer $HARTREN_INGEST_TOKEN" \
  -F "file=@candidates-current.json;type=application/json" \
  -F "studyInstanceUid=1.2.826.0.1.3680043.10.511.3.1001" \
  -F "idempotencyKey=vendor-run-2026-001"
```

The response is the same batch response as the JSON push.

### `GET /api/external-ai/candidates`

```bash
curl -sS "$HARTREN_API/api/external-ai/candidates?studyInstanceUid=1.2.826.0.1.3680043.10.511.3.1001" \
  -H "Authorization: Bearer $HARTREN_INGEST_TOKEN"
```

Returns `{ "studyInstanceUid": "...", "candidates": [ ... ] }` with every stored candidate for that study in the caller's tenant. `studyInstanceUid` is required.

### Limits and errors

| Limit | Value |
|---|---|
| JSON payload | 5 MB |
| Multipart upload | 6 MB |
| Candidates per batch | 500 |
| Measurements per candidate | 100 |
| `idempotencyKey` | 128 characters |
| `schemaVersion` | 32 characters |
| DICOM UID | 64 characters |

| Status | Meaning |
|---|---|
| `200` | The stored batch, or the list of candidates. |
| `400` | Validation failed: missing or invalid `studyInstanceUid` or `schemaVersion`, empty or oversized batch, missing provenance, duplicate `candidateId`, invalid measurement or geometry, header/body or form/JSON mismatch, or a missing, empty, or non-`.json` upload file. |
| `401` | Not signed in. |
| `403` | The token lacks the required scope, or has no tenant context. |
| `429` | Rate limited; retry after the `Retry-After` header. |

Errors use the API's standard problem details format; see [Changelog & Versioning](/guides/changelog-and-versioning).

### From stored candidates to the report

Stored candidates are loaded for the study and added to a report as report items with `source: "ExternalAi"` through `POST /api/StructuredReport/StructuredReportItem`. `candidateToReportItem(candidate)` in `@hartren/reporting` converts a candidate into such an item and keeps its provenance, review state, tracking, and draft text. New candidate items always start as `pending`.

A reviewer records a decision with `PATCH /api/StructuredReport/StructuredReportItem`, for example:

```json
{ "itemID": "item-example-001", "review": { "state": "accepted" } }
```

To edit, send the changed `itemText` (the item becomes `edited`). To reject, send `"review": { "state": "rejected" }`; to restore, send `"review": { "state": "pending" }` on a rejected candidate.

## Prior comparison

:::tip[Longitudinal lesion comparison]
For the full matching contract, including how measurements inside a matched lesion are paired by standard coded `conceptCode`, how units are converted, and worked JSON and DICOM SR examples, see [Longitudinal Lesion Comparison](/guides/longitudinal-comparison).
:::

Prior comparison matches current and prior lesions **only** by tracking identity: by `trackingUniqueIdentifier` when both sides have one, otherwise by `trackingId`. It never guesses a match from size or location. A current lesion with no matching prior is labeled **"No prior match, confirm"**, so the radiologist decides whether it is new.

- **API:** `POST /api/StructuredReport/prior-comparison` compares `priorCandidates` and `currentCandidates` (or the candidates of `priorReportId` and `currentReportId`) and returns rows with `matchStatus` (`matched` or `unmatched`), `matchedBy`, `matchLabel`, and measurement deltas (`changeValue`, `changePct`).
- **SDK:** `matchCandidatesByTrackingId(prior, current, options?)` does the same comparison in the browser, and `isSameTrackedLesion(a, b)` checks one pair. `UNMATCHED_PRIOR_LABEL` is `"No prior match, confirm"`.

For algorithms that cannot share a tracking identity across timepoints, give each lesion its own identity; it then appears as "No prior match, confirm" until the radiologist confirms the correspondence.

## Reviewer audit export

`GET /api/StructuredReport/{reportId}/review-audit?format=json|csv` returns the report's reviewer audit log in chronological order. `format` defaults to `json`.

```bash
curl -sS "$HARTREN_API/api/StructuredReport/rep-example-001/review-audit?format=csv" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -o review-audit-rep-example-001.csv
```

JSON response (one entry):

```json
[
  {
    "auditId": "202612251200000000000-a1b2c3d4-review-edited",
    "candidateId": "cand-001",
    "itemId": "item-example-001",
    "reportId": "rep-example-001",
    "action": "edited",
    "reviewedBy": "user-example-001",
    "reviewedAt": "2026-12-25T12:00:00Z",
    "beforeSnapshot": { "itemType": "Finding", "itemText": "12.4 mm pulmonary nodule", "reviewState": "pending" },
    "afterSnapshot": { "itemType": "Finding", "itemText": "13.0 mm pulmonary nodule", "reviewState": "edited" },
    "provenanceSnapshot": { "modelName": "ExampleLungNet", "modelVersion": "2.1.0", "source": "ExternalAi" }
  }
]
```

CSV is returned as `text/csv` with the file name `review-audit-<reportId>.csv` and these columns:

`auditId, reportId, candidateId, itemId, action, reviewedBy, reviewedAt, modelName, modelVersion, source, producer, beforeReviewState, afterReviewState, beforeItemText, afterItemText, beforeDraftText, afterDraftText, beforeOrgan, afterOrgan, beforeSeverity, afterSeverity`

CSV follows RFC 4180. Cells that could be read as a spreadsheet formula (starting with `=`, `+`, `-`, `@`, a tab, or a carriage return, including after leading whitespace or a leading newline) are neutralized.

| Status | Meaning |
|---|---|
| `200` | The audit log. |
| `400` | `format` is not `json` or `csv`. |
| `401` / `403` | Not signed in, or no reporting read access. |
| `404` | Report not found in the caller's tenant. |

## TypeScript SDK

### `@hartren/reporting`

`ExternalAiIntakeClient` implements `ExternalAiAdapter` (`kind: 'external-ai-json'`) for the intake API:

| Method | Purpose |
|---|---|
| `push(studyInstanceUid, payload, idempotencyKey?)` | `POST /api/external-ai/candidates`. Sends the key in the body and the `Idempotency-Key` header. |
| `uploadFile(studyInstanceUid, fileOrBlob, idempotencyKey?, fileName?)` | `POST /api/external-ai/candidates/upload` as multipart form data. |
| `load(studyInstanceUid)` | `GET /api/external-ai/candidates` for the study; returns the stored candidates. |
| `supports(input)` | `true` when `input` is a DICOM UID (a Study Instance UID). |

```ts
import { ExternalAiIntakeClient, candidateToReportItem } from "@hartren/reporting";

const intake = new ExternalAiIntakeClient({
  baseUrl: process.env.HARTREN_API_URL!,      // for example https://api.hartren.com/api
  getAccessToken: () => process.env.HARTREN_INGEST_TOKEN,
});

const studyInstanceUid = "1.2.826.0.1.3680043.10.511.3.1001";

const batch = await intake.push(
  studyInstanceUid,
  {
    schemaVersion: "1.0",
    candidates: [
      {
        candidateId: "cand-001",
        provenance: { modelName: "ExampleLungNet", modelVersion: "2.1.0" },
        tracking: { trackingId: "L1", timepoint: "current" },
        measurements: [{ name: "Long axis", value: 12.4, unit: "mm" }],
        geometry: {
          kind: "box",
          seriesInstanceUid: "1.2.826.0.1.3680043.10.511.3.2001",
          sopInstanceUid: "1.2.826.0.1.3680043.10.511.3.3001",
          x: 120,
          y: 84,
          width: 42,
          height: 36,
        },
      },
    ],
  },
  "vendor-run-2026-001",
);

console.log(batch.deduplicated, batch.candidates.map((c) => c.review.state));

const stored = await intake.load(studyInstanceUid);
const items = stored.map(candidateToReportItem);
```

Reviewer audit helpers:

- `reports.fetchReviewAudit(reportId)` returns the audit entries as JSON; `reports.fetchReviewAudit(reportId, "csv")` returns the CSV text.
- `exportReviewAuditUrl(baseUrl, reportId, format?)` builds the export URL. It never includes a token; send the token in the `Authorization` header.

```ts
import { createReportingClient, exportReviewAuditUrl } from "@hartren/reporting";

const client = createReportingClient({ baseUrl, getAccessToken, session });
const entries = await client.reports.fetchReviewAudit(reportId);
const csv = await client.reports.fetchReviewAudit(reportId, "csv");
const csvUrl = exportReviewAuditUrl(baseUrl, reportId, "csv");
```

Other exports used with external image-AI: `DicomSrTid1500Adapter`, `candidateToReportItem`, `isCandidateReviewed`, `formatModelProvenanceLabel`, `isSameTrackedLesion`, `matchCandidatesByTrackingId`, and the types `ExternalAiCandidate`, `ModelProvenance`, `TrackingIdentity`, `ReviewDecision`, `ExternalAiGeometry` (`SegRef`, `BoundingBox`, `SliceRange`), and `ReviewerAuditEntry`.

### OHIF extension

The OHIF Reporting extension's `OhifViewerAdapter` can show a candidate's geometry in the active viewport:

| Geometry | What the viewer does |
|---|---|
| `seg` | Loads or highlights the referenced DICOM SEG segment, found by series, SOP instance, segment number, or tracking identifier. |
| `box` | Navigates to the referenced image (and frame) and draws the rectangle. The box is projected from image coordinates to the canvas, follows zoom, pan, and resize, and is not drawn if the target image cannot be displayed. |
| `slice-range` | Navigates to the middle slice of the range and shows a "Slices *start*–*end*" label. |

- `showOverlay(geometry)` shows an overlay and replaces any overlay already shown. `clearOverlay()` removes it and undoes only what the overlay changed.
- `overlayRenderer` (adapter option) optionally replaces the built-in box and slice-range drawing with your own renderer.
- `registerRefinementHook(hook)` registers an optional interactive refinement provider. A `RefinementHook` receives the candidate and an optional click (`point`) or `box` prompt and returns refined geometry and measurements.
- Refinement is **off by default**. It runs only when the adapter is created with `enableRefinement: true` and at least one hook is registered; otherwise `invokeRefinement(...)` returns `null`. A provider that fails is skipped and never interrupts the viewer. Use a provider whose license allows commercial use, such as an Apache-2.0 model.
- Any refined result is still a candidate for the radiologist to review.

## Worked examples

### Browser demo and headless push script

The [External Image-AI demo](https://examples.hartren.com/?example=external-image-ai) in the [Hartren SDK examples](https://github.com/Hartren/sdk-examples) shows External AI JSON and DICOM SR TID 1500 intake, prior comparison, **Accept**, **Edit**, **Reject**, and **Restore**, **Generate** from reviewed candidates only, and the reviewer audit export as JSON or CSV.

<ExampleEmbed example="external-image-ai" title="Interactive External Image-AI demo" />

The same repository has a headless Node.js script, `external-image-ai/src/push-candidates.ts`, that pushes sample payloads to `POST /api/external-ai/candidates` with an `Idempotency-Key` and repeats the push to show deduplication:

```bash
git clone https://github.com/Hartren/sdk-examples.git
cd sdk-examples
npm install
npm run example:external-ai    # built-in mock
```

To push to your Hartren API, set `HARTREN_API_URL` and `HARTREN_INGEST_TOKEN` (never commit the token):

```bash
HARTREN_API_URL=<your-hartren-api-url>/api HARTREN_INGEST_TOKEN=<your-ingest-key> \
  node --experimental-strip-types external-image-ai/src/push-candidates.ts
```

### Python reference runner

A standalone Python reference runner shows the model side of the pipeline. It segments organs and lesions with commercial-safe models, computes measurements with deterministic Python (long axis, short axis, volume, SUVmax), and writes, for each timepoint:

- de-identified source series (in synthetic mode, a generated CT+PET phantom),
- DICOM SEG with organ and lesion segments,
- DICOM SR TID 1500 with tracking identifiers and algorithm identification,
- `candidates.json`, an External AI JSON payload with every candidate `pending`,

plus `comparison.json` with prior comparison rows. Synthetic mode runs on CPU without downloading model weights:

```bash
demo-image-ai run --synthetic --out ./output
```

It can optionally push `candidates.json` to `POST /api/external-ai/candidates`, reading the API URL from `--api-url` and the ingest token from `HARTREN_INGEST_TOKEN`.

### Commercial-safe licensing

The reference runner is MIT licensed and uses only permissive or attribution-only components: Apache-2.0, MIT, BSD, CC0, and CC-BY. Model weights are not bundled; they are downloaded by the upstream tools on first use. Examples of allowlisted models are TotalSegmentator open tasks and the nnU-Net framework (Apache-2.0), the nnU-Net LIDC-IDRI lung nodule model (CC-BY-3.0), and the nnU-Net ISLES 2022, UPENN-GBM, and SPIDER models (CC-BY-4.0). Models outside the allowlist are refused. Check the license of every model and dataset you use, and use only public, de-identified data for testing.

> **Research demonstration. Not for diagnosis or clinical use.**

## Related

- [DICOM SR Export & Import](/guides/dicom-sr)
- [Adapter Guide](/guides/adapter)
- [Keys & Auth](/guides/keys-and-auth)
- [Interactive Examples](/guides/examples)
