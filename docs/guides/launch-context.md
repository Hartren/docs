---
id: launch-context
title: Launch Context
---

import ExampleEmbed from '@site/src/components/ExampleEmbed';

Hartren uses a single versioned launch context contract (`@hartren/reporting`) so host applications, viewers, and FHIRcast subscribers all open and switch studies the same way.

## Supported sources

Every source resolves to `LaunchContextController.setContext`:

1. **`url`** — Query or fragment parameters on the Reporting frame URL.
2. **`host`** — A `context.set` message over `window.postMessage` using embed envelope v1.
3. **`viewer`** — A `ViewerAdapter`'s own `getLaunchContext()` implementation.
4. **`fhircast`** — A FHIRcast subscriber mapping `ImagingStudy-open` and `ImagingStudy-close` (`setContext(null)` on close) via `@hartren/reporting/fhircast`.

## URL parameters

The frame reads only these three keys (`LAUNCH_PARAM_KEYS`):

- `studyInstanceUid`
- `accessionNumber`
- `templateId`

```text
https://<reporting-host>/?studyInstanceUid=1.2.840.113619.2.55.3.604688119.868.1234567890.1&templateId=ct-chest
```

## Embed envelope v1 (`postMessage`)

```ts
import { EMBED_SOURCE, EMBED_VERSION } from "@hartren/reporting";

iframe.contentWindow?.postMessage(
  {
    source: EMBED_SOURCE, // "hartren-reporting"
    version: EMBED_VERSION, // 1
    type: "context.set",
    payload: {
      study: {
        studyInstanceUid: "1.2.840.113619.2.55.3.604688119.868.1234567890.1",
        accessionNumber: "ACC-2026-0001",
        modality: "CT",
      },
      templateId: "ct-chest",
    },
  },
  reportingOrigin,
);
```

## Identifiers only & origin enforcement

- **No patient demographics**: Any URL or message containing patient-identifying keys (such as `patientName`, `patientId`, `mrn`, `dob`, or DICOM tags `00100010`, `00100020`, `00100030`) is rejected as a whole with `phi_rejected` rather than silently stripped.
- **Origin allowlist**: Both the host and the Reporting frame verify `event.origin` against the tenant's allowed sites (`OriginAllowlist` and `GET /api/Embed/Origin`).

## Try it

The [Iframe demo](https://examples.hartren.com/?example=iframe) shows study context and measurements passed to Reporting over the origin-checked embed envelope, with a wire inspector for each message.

<ExampleEmbed example="iframe" title="Interactive Iframe demo showing launch context messages" />
