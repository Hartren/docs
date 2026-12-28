---
id: documents-and-export
title: Documents & Export
---

import ExampleEmbed from '@site/src/components/ExampleEmbed';

After a clinician finalizes a report, downstream systems such as the EHR, RIS, or a referring-provider portal need the result. This guide shows how to retrieve a finalized report from the public API as structured JSON or as rendered HTML, how report images are fetched, and how the **Document** endpoint extracts text from supporting documents such as prior reports.

## Report lifecycle

| Status (`letterStatus`) | Set by | Meaning |
|---|---|---|
| `draft` | `POST /api/StructuredReport/SaveDraft` | Work in progress. |
| `prelim` | `POST /api/StructuredReport/Prelim` | Preliminary report, still editable. |
| `signed` | `POST /api/StructuredReport/Sign` | Final report. The signed report is locked in the Reporting UI and can no longer be edited. |

Drafts assist; a human clinician reviews and signs every report. Export finalized results only after `letterStatus` is `signed`, unless your workflow explicitly accepts preliminary reports.

### Addenda

A signed report stays locked in the Reporting UI. Addenda are available today only through the API, with `POST /api/StructuredReport/Addendum`, and only where the `Reporting:Addendum` feature is enabled for the deployment; otherwise the endpoint returns `404` (`feature_disabled`). An addendum is appended to the signed report without changing the original text, and support for adding addenda in the Reporting UI is coming soon.

When an addendum is saved and outbound result delivery is configured, the full report (original plus addenda) is re-sent as a corrected result.

## Retrieve a report as structured JSON

`GET /api/StructuredReport` returns one stored report by `session` and `structuredReportId`.

```bash
curl -sS "$HARTREN_API/api/StructuredReport?session=sess-example-001&structuredReportId=rep-example-001" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -H "Accept: application/json"
```

```json
{
  "reportID": "rep-example-001",
  "studyID": "1.2.826.0.1.3680043.8.498.10000001",
  "reportDate": "2026-12-17T15:30:00Z",
  "author": "Dr. Example Radiologist",
  "letterStatus": "signed",
  "templateId": "chest-xray-standard",
  "header": {
    "patientName": "Example Patient",
    "patientId": "MRN-0001",
    "accessionNumber": "ACC-2026-0001",
    "isEmpty": false
  },
  "items": [
    {
      "itemID": "item-example-001",
      "itemType": "Finding",
      "itemText": "The lungs are clear without focal consolidation, pleural effusion, or pneumothorax.",
      "source": "dictation"
    }
  ],
  "bodyHtml": "<section><h3>INDICATION</h3><p>Cough.</p><h3>FINDINGS</h3><p>The lungs are clear without focal consolidation, pleural effusion, or pneumothorax.</p><h3>IMPRESSION</h3><p>No acute cardiopulmonary abnormality.</p></section>",
  "bodyUpdatedAt": "2026-12-17T15:30:00Z"
}
```

Use the structured fields for integrations:

- `reportID`, `studyID`, and `header.accessionNumber` tie the result to the study and order.
- `letterStatus` tells you whether the report is a draft, preliminary, or signed.
- `items` lists the discrete report items (findings, measurements, impressions, and so on) with their `itemType` and `source`.
- `bodyHtml` is the rendered report body.

The same response is also returned by `POST /api/StructuredReport/Sign`, so a host can capture the signed snapshot directly from the sign call.

## Rendered or printable output

`bodyHtml` is HTML with one section per report heading (`INDICATION`, `FINDINGS`, `IMPRESSION`). Render it in your own page, or place it in a print layout and use the browser's print dialog to produce a printable or PDF copy. Sanitize HTML before inserting it into a page you do not control.

Templates can also be read as rendered HTML with `GET /api/StructuredReportTemplate/{templateId}` and `Accept: text/html`.

## FHIR DiagnosticReport

Hartren works with FHIR R4 `DiagnosticReport` resources in three different ways. Only the first two deliver a `DiagnosticReport` to another system; the public REST API does not offer an endpoint that returns one.

| Channel | Direction | What happens |
|---|---|---|
| **Outbound FHIR delivery** | Hartren to your FHIR server | When a tenant has an outbound FHIR destination configured and enabled by a tenant admin, Hartren sends the signed report to that FHIR server as a `DiagnosticReport`. |
| **FHIRcast** | Hartren and the FHIRcast hub | Within a FHIRcast session, a `DiagnosticReport-update` event carries a `DiagnosticReport` in its context so subscribed applications stay in sync. |
| **Public REST API** | Your application to Hartren | No endpoint returns a report as a `DiagnosticReport`. Read the report as structured JSON or rendered HTML (above) and map it yourself if needed. |

### Outbound FHIR delivery

- **When it is sent.** One `DiagnosticReport` is sent per report when the report is signed (`final`). Preliminary reports are not sent over outbound FHIR. When an addendum is saved, the same `DiagnosticReport` is updated with status `corrected`.
- **How it is sent.** Hartren writes the resource with a conditional update, `PUT {FHIR server base URL}/DiagnosticReport?identifier=urn:hartren:report|{reportId}`, so the first delivery creates the resource and later deliveries update the same one.
- **What it contains.** A radiology `DiagnosticReport` (category `RAD`) with the report text as a `text/plain` presented form, the status, the signer and sign time, and logical references to the patient, the orders (by accession, placer, and filler identifiers), and the study (by DICOM Study Instance UID).
- **Configuration.** A tenant admin sets the destination FHIR server base URL and its authentication (none, client secret, or private key JWT) for the tenant. Delivery happens only while the destination is enabled. In the Sandbox, results can be sent to public or test FHIR servers and carry the Sandbox watermark. See [Sandbox](/guides/sandbox).

### FHIRcast

FHIRcast synchronizes reporting context between applications in a session. `POST /api/Fhircast/Drive` can send a `DiagnosticReport-update` event whose context carries a `DiagnosticReport` resource. This keeps session participants in sync; it is separate from outbound FHIR delivery to a FHIR server. See [FHIRcast & SMART-on-FHIR](/guides/fhircast-and-smart).

### Mapping it yourself

If you need a FHIR `DiagnosticReport` in your own application, map it from the structured JSON above: `letterStatus` to `DiagnosticReport.status`, `studyID` to the referenced `ImagingStudy`, and `bodyHtml` or the impression items to the report content.

## Report images

`GET /api/StructuredReport/Image` returns a key image stored with the report as `image/png`, identified by `session`, `structuredReportId`, and `itemId`.

```bash
curl -sS "$HARTREN_API/api/StructuredReport/Image?session=sess-example-001&structuredReportId=rep-example-001&itemId=item-example-002" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -o key-image.png
```

## Extract text from a document

`POST /api/Document/ExtractText` returns the text of an uploaded document, for example a prior report PDF, so it can be used as comparison context.

```bash
curl -sS -X POST "$HARTREN_API/api/Document/ExtractText" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -F "file=@example-prior-report.pdf"
```

```json
{
  "text": "PRIOR CHEST RADIOGRAPH (2025-11-10): No acute cardiopulmonary abnormality.",
  "pageCount": 1,
  "truncated": false
}
```

`truncated` is `true` when the extracted text was cut short. Upload errors return a `DocumentErrorResponse` (`error`, `message`), including `413` when the file is too large and `415` for an unsupported file type.

## Try it

Run the interactive Document & Export demo ([live demo](https://examples.hartren.com/?example=document-export)) from the [Hartren SDK examples](https://github.com/Hartren/sdk-examples); see [its screenshot and walkthrough](/guides/examples#document--export--document-export).

<ExampleEmbed example="document-export" title="Interactive Document & Export demo" />

![Document and Export demo: export switcher showing Structured JSON, FHIR R4 DiagnosticReport, and a printable clinical document](/img/examples/13-document-export.png)

## DICOM SR

A report can also be exported as a DICOM Structured Report (TID 1500 Measurement Report), and TID 1500 or TID 2000 DICOM SR files can be imported into Report Data and Priors. See [DICOM SR Export & Import](/guides/dicom-sr).

## API reference

- [Get a report](/api/get-a-report)
- [Sign the report](/api/sign-the-report)
- [Get a report image](/api/get-a-report-image)
- [Extract text from a document](/api/extract-text-from-a-document)
- [Export report as DICOM SR (TID 1500)](/api/export-report-as-dicom-sr-tid-1500)
- [Store DICOM SR via STOW-RS](/api/store-dicom-sr-via-stow-rs)
