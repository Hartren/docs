---
id: adapter
title: Adapter Guide
---

import ExampleEmbed from '@site/src/components/ExampleEmbed';

A `ViewerAdapter` connects your imaging viewer to Hartren Reporting so Reporting can read the active study, current image, and measurements without coupling to a specific viewer implementation.

The contract lives in `@hartren/reporting`.

## Capabilities

Capabilities are declared explicitly via `AdapterCapabilities`. A viewer that does not support measurements or viewport capture still works—declare `false` for unsupported capabilities and Reporting adapts automatically.

```ts
import type {
  AdapterCapabilities,
  ImageRef,
  StudyContext,
  ViewerMeasurement,
} from "@hartren/reporting";

const capabilities: AdapterCapabilities = {
  measurements: true,
  focusMeasurement: true,
  captureImage: true,
  keyImages: true,
  launchContext: true,
  showImage: true,
};
```

## Study context (identifiers only)

`StudyContext` carries study-level identifiers only. Never include patient name, MRN, or date of birth:

```ts
export interface StudyContext {
  readonly studyInstanceUid: string;
  readonly accessionNumber?: string;
  readonly modality?: string;
  readonly description?: string;
  readonly bodyPart?: string;
}
```

## Measurements and images

Each `ViewerMeasurement` references an `ImageRef` (`studyInstanceUid`, `seriesInstanceUid`, `sopInstanceUid`, optional `frame`) and keeps a stable `id` for as long as the measurement exists in the viewer.

## OHIF adapter

For OHIF Viewer integrations, Hartren maintains an OHIF adapter implementation that wires measurement synchronization, current image resolution, and viewport capture behind `ViewerAdapter`. The OHIF Reporting panel can also export the report as a DICOM SR, mount it as a client-side display set, and detect DICOM SRs in the study for import; see [DICOM SR Export & Import](/guides/dicom-sr). It can also show external image-AI geometry (DICOM SEG segments, bounding boxes, and slice ranges) in the viewport; see [External Image-AI](/guides/external-image-ai#ohif-extension).

## Testing your adapter

`@hartren/reporting/testing` exports a conformance kit so you can verify your adapter's capabilities, study context keys (`STUDY_CONTEXT_KEYS`), and measurement subscriptions in CI before deploying.

## Try it

The [Inline React demo](https://examples.hartren.com/?example=inline-react) shows a canvas mini-viewer connected to Reporting through a `ViewerAdapter`: draw a caliper or drop a pin and it appears in the Reporting tray.

<ExampleEmbed example="inline-react" title="Interactive Inline React demo with canvas viewer" />
