---
id: longitudinal-comparison
title: Longitudinal Lesion Comparison
---

Longitudinal lesion comparison matches the lesions of a current study with the same lesions on a prior study and computes how each measurement changed. It is built into Hartren **Reporting**: the Reporting API, the `@hartren/reporting` SDK, and the OHIF Reporting extension (`@hartren/ohif-reporting-extension`) all use the same rules. Any producer of DICOM SR TID 1500 Measurement Reports (an image-AI model, measurements made in a PACS or viewer, or your own pipeline) gets structured lesion tracking and comparison, as long as its reports carry standard tracking identifiers.

The comparison is deterministic. It matches lesions only by their DICOM tracking identifiers, and it pairs measurements only by standard coded concepts, metric names, and compatible units. It never guesses a match from size, location, or appearance. Drafts assist; a human clinician reviews and signs every report.

:::info Works across every integration
The same comparison runs for the OHIF viewer, embedded Reporting widgets, and headless API integrations, because the matching happens in Reporting rather than in one viewer.
:::

## Where the comparison runs

| Integration | How to use the comparison |
|---|---|
| Headless API | `POST /api/StructuredReport/prior-comparison` compares prior and current candidates and returns one row per current lesion with `matchStatus`, `matchedBy`, `matchLabel`, and measurement deltas. |
| `@hartren/reporting` SDK | `matchCandidatesByTrackingId(prior, current, options?)` compares candidates in the browser, and `isSameTrackedLesion(a, b)` checks one pair. |
| OHIF Reporting extension | Parses Tracking Identifier, Tracking Unique Identifier, `ConceptNameCodeSequence`, finding site, and laterality from DICOM SR TID 1500, and loads current and prior SRs into the report. |
| Report draft | **Generate** is grounded in comparison facts derived on the server from the reviewed candidates and the attached priors. See [Grounded report drafts and audit](#grounded-report-drafts-and-audit). |

## The two-level matching contract

Comparison works in two steps. **Level 1** decides which prior lesion is the same lesion as a current lesion. **Level 2** decides, inside a matched lesion, which prior measurement corresponds to which current measurement.

### Level 1: lesion identity by tracking identifiers

| Order | DICOM concept | Code | Candidate field |
|---|---|---|---|
| 1 | Tracking Unique Identifier | (`112040`, DCM) | `tracking.trackingUniqueIdentifier` |
| 2 | Tracking Identifier | (`112039`, DCM) | `tracking.trackingId` |

1. If the current lesion and a prior lesion both carry a Tracking Unique Identifier, they match only when the UIDs are equal (`matchedBy: "trackingUniqueIdentifier"`).
2. Otherwise, the lesions match when both carry the same Tracking Identifier (`matchedBy: "trackingId"`). Two lesions that both carry Tracking Unique Identifiers, and whose UIDs differ, are never matched by Tracking Identifier.
3. A current lesion with no match is returned with `matchStatus: "unmatched"` and `matchLabel: "No prior match, confirm"`, so the radiologist decides whether it is new. `UNMATCHED_PRIOR_LABEL` in `@hartren/reporting` is the same text.

Matching is exact after trimming surrounding whitespace. Tracking identifiers are compared as opaque strings.

#### Providing stable tracking identifiers across timepoints

The producer of the results is responsible for writing the same tracking identifiers for the same lesion at every timepoint:

- **Tracking Unique Identifier**: generate one UID per lesion, for example a `2.25` UID, when the lesion is first found, and copy that UID into the measurement group of the same lesion in every later study.
- **Tracking Identifier**: use a stable human-readable label such as `L1` or `Nodule-1` for the same lesion across timepoints. Do not renumber lesions between studies.
- **New lesions** get a new identity. They then appear as "No prior match, confirm" until the radiologist confirms them.
- A producer that cannot link lesions across timepoints should give each lesion its own identity rather than reusing a label. Reporting will not pair unrelated lesions by guessing.

### Level 2: metric pairing inside a matched lesion

Once two lesions are matched, each current measurement is paired with a prior measurement of the same lesion in this order:

| Order | Rule | Example |
|---|---|---|
| 1 | Same standard coded concept: `conceptCode.scheme` and `conceptCode.code`, compared case-insensitively. The display name is ignored, so different vendor wording still pairs. | `SCT` `103339001` pairs with `sct` `103339001`, even if one is named "Lung lower lobe Long axis" and the other "Maximal Diameter". |
| 2 | Same metric name after normalization (trimmed, repeated whitespace collapsed, case-insensitive). | "Long axis" and "long  axis". |
| 3 | Same canonical metric at the end of a site-prefixed name, for older results whose metric name includes the finding site. Recognized metrics: long axis, short axis, volume, diameter, length, area, SUVmax, and standardized uptake value. | "Lung lower lobe Long axis" and "Lung upper lobe Long axis". |
| 4 | Both lesions carry exactly one measurement, and the units are compatible. | One prior measurement and one current measurement. |

A pair is only accepted when the units are compatible (see below). If no prior measurement pairs with a current measurement, the row keeps the current value and leaves the prior value and the change empty.

#### Keep the finding site separate from the metric name

The anatomical finding site (`location`, from Finding Site and Laterality in the SR) describes *where* the lesion is. The metric name and `conceptCode` describe *what* was measured. Keep them in separate fields: `"name": "Long axis"` with `"location": "Lower lobe of lung"`, not `"name": "Lower lobe of lung Long axis"`. The OHIF Reporting extension writes plain metric names and a separate `location`.

#### Common standard concept codes

| Measurement | Coding scheme | Code | Code meaning |
|---|---|---|---|
| Long axis | `SCT` (SNOMED CT) | `103339001` | Long axis |
| Short axis | `SCT` (SNOMED CT) | `103340004` | Short axis |
| Volume | `SCT` (SNOMED CT) | `118565006` | Volume |
| Standardized uptake value | `DCM` | `126400` | Standardized Uptake Value |
| SUVbw | `DCM` | `126401` | SUVbw |

Use the DICOM coding scheme designator as `scheme` (`SCT`, `DCM`, or `LN` for LOINC).

#### Units

The prior value is converted into the current measurement's unit before the change is computed.

| From | To | Conversion |
|---|---|---|
| `mm` | `cm` | divide by 10 |
| `cm` | `mm` | multiply by 10 |
| `mm3` (or `mm³`) | `cm3`, `cm³`, or `mL` | divide by 1000 |
| `cm3`, `cm³`, or `mL` | `mm3` (or `mm³`) | multiply by 1000 |
| `cm3` | `mL` (and back) | unchanged |

- Units are compared case-insensitively.
- If either unit is missing, the values are compared as given.
- Incompatible units, such as `mm3` and `{SUVbw}g/ml`, are never subtracted. The current measurement is left without a prior value or change.
- `changeValue` is current minus converted prior, and `changePct` is that change divided by the converted prior, in percent. `changePct` is omitted when the prior value is 0.

In `@hartren/reporting`, `matchCandidatesByTrackingId` pairs measurements by the coded `code` (`value`, plus `scheme` when both sides give one) when both measurements carry one, and otherwise by metric name. It pairs only measurements whose units are the same, and does not convert units. Pass `{ reviewedOnly: true }` to compare only accepted and edited candidates on both sides.

## Examples

### Candidate payload

Send prior and current candidates to `POST /api/StructuredReport/prior-comparison`, or pass them to `matchCandidatesByTrackingId`. Each measurement can carry `conceptCode`, and the finding site stays in `location`.

```json
{
  "priorCandidates": [
    {
      "candidateId": "prior-l1",
      "label": "L1",
      "tracking": {
        "trackingId": "L1",
        "trackingUniqueIdentifier": "2.25.100000000000000000000000000000000000003",
        "timepoint": "prior"
      },
      "location": "Lower lobe of lung",
      "measurements": [
        {
          "name": "Long axis",
          "value": 0.8,
          "unit": "cm",
          "conceptCode": { "scheme": "SCT", "code": "103339001", "meaning": "Long axis" }
        },
        {
          "name": "Volume",
          "value": 310,
          "unit": "mm3",
          "conceptCode": { "scheme": "SCT", "code": "118565006", "meaning": "Volume" }
        }
      ]
    }
  ],
  "currentCandidates": [
    {
      "candidateId": "current-l1",
      "label": "L1",
      "tracking": {
        "trackingId": "L1",
        "trackingUniqueIdentifier": "2.25.100000000000000000000000000000000000003",
        "timepoint": "current"
      },
      "location": "Lower lobe of lung",
      "measurements": [
        {
          "name": "Maximal Diameter",
          "value": 12,
          "unit": "mm",
          "conceptCode": { "scheme": "SCT", "code": "103339001", "meaning": "Long axis" }
        },
        {
          "name": "Volume",
          "value": 0.42,
          "unit": "cm3",
          "conceptCode": { "scheme": "SCT", "code": "118565006", "meaning": "Volume" }
        }
      ]
    },
    {
      "candidateId": "current-l2",
      "label": "L2",
      "tracking": { "trackingId": "L2", "timepoint": "current" },
      "measurements": [{ "name": "Long axis", "value": 6, "unit": "mm" }]
    }
  ]
}
```

Result (shortened):

```json
{
  "rows": [
    {
      "currentCandidateId": "current-l1",
      "priorCandidateId": "prior-l1",
      "label": "L1",
      "trackingId": "L1",
      "trackingUniqueIdentifier": "2.25.100000000000000000000000000000000000003",
      "matchStatus": "matched",
      "matchedBy": "trackingUniqueIdentifier",
      "matchLabel": "Matched",
      "measurements": [
        { "name": "Maximal Diameter", "unit": "mm", "priorValue": 8, "currentValue": 12, "changeValue": 4, "changePct": 50 },
        { "name": "Volume", "unit": "cm3", "priorValue": 0.31, "currentValue": 0.42, "changeValue": 0.11, "changePct": 35.48 }
      ]
    },
    {
      "currentCandidateId": "current-l2",
      "label": "L2",
      "trackingId": "L2",
      "matchStatus": "unmatched",
      "matchLabel": "No prior match, confirm"
    }
  ],
  "matchedCount": 1,
  "unmatchedCount": 1
}
```

In the first row, "Maximal Diameter" pairs with "Long axis" because both carry `SCT` `103339001`, and the prior 0.8 cm is converted to 8 mm. The prior volume of 310 mm³ is converted to 0.31 cm³. `L2` has no prior lesion with the same tracking identity, so it is labeled "No prior match, confirm".

The same comparison in the browser:

```ts
import { matchCandidatesByTrackingId, UNMATCHED_PRIOR_LABEL } from "@hartren/reporting";

const rows = matchCandidatesByTrackingId(priorCandidates, currentCandidates);
for (const row of rows) {
  const lesion = row.current.tracking?.trackingId ?? row.current.candidateId;
  console.log(lesion, row.matchStatus === "matched" ? "Matched" : UNMATCHED_PRIOR_LABEL, row.deltas);
}
```

Instead of candidate arrays, the API accepts `priorReportId` and `currentReportId`, and loads the candidates stored on those reports. With only `currentReportId`, the prior lesions come from the current report itself: its prior-timepoint candidates and the lesions listed in its attached prior reports, such as a prior DICOM SR.

### Measurement items stored on a report

When candidates are stored as report items, a measurement's `itemText` is a JSON object. Include `conceptCode` and the tracking identifiers there, or on the item's `tracking` field:

```json
{
  "itemType": "Measurement",
  "itemText": "{\"name\":\"Long axis\",\"value\":\"12\",\"unit\":\"mm\",\"location\":\"Lower lobe of lung\",\"conceptCode\":{\"scheme\":\"SCT\",\"code\":\"103339001\",\"meaning\":\"Long axis\"},\"trackingId\":\"L1\",\"trackingUid\":\"2.25.100000000000000000000000000000000000003\"}",
  "source": "DicomSr"
}
```

`conceptCode` also accepts the DICOM attribute names `codingSchemeDesignator`, `codeValue`, and `codeMeaning`.

### DICOM SR TID 1500 concept table

One measurement group per lesion, with both tracking identifiers, the finding site, and coded measurements:

| Content item | Value type | Concept name | Value |
|---|---|---|---|
| Measurement Group | CONTAINER | (`125007`, DCM, "Measurement Group") | |
| Tracking Identifier | TEXT | (`112039`, DCM, "Tracking Identifier") | `L1` |
| Tracking Unique Identifier | UIDREF | (`112040`, DCM, "Tracking Unique Identifier") | `2.25.100000000000000000000000000000000000003` |
| Finding Site | CODE | (`363698007`, SCT, "Finding Site") | (`90572001`, SCT, "Lower lobe of lung") |
| Long axis | NUM | (`103339001`, SCT, "Long axis") | `12` (`mm`, UCUM) |
| Short axis | NUM | (`103340004`, SCT, "Short axis") | `9` (`mm`, UCUM) |
| Volume | NUM | (`118565006`, SCT, "Volume") | `420` (`mm3`, UCUM) |

The same group in DICOM JSON:

```json
{
  "ValueType": "CONTAINER",
  "ConceptNameCodeSequence": [{ "CodeValue": "125007", "CodingSchemeDesignator": "DCM", "CodeMeaning": "Measurement Group" }],
  "ContentSequence": [
    {
      "ValueType": "TEXT",
      "ConceptNameCodeSequence": [{ "CodeValue": "112039", "CodingSchemeDesignator": "DCM", "CodeMeaning": "Tracking Identifier" }],
      "TextValue": "L1"
    },
    {
      "ValueType": "UIDREF",
      "ConceptNameCodeSequence": [{ "CodeValue": "112040", "CodingSchemeDesignator": "DCM", "CodeMeaning": "Tracking Unique Identifier" }],
      "UID": "2.25.100000000000000000000000000000000000003"
    },
    {
      "ValueType": "CODE",
      "ConceptNameCodeSequence": [{ "CodeValue": "363698007", "CodingSchemeDesignator": "SCT", "CodeMeaning": "Finding Site" }],
      "ConceptCodeSequence": [{ "CodeValue": "90572001", "CodingSchemeDesignator": "SCT", "CodeMeaning": "Lower lobe of lung" }]
    },
    {
      "ValueType": "NUM",
      "ConceptNameCodeSequence": [{ "CodeValue": "103339001", "CodingSchemeDesignator": "SCT", "CodeMeaning": "Long axis" }],
      "MeasuredValueSequence": [
        {
          "NumericValue": "12",
          "MeasurementUnitsCodeSequence": [{ "CodeValue": "mm", "CodingSchemeDesignator": "UCUM", "CodeMeaning": "millimeter" }]
        }
      ]
    }
  ]
}
```

### How the OHIF Reporting extension reads TID 1500

When `@hartren/ohif-reporting-extension` parses a TID 1500 SR, each measurement group becomes candidate measurements with:

- `trackingId` from the group's **Tracking Identifier** (`112039`, DCM) and `trackingUid` from its **Tracking Unique Identifier** (`112040`, DCM);
- `name` set to the plain Code Meaning of the measurement's `ConceptNameCodeSequence`, such as `Long axis`;
- `conceptCode` set to `{ "scheme", "code", "meaning" }` from that `ConceptNameCodeSequence`;
- `location` set from the group's Finding Site and Laterality, kept separate from the metric name.

An SR of the current study is loaded into Report Data as candidates for review. An SR of a prior study can be loaded into Priors. See [DICOM SR Export & Import](/guides/dicom-sr#import-tid-1500-and-tid-2000).

A prior SR loaded into Priors is stored as plain text. Each measurement line keeps the metric name, value, unit, finding site, and Tracking Identifier (`ID: L1`), for example `- Long axis: 8 mm (Lower lobe of lung, ID: L1)`. Lesions from that text are matched by Tracking Identifier, and their measurements are paired by metric name.

## Review before comparison

Results from outside models and imported DICOM SR candidates start as `pending`. When the comparison loads candidates from a report, only **accepted** and **edited** candidates are compared, the same rule **Generate** uses. See [External Image-AI](/guides/external-image-ai#overview-and-human-in-the-loop-model).

## Grounded report drafts and audit

When a report has an attached prior and reviewed current candidates, the server derives comparison facts before **Generate** writes the draft. Each fact states the tracked lesion, its current measurements, the prior values, and the change, or "No prior match, confirm":

```text
L1: Long axis 12 mm (prior 8 mm, +4 mm (+50%)); SUVmax 5.6 (prior 3.2, +2.4 (+75%)).
L2: Long axis: 6 mm (No prior match, confirm).
```

The draft is grounded in these deterministic facts, so comparison statements in the draft follow the computed deltas. If facts sent by a client disagree with the server-derived facts, the server-derived facts are used. The radiologist reviews, edits, and signs the draft.

Review decisions on candidates are recorded in the reviewer audit log, which can be exported as JSON or CSV. See [Reviewer audit export](/guides/external-image-ai#reviewer-audit-export).

## Checklist for producers

- Write the same Tracking Unique Identifier (`112040`, DCM) for the same lesion in every timepoint, and a stable Tracking Identifier (`112039`, DCM).
- Code each measurement with its standard `ConceptNameCodeSequence`, such as `SCT` `103339001` for Long axis.
- Keep the metric name plain, and put the finding site and laterality in Finding Site and Laterality (or `location`).
- Use UCUM units. Length and volume units are converted automatically; other units must match.

## Related

- [External Image-AI](/guides/external-image-ai)
- [DICOM SR Export & Import](/guides/dicom-sr)
- [Compare current vs. prior lesions](/api/compare-current-vs-prior-lesions)
- [Concepts](/guides/concepts)
