---
id: dicom-sr
title: DICOM SR Export & Import
---

import ExampleEmbed from '@site/src/components/ExampleEmbed';

DICOM Structured Reports (SR) carry measurements and report text in a standard DICOM object that a PACS or viewer can store and display. This guide covers how Hartren **Reporting** exports a report as a TID 1500 Measurement Report, imports TID 1500 and TID 2000 Structured Reports into a report, and keeps confirmed links between findings and viewer measurements through draft generation and export.

| Capability | Where it runs | REST endpoints |
|---|---|---|
| Export a report as a TID 1500 DICOM SR (`.dcm`) | Server | `POST /api/StructuredReport/DicomSr` |
| Store the exported SR in a DICOMweb archive (STOW-RS) | Server | `POST /api/StructuredReport/DicomSr/StowRs` |
| Import a DICOM SR into Report Data or Priors | Browser (the file is parsed locally) | `POST` / `PATCH /api/StructuredReport/StructuredReportItem` |
| Finding-measurement links | Browser and server | Report item `links` on findings |

Export never signs or changes the report. Drafts assist; a human clinician reviews and signs every report.

## Export: TID 1500 Measurement Report

### Download a `.dcm` file

`POST /api/StructuredReport/DicomSr?session=<session>` takes the report id and optional study metadata, and returns a DICOM Part 10 file (`application/dicom`) as an attachment.

```bash
curl -sS -X POST "$HARTREN_API/api/StructuredReport/DicomSr?session=sess-example-001" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -H "Content-Type: application/json" \
  -H "Accept: application/dicom" \
  -d '{"structuredReportId": "rep-example-001"}' \
  -o hartren-sr.dcm
```

The request body is:

| Field | Type | Description |
|---|---|---|
| `structuredReportId` | string | Required. The report to export. |
| `metadata` | object | Optional study and patient metadata supplied by the viewer, used when the report has no order header. Values are written as given and never invented when missing. |

`metadata` accepts `studyInstanceUid`, `accessionNumber`, `patientName`, `patientId`, `patientBirthDate`, `patientSex`, `studyDate`, `studyTime`, `studyDescription`, `frameOfReferenceUid`, `sopClassUids` (a map of referenced SOP Instance UID to SOP Class UID), `seriesInstanceUids` and `frameOfReferenceUids` (maps keyed by SOP Instance UID).

The export needs a valid Study Instance UID, from the report, or from a measurement's Study UID, before falling back to `metadata.studyInstanceUid`. Without one, both export endpoints return `400` with the error `study_instance_uid_required`.

The response is the binary file. Response headers:

| Header | Value |
|---|---|
| `Content-Type` | `application/dicom` |
| `Content-Disposition` | Attachment; the file name is `hartren-sr-<yyyyMMdd-HHmm>.dcm`, or `hartren-sandbox-sr-<yyyyMMdd-HHmm>.dcm` in the Sandbox. |
| `Cache-Control` | `no-store` |
| `X-Hartren-DicomSr-SopInstanceUid` | SOP Instance UID of the generated SR. |
| `X-Hartren-DicomSr-SeriesInstanceUid` | Series Instance UID of the generated SR. |
| `X-Hartren-Sandbox` | `true` when the SR carries the Sandbox watermark, otherwise `false`. |

| Status | Meaning |
|---|---|
| `200` | The SR file. |
| `400` | `structuredReportId` is missing, or no valid Study Instance UID is available (`study_instance_uid_required`). |
| `401` / `403` | Not signed in, or the token lacks reporting access. |
| `404` | Report not found. |

In the Reporting UI, the file is available as **DICOM SR** in the Download menu.

### What the SR contains

The file is a DICOM Comprehensive 3D SR (SOP Class UID `1.2.840.10008.5.1.4.1.1.88.34`) encoded as Explicit VR Little Endian, with the root template TID 1500 (*Imaging Measurement Report*).

- **Observation context.** Two observers are recorded. The first is a *Person* observer; when the report has an author, the author's name is written as the Person Observer Name. The second is a *Device* observer (TID 1004, Device Observer Identifying Attributes) that identifies Hartren Reporting: Device Observer UID `1.3.6.1.4.1.68283.1.2`, Device Observer Name `Hartren Reporting`, Device Observer Manufacturer `Hartren`, and Device Observer Model Name `Hartren Reporting`.
- **Image Library.** Every image referenced by a measurement or by a finding-measurement link is listed once. Rejected links are skipped, and on a signed report only confirmed (`linked`) links are used.
- **Imaging Measurements.** Each measurement becomes a Measurement Group with:
  - a **Tracking Identifier**: the measurement's stored tracking id; if there is none, the measurement name when it is not a generic tool name (such as `Length`, `Bidirectional`, or `EllipticalROI`); otherwise a short label taken from the linked finding; otherwise the measurement's item id; otherwise `Measurement <n>`;
  - a **Tracking Unique Identifier**, always written: the measurement's stored UID when it has a valid one, otherwise a deterministic UID under the registered Hartren OID root (`1.3.6.1.4.1.68283.1.4.N`) derived (SHA-256) from the report id and the measurement's item id, or from its position when it has no item id. Exporting the same report again gives each measurement the same Tracking Unique Identifier;
  - a **Comment** (121106, DCM) text: the text of the finding linked to that measurement, or the measurement name and location when there is no link. Earlier exports wrote this text as Finding (121071, DCM);
  - the numeric value with its UCUM unit. Long Axis, Short Axis and SUV use their own concepts and units, and a bidirectional measurement is written as both axes;
  - the measurement's spatial coordinates: 2D `SCOORD` with `SELECTED FROM` the source image when the measurement lies on one image (the default), otherwise `SCOORD3D` when a Frame of Reference UID is known, otherwise only the referenced image. Each measurement has one inference source;
  - the structured Finding Site code of the measurement, when it has one.
  - A measurement without a numeric value is written as a comment.
  - A confirmed link whose measurement row was deleted is still exported, from the link's saved snapshot.
- **Qualitative Evaluations.** The report's findings (a finding already written as the **Comment** of a linked measurement is not repeated), impressions, and recommendations, followed by the report body as plain text, split by section: procedure or technique as *Current Procedure Descriptions*, clinical information, indication, or history as *History*, comparison as *Previous Findings*, and other sections as comments titled with the section name. The body's Findings section is included only when the report has no finding items, and its Impression and Recommendation sections only when the report has no impression or recommendation items. Key image sections are left out. Repeated section headings and empty labels are removed.
- **Completion and verification.** A signed report is `COMPLETE` / `UNVERIFIED`; an unsigned report is `PARTIAL` / `UNVERIFIED`. Signed exports are not marked `VERIFIED`, because verification requires a verifying observer and organization, which the export does not record.
- **Identifiers.** Patient name, patient id, accession number, Study Instance UID, and referenced SOP UIDs are copied from the report, its order header, or `metadata`; missing values are left empty. Study Date and Study Time come from `metadata` when given, otherwise they are the export date and time (UTC). Patient birth date, patient sex, and study description come from `metadata` only. The UIDs Hartren generates use the registered Hartren OID root `1.3.6.1.4.1.68283` (see [Hartren DICOM UID root](#hartren-dicom-uid-root)).
- **Sandbox.** An SR exported from a Sandbox tenant carries `SANDBOX — NOT FOR CLINICAL USE` as a top-level comment and in the series description. See [Sandbox](/guides/sandbox).

### Hartren DICOM UID root

Hartren LLC is registered with IANA as Private Enterprise Number 68283. DICOM SR exports derive every UID that Hartren generates from the registered root `1.3.6.1.4.1.68283`:

| OID | Use |
|---|---|
| `1.3.6.1.4.1.68283` | Hartren LLC (IANA PEN 68283) |
| `1.3.6.1.4.1.68283.1` | DICOM |
| `1.3.6.1.4.1.68283.1.1` | Implementation Class UID (0002,0012), Implementation Version Name `HARTREN_SR_1` |
| `1.3.6.1.4.1.68283.1.2` | Device Observer UID (121012, DCM), Hartren Reporting |
| `1.3.6.1.4.1.68283.1.3.N` | Generated SR SOP Instance UID and Series Instance UID (random `N`) |
| `1.3.6.1.4.1.68283.1.4.N` | Generated Tracking Unique Identifier (112040, DCM) for a measurement without a stored Tracking UID (deterministic `N`) |
| `1.3.6.1.4.1.68283.2` and above | Unassigned, reserved for future Hartren use |

`N` is a 128-bit unsigned integer written in decimal, so a generated UID is at most 61 characters. A derived Tracking UID is deterministic: exporting the same report again gives each measurement the same Tracking UID. A Tracking UID already stored on a measurement is written unchanged. Study Instance UIDs and referenced image UIDs come from the study and are never generated or changed.

Earlier exports used `2.25.<UUID>` UIDs, with Implementation Class UID `2.25.248914056235147539249431297630512183101` and Device Observer UID `2.25.167005870502236183675450677396692496664`. Import recognizes Hartren exports by either Device Observer UID.

### OHIF: DICOM SR on Sign

In the OHIF Reporting panel, signing the report does not add the generated SR to the viewer's display sets. When STOW-RS write-back is configured, it runs after Sign. Downloading **DICOM SR** from the Download menu saves the file.


### Optional STOW-RS write-back

`POST /api/StructuredReport/DicomSr/StowRs?session=<session>` generates the same TID 1500 SR and stores it in a DICOMweb archive with STOW-RS (`multipart/related; type="application/dicom"`). It sends the SR to `<stowRsUrl>/studies`, or to `<stowRsUrl>/studies/<StudyInstanceUID>` when the study UID is known. A query string on `stowRsUrl` is kept at the end.

```bash
curl -sS -X POST "$HARTREN_API/api/StructuredReport/DicomSr/StowRs?session=sess-example-001" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -H "Content-Type: application/json" \
  -d '{
    "structuredReportId": "rep-example-001",
    "stowRsUrl": "https://pacs.example.org/dicom-web"
  }'
```

| Field | Type | Description |
|---|---|---|
| `structuredReportId` | string | Required. The report to export. |
| `stowRsUrl` | string | Required. The archive's DICOMweb base URL. It must be an `https://` URL. |
| `authorizationHeader` | string | Optional `Authorization` header value to send to the archive, for example a user-delegated `Bearer` token. A value containing a line break is refused. |
| `metadata` | object | Optional, same as for the download endpoint. |

The response is JSON:

```json
{
  "stored": true,
  "statusCode": 200,
  "sopInstanceUid": "1.3.6.1.4.1.68283.1.3.100000000000000000000000000000000000001",
  "seriesInstanceUid": "1.3.6.1.4.1.68283.1.3.100000000000000000000000000000000000002",
  "sandbox": false,
  "error": null
}
```

| Status | Meaning |
|---|---|
| `200` | The request was processed. Check `stored`: it is `false` when the URL is not `https://` (`statusCode` `400`), the archive rejected the SR (`statusCode` is the archive's status), or the archive could not be reached (`statusCode` `502`). `error` explains why. |
| `400` | `structuredReportId` or `stowRsUrl` is missing, or no valid Study Instance UID is available (`study_instance_uid_required`). |
| `403` | STOW-RS write-back is not included in the workspace's plan, or the tenant is a Sandbox tenant. The body is `{ "error": "plan_required", "message": ... }`. |
| `404` | Report not found. |
| `503` | STOW-RS write-back is not configured on the server. The body is `{ "error": "stow_rs_unavailable", "message": ... }`. |

STOW-RS write-back is available on paid workspaces and is disabled in the Sandbox. Downloading the `.dcm` file and the OHIF client-side display set are available on every plan. A failed write-back never un-signs or changes the report.

In OHIF, write-back runs after Sign when the viewer configuration sets `window.config.reporting.dicomSr.stowRsUrl`. If the viewer has a user-delegated authorization header, it is passed as `authorizationHeader`. A failure is shown as a warning; the report remains signed.

### Try export

<ExampleEmbed example="dicom-sr-export" title="Interactive DICOM SR export demo" />

## Import: TID 1500 and TID 2000

Import runs in the browser: the `.dcm` file is parsed locally and is not uploaded. Supported files are up to 10 MB and use one of the SR SOP classes Basic Text SR, Enhanced SR, Comprehensive SR, or Comprehensive 3D SR. The parser recognizes two templates:

- **TID 1500 Measurement Report**: measurements (name, value, unit, finding site, laterality, tracking identifiers, referenced image) and qualitative findings.
- **TID 2000 Basic Text SR**: text sections of a prior report.

### Import into Report Data

In the Reporting UI, drop or choose a `.dcm` file in the **DICOM SR import** area of Report Data. Each measurement and qualitative finding from a TID 1500 SR is added as an **unverified candidate** item with `source: "DicomSr"`, shown with a **From DICOM SR** badge.

TID 1500 import reads finding text written as Finding (121071, DCM) and, for Hartren exports, finding text written as Comment (121106, DCM). Imported measurements keep their series from the evidence sequence, their geometry, and their Long Axis, Short Axis or SUV concept.

Each imported candidate starts with `review.state: "pending"`. The clinician then reviews each candidate:

- **Accept** keeps the candidate as imported and sets `review.state` to `accepted`.
- **Edit** changes the candidate's text or measurements and sets `review.state` to `edited`. The values before the first edit are kept in `review.original`.
- **Reject** sets `review.state` to `rejected`. A rejected candidate stays in a collapsed Rejected list and can be restored to `pending` until the report is signed.
- **Restore** returns a rejected candidate to `pending`.

Accepting or editing a candidate does not change its `source` (`"DicomSr"`) or its model provenance, so the **From DICOM SR** badge stays on the item. Only accepted and edited candidates are used by Generate. See [External Image-AI](/guides/external-image-ai) for the review model and the reviewer audit trail.

A TID 2000 text report dropped here is not imported; the UI asks you to drop it in Prior reports instead. Importing the same SR again does not duplicate items that are already in Report Data (matched by tracking UID and name, or by name, value, and unit), and never overwrites edits.

To import from your own integration:

1. Parse the file in the browser.
2. Add each candidate with `POST /api/StructuredReport/StructuredReportItem?session=<session>&structuredReportId=<reportId>`:

```json
{
  "itemType": "Measurement",
  "itemText": "{\"name\":\"Long Axis\",\"value\":\"12.4\",\"unit\":\"mm\",\"location\":\"Right upper lobe\",\"trackingUid\":\"2.25.100000000000000000000000000000000000003\"}",
  "source": "DicomSr"
}
```

A measurement's `itemText` is a JSON object with `name`, `value`, `unit`, and, when present, `location`, `studyUid`, `seriesUid`, `sopUid`, `frame`, `trackingId`, and `trackingUid`. A qualitative finding is added with `itemType: "Finding"` and the finding text.

| Parse error | Message |
|---|---|
| `too_large` | The DICOM SR file is too large. The limit is 10 MB. |
| `not_dicom` | That file could not be read as a DICOM (.dcm) file. |
| `not_sr` | That DICOM file is not a Structured Report (SR). |
| `unsupported_template` | Only TID 1500 Measurement Reports and TID 2000 Basic Text SRs are supported. |
| `empty_sr` | No measurements or report text were found in that DICOM SR. |

### Import into Priors

Prior reports accept PDF, `.txt`, and DICOM SR (`.dcm`) files. A DICOM SR prior (TID 1500 or TID 2000) is converted in the browser to plain text that starts with `DICOM SR Prior (TID 1500 Measurement Report)` or `DICOM SR Prior (TID 2000 Basic Text SR)`, followed by the study date, study description, title, measurements, and findings or text sections. The text is saved as a `PriorReport` item with `source: "DicomSr"`, limited to 200,000 characters. The draft reads prior text; the report itself never shows it.

### OHIF: SR auto-detection

The OHIF Reporting panel checks the display sets of the open study and its linked priors, and refreshes when display sets are added, changed, or removed. An SR that the panel generated itself is skipped. Each detected TID 1500 or TID 2000 SR is listed in a **DICOM SR detected** banner:

- An SR of the current study (same Study Instance UID) can be loaded **into Report Data** as unverified candidates.
- An SR of a prior study can be loaded **into Priors**.
- When the study UIDs are unknown, a TID 1500 SR is treated as current and a TID 2000 SR as a prior.

Each detected SR can be dismissed.

DICOM SR TID 1500 is also the standards-based path for results from outside image-AI models, with tracking identifiers for prior comparison and DICOM SEG masks for viewer highlighting. See [External Image-AI](/guides/external-image-ai).

:::tip[Longitudinal lesion comparison]
Tracking Identifier (`112039`, DCM) and Tracking Unique Identifier (`112040`, DCM) identify the same lesion across timepoints, and each measurement's `ConceptNameCodeSequence` identifies what was measured. See [Longitudinal Lesion Comparison](/guides/longitudinal-comparison) for the matching rules, metric pairing, unit conversion, and examples.
:::

### Try import

<ExampleEmbed example="dicom-sr-import" title="Interactive DICOM SR import demo" />

## Finding-measurement links

A finding in Report Data can be linked to a viewer measurement. Each link on a finding (`links` on the finding item) has a `linkId`, the `measurementItemId`, and a `state` such as `linked`, `suggested`, or `rejected`. Links can be changed with the `links` field of `PATCH /api/StructuredReport/StructuredReportItem`.

After **Generate**, each sentence of the draft that renders a finding linked to a viewer measurement is wrapped in a link span:

```html
<span class="finding-link" data-finding-link="<linkId>" data-finding="<findingId>"
      data-measurement="<measurementId>" data-link-state="linked">
  A 12 mm nodule is present in the right upper lobe.
</span>
```

- Only links the report already has (`linked` or `suggested`) are written. A value that was never measured in the viewer stays plain text.
- The span is part of the report body, so it is saved with the draft and kept when the report is signed.
- If the clinician edits the sentence so its size no longer matches the measurement, the span is flagged with `data-link-mismatch="true"` instead of being kept or dropped silently. The flag clears if the sentence matches again.
- On the next Generate, a span whose link or measurement no longer exists is removed, and its text stays.
- Clicking a linked sentence shows the measurement and its key image.

### Links in exports

- **HTML, PDF, print, and copy:** the link spans stay in the exported report. A flagged link is marked in words with `[linked value edited]`.
- **DICOM SR:** a measurement linked to a finding carries that finding's text as its **Finding** item. Rejected links are never exported; on a signed report only confirmed (`linked`) links are exported. A confirmed link whose measurement was deleted is exported from the link's snapshot.

### Try finding-measurement links

<ExampleEmbed example="dicom-sr-finding-links" title="Interactive finding-measurement links demo" />

## SDK and client methods

The public SDK packages call the reporting API; the DICOM SR features are used through the endpoints above. The Reporting UI and the OHIF Reporting panel use these client calls:

| Client | Method | Purpose |
|---|---|---|
| Reporting UI (`@hartren/reporting-ui`) | `exportDicomSr(metadata?)` | Calls `POST /api/StructuredReport/DicomSr` for the open report and returns `{ blob, fileName, sopInstanceUid, seriesInstanceUid, sandbox }`. |
| OHIF Reporting panel | `exportDicomSr({ download?, displaySetService? })` | Exports the SR, optionally downloads it, and builds the client-side display set. |
| OHIF Reporting panel | `stowDicomSr(stowRsUrl, { authorizationHeader?, displaySetService? })` | Calls `POST /api/StructuredReport/DicomSr/StowRs`. |
| OHIF Reporting panel | `importDicomSrFileToReportData(file)`, `importDicomSrToReportData(parsed)`, `importDicomSrToPriors(parsed)` | Parse and import a DICOM SR. |
| OHIF Reporting panel | `acceptDicomSrItem(itemID)` | Accepts a candidate (`review.state: "accepted"`) and keeps its `source: "DicomSr"` and model provenance. |

The Reporting widget's embed events are unchanged; see [Widget Guide](/guides/widget#lifecycle-and-events).

## API reference

- [Export report as DICOM SR (TID 1500)](/api/export-report-as-dicom-sr-tid-1500)
- [Store DICOM SR via STOW-RS](/api/store-dicom-sr-via-stow-rs)
- [Add a report item](/api/add-a-report-item)
- [Update a report item](/api/update-a-report-item)
- [Documents & Export](/guides/documents-and-export)

