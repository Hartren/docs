---
id: hl7-and-orders
title: HL7 v2 & Orders
---

import ExampleEmbed from '@site/src/components/ExampleEmbed';

Radiology orders typically arrive from a RIS, EHR, or order entry system as HL7 v2 `ORM^O01` messages, and signed results go back as `ORU^R01` messages. The public Hartren API exposes the order side of that loop through the **Orders** endpoints: finding the orders for a study, matching an order to a report, and recording which orders a report answers.

## The orders loop

1. **Order intake**: an inbound `ORM^O01` order is received by the tenant's HL7 interface and stored as an order with its placer and filler order numbers, accession, procedure, and ordering provider.
2. **Study and worklist**: the order is matched to the acquired study, usually by accession number, and appears on the worklist with a status such as `new` or `inProgress`.
3. **Reporting**: the radiologist opens the study and dictates a report in Hartren Reporting.
4. **Order linking**: the report is matched and linked to the order or orders it answers.
5. **Result delivery**: when the clinician signs, the signed report is the source for the outbound `ORU^R01` result sent back through the HL7 interface, which acknowledges it with an ACK.

The public API covers steps 2 to 4 directly. HL7 v2 message transport, ACK/NACK handling, and outbound `ORU^R01` delivery are handled by the tenant's HL7 interface configuration, not by these REST endpoints.

## Order settings

`GET /api/orders/settings` returns the tenant's order settings, including whether the caller is an admin and which worklist tab is shown by default.

```bash
curl -sS "$HARTREN_API/api/orders/settings" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14"
```

```json
{ "status": "ok", "isAdmin": false, "defaultTab": "orders" }
```

## Find orders

`POST /api/orders/query` searches the tenant's orders. The request body (`OrderQueryRequest`) accepts:

| Field | Type | Purpose |
|---|---|---|
| `statuses` | string array | Filter by worklist status, for example `["new", "inProgress"]`. |
| `sinceDays` | integer | Only orders from the last N days. |
| `search` | string | Free-text search, for example an accession number. |
| `accessions` | string array | Look up specific accession numbers. |
| `limit` | integer | Maximum number of rows to return. |
| `includeImages` | boolean | Include image availability for each order. |

```bash
curl -sS -X POST "$HARTREN_API/api/orders/query" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -H "Content-Type: application/json" \
  -d '{
    "statuses": ["new", "inProgress"],
    "sinceDays": 7,
    "search": "ACC-2026-0001",
    "limit": 25,
    "includeImages": true
  }'
```

Each row includes the `orderKey` used by the linking endpoint, the `accession`, `modality`, `exam`, `procedureCode`, `examReason`, `orderingProvider`, `orderedUtc`, the matched `studyInstanceUid`, image availability, the linked `reportId`, and who currently holds the order.

## Match an order to a report

`POST /api/orders/match` suggests the order a report belongs to, using the report id, the Study Instance UID, and the accession number.

```bash
curl -sS -X POST "$HARTREN_API/api/orders/match" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -H "Content-Type: application/json" \
  -d '{
    "reportId": "rep-example-001",
    "studyInstanceUid": "1.2.826.0.1.3680043.8.498.10000001",
    "accessionNumber": "ACC-2026-0001"
  }'
```

```json
{
  "status": "matched",
  "source": "accession",
  "frozen": false,
  "canConfirm": false,
  "examReason": "Persistent cough",
  "orders": [
    {
      "orderKey": "ord-example-001",
      "placerOrderNumber": "PLC-2026-0001",
      "fillerOrderNumber": "FIL-2026-0001",
      "accession": "ACC-2026-0001",
      "procedureCode": "71046",
      "procedureText": "XR Chest 2 Views",
      "orderingProviderName": "Dr. Example Ordering",
      "orderStatus": "active",
      "confirmed": true,
      "worklistStatus": "inProgress",
      "signedReportId": null
    }
  ]
}
```

`source` tells you how the match was made (for example `accession`). `frozen` indicates whether the order links can still be changed.

## Link orders to a report

`PUT /api/orders/links` records which orders a report answers. Send the full set of `orderKeys` that should be linked.

```bash
curl -sS -X PUT "$HARTREN_API/api/orders/links" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -H "Content-Type: application/json" \
  -d '{
    "reportId": "rep-example-001",
    "orderKeys": ["ord-example-001"]
  }'
```

The response has the same shape as the match response, with the linked orders and their `confirmed` state.

## Signing and outbound results

A clinician signs with `POST /api/StructuredReport/Sign`. A signed report is locked in the Reporting UI and can no longer be edited, and its `letterStatus` is `signed`. Addenda to a signed report are API-only today (behind `Reporting:Addendum`); see [Addenda](/guides/documents-and-export#addenda). The linked orders then carry the `signedReportId`. Drafts assist; a human clinician reviews and signs every report.

## Try it

Run the interactive HL7 v2 & Orders demo ([live demo](https://examples.hartren.com/?example=hl7-orders)) from the [Hartren SDK examples](https://github.com/Hartren/sdk-examples); see [its screenshot and walkthrough](/guides/examples#hl7-v2--orders--hl7-orders).

<ExampleEmbed example="hl7-orders" title="Interactive HL7 v2 & Orders demo" />

![HL7 v2 and Orders demo: inbound ORM order editor, parsed worklist context, outbound ORU result message, and ACK inspector](/img/examples/11-hl7-orders.png)

## API reference

- [Get order settings](/api/get-order-settings)
- [Find orders](/api/find-orders)
- [Match an order to a report](/api/match-an-order-to-a-report)
- [Link orders to a report](/api/link-orders-to-a-report)
- [Sign the report](/api/sign-the-report)
