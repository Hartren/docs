---
id: report-check
title: Report Check & Template Recommendation
---

Report Check is an advisory review of a saved report draft. It lists possible discrepancies for the radiologist to review and never changes the report. Automatic template recommendation suggests a report template for a new report without switching to it. Drafts assist; a human clinician reviews and signs every report.

## Report Check

### In the Reporting UI

- **Check report** runs the check on demand. The results open in a drawer over the report, titled "Possible issues for your review", with links that jump to the section of each result. Where the results appear is configurable in OHIF with [`reporting.presentation.reportCheckResults`](/guides/install#reporting-panel-presentation-windowconfighartrenreportingpresentation).
- The Sign dialog flags synced measurements that no finding references. Rejected measurements and external candidates that have not been accepted are left out.
- **Auto-check before Sign** is an optional per-user preference, off by default. It never blocks or delays Sign.
- A failed check, including a non-2xx response, shows "Couldn't check the report right now." It is not shown as no issues and is not cached. When a check fails, the results header offers **Try again**.
- A result is discarded when the report changed while the check ran, and a shown result is cleared when the report, a measurement review, or a finding link changes.
- In the Assistant chat, asking to check, review, or verify the report for inconsistencies or omissions runs the same check.

### API

`POST /api/StructuredReport/CheckReport?session=<session>` checks a stored report.

The response is structured JSON: `checkedVersion` and `items[]`. Each item has a category, one of `contradiction`, `laterality`, `missed-finding`, `missed-measurement`, or `impression-gap`, and a severity, summary, quote, and section. Results are cached per report version and content hash, including the system prompt used. An unusable model response returns `502` and is not cached.

The check compares the saved draft with the report data the radiologist dictated or entered, the study context, and listed prior reports. It does not see the images.

## Automatic template recommendation

On a new report, Reporting can ask for template suggestions. The top suggestions appear in a **Suggested** section first in the template selector, followed by **Mine** and **Enterprise**, and in a dismissible suggestion banner. Nothing switches by itself. Switching asks for confirmation and keeps the report data and dictated findings. The banner is not shown when the top suggestion is already the selected template.

`POST /api/StructuredReportTemplate/Recommend` returns up to 3 ranked published templates from the caller's template library. It uses study metadata such as modality and body part, and optional technique text. Templates can carry a modality tag in `<meta name="hartren.modality">`, which is used to pre-filter candidates.
