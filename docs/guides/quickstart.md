---
id: quickstart
title: Quickstart
---

Get from zero to your first generated structured report draft using the public Hartren API at `https://api.hartren.com`. Use your Sandbox tenant so you can experiment with test data only.

## 1. Prerequisites

- A Hartren account at [hartren.com](https://hartren.com) with a Sandbox tenant. Create one from **Account → Developers → Create Sandbox**. See [Sandbox](/guides/sandbox).
- A Sandbox Personal Access Token (starts with `hrt_test_`), exchanged for a short-lived access token. See [Keys & Auth](/guides/keys-and-auth).

## 2. Set your base URL and get an access token

Every request should include the `Hartren-Version` header so you receive the dated contract and RFC 9457 error responses:

```bash
export HARTREN_API="https://api.hartren.com"
export HARTREN_PAT="hrt_test_<your-sandbox-pat>"
```

Exchange the PAT on your backend or in your terminal. Never put a PAT in browser code.

```bash
curl -sS -X POST "$HARTREN_API/api/Token/user-exchange" \
  -H "Authorization: PAT $HARTREN_PAT" \
  -H "Hartren-Version: 2026-12-14" \
  -H "Content-Type: application/json" \
  -d '{
    "grant_type": "urn:ietf:params:oauth:grant-type:token-exchange",
    "subject_token": "<your-user-id>",
    "subject_token_type": "urn:hartren:params:oauth:token-type:user-id"
  }'
```

Copy the `access_token` from the response:

```bash
export HARTREN_TOKEN="<access_token>"
```

## 3. Start a session

A **session** groups the reports and Assistant turns of one reading workflow. Report endpoints take the session ID in the `session` query parameter.

```bash
curl -sS -X POST "$HARTREN_API/api/sessions" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -H "Content-Type: application/json" \
  -d '{ "clientId": "quickstart" }'
```

```json
{
  "sessionId": "sess-example-001",
  "reportId": "rep-example-001",
  "session": {
    "sessionId": "sess-example-001",
    "clientId": "quickstart",
    "status": "active",
    "createdAt": "2026-12-17T15:00:00Z"
  }
}
```

- `sessionId` is the value you pass as `session` on every report call.
- `reportId` is the report that belongs to the session. You pass it as `structuredReportId`.

You can also use your own unique session ID (for example your application's study or exam key) when you create a report in the next step. Keep using the same `session` value for that report afterwards.

```bash
export HARTREN_SESSION="sess-example-001"
export HARTREN_REPORT="rep-example-001"
```

## 4. List available templates

```bash
curl -sS "$HARTREN_API/api/StructuredReportTemplate" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -H "Accept: application/json"
```

You can fetch a single template as JSON or rendered HTML via `GET /api/StructuredReportTemplate/{templateId}` using `Accept: application/json` or `Accept: text/html`.

## 5. Create a report

Create the structured report container for the session with `POST /api/StructuredReport`:

```bash
curl -sS -X POST "$HARTREN_API/api/StructuredReport?session=$HARTREN_SESSION" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -H "Content-Type: application/json" \
  -d '{
    "reportID": "'"$HARTREN_REPORT"'",
    "studyID": "1.2.826.0.1.3680043.8.498.10000001",
    "templateId": "chest-xray-standard",
    "items": []
  }'
```

The response is the stored report (`RadiologyReportData`), including its `reportID`, `letterStatus` (`draft`), and `items`.

## 6. Add a report item

Record findings, measurements, or clinical context as report items with `POST /api/StructuredReport/StructuredReportItem`:

```bash
curl -sS -X POST "$HARTREN_API/api/StructuredReport/StructuredReportItem?session=$HARTREN_SESSION&structuredReportId=$HARTREN_REPORT" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -H "Content-Type: application/json" \
  -d '{
    "itemType": "Finding",
    "itemText": "The lungs are clear without focal consolidation, pleural effusion, or pneumothorax.",
    "source": "dictation"
  }'
```

## 7. Generate a structured report draft

Call `POST /api/StructuredReport/Generate` with a stored `templateId` (or an inline `template`) to draft the report from the recorded items:

```bash
curl -sS -X POST "$HARTREN_API/api/StructuredReport/Generate?session=$HARTREN_SESSION&structuredReportId=$HARTREN_REPORT" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -H "Content-Type: application/json" \
  -d '{
    "templateId": "chest-xray-standard"
  }'
```

The API returns the filled template fields. The draft is for clinician review: drafts assist; a human clinician always reviews, edits, and signs the final report. In the Sandbox, Sign is simulated and every output is stamped `SANDBOX — NOT FOR CLINICAL USE`.

## 8. Read the report back

```bash
curl -sS "$HARTREN_API/api/StructuredReport?session=$HARTREN_SESSION&structuredReportId=$HARTREN_REPORT" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14"
```

## Next steps

- Install the SDK packages: [Install the SDK](/guides/install).
- Run the interactive demos locally: [Interactive Examples](/guides/examples).
- Explore every endpoint in the [API Reference](/api/hartren-api).
- Embed the full UI using the [Widget Guide](/guides/widget) and [Adapter Guide](/guides/adapter).
- Move to Production by switching to an `hrt_live_` key from your Production tenant.
