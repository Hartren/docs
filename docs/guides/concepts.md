---
id: concepts
title: Concepts
---

import ExampleEmbed from '@site/src/components/ExampleEmbed';

Hartren is organized around two product capabilities: **Reporting** and **Assistant**.

## Reporting

**Reporting** manages structured radiology templates, report items, draft generation, and report lifecycle state (draft, preliminary, signed).

- **Templates (`/api/StructuredReportTemplate`)**: Structured report definitions stored per tenant or system-wide, readable as JSON or HTML and managed with `GET`, `PUT`, and `DELETE`.
- **Report Items (`/api/StructuredReport/StructuredReportItem`)**: Discrete clinical inputs attached to a report—findings, measurements, key images, clinical info, comparisons, technique, impressions, recommendations, and study context.
- **Draft Generation (`/api/StructuredReport/Generate`)**: Combines a template with the current report items to produce a structured draft.
- **Derived Sections (`/api/StructuredReport/Derive`)**: Generates an impression, recommendation, or summary from current report content without mutating the stored report.
- **DICOM SR (`/api/StructuredReport/DicomSr`)**: Exports a report as a TID 1500 DICOM Structured Report. See [DICOM SR Export & Import](/guides/dicom-sr).
- **Longitudinal Lesion Comparison (`/api/StructuredReport/prior-comparison`)**: Matches current and prior lesions by DICOM tracking identifiers and pairs measurements by standard coded concepts. See [Longitudinal Lesion Comparison](/guides/longitudinal-comparison).

Drafts assist; a human clinician reviews and signs every report.

## Assistant

**Assistant** provides dictation, speech transcription, document text extraction, and conversational assistance over the active report and study context.

- **Sessions (`/api/sessions`)**: Track multi-turn Assistant interactions and messages tied to a reporting workflow.
- **Assistant Requests (`/api/Assistant`, `/api/Assistant/Context`)**: Process clinician instructions and update active report context.
- **Audio & Documents (`/api/speech/filetranscription`, `/api/Document/ExtractText`)**: Transcribe audio files and extract text from supporting clinical documents.

Try authoring a template in the [Template Builder demo](https://examples.hartren.com/?example=template-builder), or see a host-owned template sent inline in the [Headless demo](https://examples.hartren.com/?example=headless).

<ExampleEmbed example="template-builder" title="Interactive Template Builder demo" />

## Multi-tenancy and origin isolation

Every API request is scoped to an authenticated tenant. Browser integrations enforce an explicit origin allowlist:

- Per-tenant allowed sites control which host applications may embed Reporting or call the API from a browser.
- Embed origin checks (`GET /api/Embed/Origin`) validate whether a given origin is authorized for a specific tenant.
- Users configure allowed origins on the **Developer** page (`/user/tokens`): a personal **My site** origin for Production tenants, or **Allowed origins** for a Sandbox tenant. See [Allowed origins on the Developer page](/guides/sandbox#allowed-origins-on-the-developer-page).

## Clinical and compliance posture

- **Human in the loop**: Drafts assist; a human signs every report.
- **HIPAA compliant**: Hartren operates with HIPAA compliant architecture and controls. See [Security & Partner Terms](/guides/security-and-partner-terms).
- **Identifiers only in launch and embed messages**: Study launch URLs and `postMessage` envelopes carry study identifiers only—never patient name, MRN, or date of birth.
