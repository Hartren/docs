---
id: fhircast-and-smart
title: FHIRcast & SMART-on-FHIR
---

import ExampleEmbed from '@site/src/components/ExampleEmbed';

Hartren Reporting can join a FHIRcast session so it follows the study a clinician opens in another application, and a SMART-on-FHIR launch can carry the hub, topic, and launch context into Hartren. This guide covers the FHIRcast and SMART endpoints in the public API and how they connect to the [Launch Context](/guides/launch-context) contract.

## How the pieces fit

1. Your tenant admin configures one or more FHIRcast hubs for the tenant.
2. The client asks Hartren for the subscription details of one hub (hub URL, topic, and whether events are proxied).
3. Events for that topic arrive on the WebSocket at `/ws/fhircast`.
4. `ImagingStudy-open` and `ImagingStudy-close` events map to launch context: open sets the active study, close clears it (`setContext(null)`) through `@hartren/reporting/fhircast`.
5. When the tenant's hub grants Hartren the driver role, Hartren can send events such as `DiagnosticReport-update` back to the hub.

:::tip Disabling FHIRcast in OHIF
In the Hartren OHIF extensions, set `window.config.hartren.fhircast = false` to skip FHIRcast hub setup for a viewer instance (for example, embedded demos or standalone review viewers). See [OHIF viewer configuration](/guides/install#ohif-viewer-configuration-windowconfighartren).
:::

## List the tenant's hubs

`GET /api/Fhircast/Settings` returns the tenant's FHIRcast settings and hubs. The response never includes hub secrets.

```bash
curl -sS "$HARTREN_API/api/Fhircast/Settings" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14"
```

```json
{
  "enabled": true,
  "isAdmin": false,
  "driver": true,
  "allowedHubOrigins": ["https://hub.example.org"],
  "hubs": [
    {
      "id": "hub-example-001",
      "name": "Example FHIRcast Hub",
      "hubUrl": "https://hub.example.org/fhircast/r4",
      "auth": "client_credentials",
      "topicRule": "user",
      "scopes": "fhircast/ImagingStudy-open.read",
      "loopbackHub": false
    }
  ]
}
```

- `enabled`: whether FHIRcast is turned on for the tenant.
- `driver`: whether Hartren may send events to the hub (see [Send an event](#send-an-event-driver-role)).
- `allowedHubOrigins`: hub origins the tenant accepts.

## Get a subscription

`POST /api/Fhircast/Session` returns the hub, topic, and token for one subscription.

```bash
curl -sS -X POST "$HARTREN_API/api/Fhircast/Session" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -H "Content-Type: application/json" \
  -d '{ "hubId": "hub-example-001" }'
```

The request body (`FhircastSessionRequest`) accepts `hubId`, or `launchHubUrl` and `launchTopic` when the hub and topic come from a SMART launch.

```json
{
  "hubId": "hub-example-001",
  "hubName": "Example FHIRcast Hub",
  "hubUrl": "https://hub.example.org/fhircast/r4",
  "topic": "topic-example-001",
  "token": null,
  "expiresIn": null,
  "proxy": true
}
```

When `proxy` is `true`, Hartren holds the hub connection and forwards events to your client over `/ws/fhircast`, so the hub token does not need to reach the browser.

## Events

| Event | Effect in Reporting |
|---|---|
| `ImagingStudy-open` | Opens the study carried in the event context as the active launch context. |
| `ImagingStudy-close` | Closes the active study (`setContext(null)`). |
| `DiagnosticReport-update` | Carries a FHIR `DiagnosticReport` resource, for example when a report moves to preliminary or final. |

As with every launch source, launch context carries study identifiers only. See [Launch Context](/guides/launch-context).

## Send an event (driver role)

`POST /api/Fhircast/Drive` sends one event to the hub. It is available when the tenant's settings report `driver: true`.

```bash
curl -sS -X POST "$HARTREN_API/api/Fhircast/Drive" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -H "Content-Type: application/json" \
  -d '{
    "hubId": "hub-example-001",
    "topic": "topic-example-001",
    "event": "DiagnosticReport-update",
    "versionId": "v1",
    "context": [
      {
        "key": "report",
        "resource": {
          "resourceType": "DiagnosticReport",
          "id": "rep-example-001",
          "status": "preliminary"
        }
      }
    ]
  }'
```

The response reports the hub's status code, for example `{ "hubStatus": 202 }`.

## SMART-on-FHIR launch

For a confidential hub, Hartren completes the SMART-on-FHIR authorization code exchange on the server, so the hub's client credentials stay server-side.

| Endpoint | Body | Purpose |
|---|---|---|
| `POST /api/Fhircast/Smart/Token` | `hubId`, `code`, `codeVerifier`, `redirectUri` | Redeem the SMART launch code (with PKCE) and start a SMART session. |
| `POST /api/Fhircast/Smart/Refresh` | `launchId` | Refresh the SMART access token before it expires. |
| `POST /api/Fhircast/Smart/End` | `launchId` | End the SMART session (`204 No Content`). |

```bash
curl -sS -X POST "$HARTREN_API/api/Fhircast/Smart/Token" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -H "Content-Type: application/json" \
  -d '{
    "hubId": "hub-example-smart",
    "code": "<smart-authorization-code>",
    "codeVerifier": "<pkce-code-verifier>",
    "redirectUri": "https://viewer.example.org/smart/callback"
  }'
```

```json
{
  "launchId": "launch_example_000000000000000000000000000000",
  "accessToken": "<ehr-access-token>",
  "expiresIn": 300,
  "hubUrl": "https://hub.example.org/fhircast/r4",
  "topic": "topic-example-001",
  "scope": "fhircast/DiagnosticReport-open.read fhircast/DiagnosticReport-update.write"
}
```

Keep the returned `launchId` to refresh or end the session. The `hubUrl` and `topic` can be passed to `POST /api/Fhircast/Session` as `launchHubUrl` and `launchTopic`.

## Try it

Run the interactive FHIRcast & SMART-on-FHIR demo ([live demo](https://examples.hartren.com/?example=fhircast)) from the [Hartren SDK examples](https://github.com/Hartren/sdk-examples); see [its screenshot and walkthrough](/guides/examples#fhircast--smart-on-fhir--fhircast).

<ExampleEmbed example="fhircast" title="Interactive FHIRcast & SMART-on-FHIR demo" />

![FHIRcast and SMART demo: hub topic subscription, event controls, SMART launch context inspector, synchronized viewer and Reporting state](/img/examples/10-fhircast.png) The [OHIF example](https://github.com/Hartren/sdk-examples/tree/main/ohif) shows how a viewer integration fits around Reporting.

## API reference

- [Get FHIRcast settings](/api/get-fhi-rcast-settings)
- [Get a FHIRcast subscription](/api/get-a-fhi-rcast-subscription)
- [Send a FHIRcast event](/api/send-a-fhi-rcast-event)
- [Redeem a SMART launch code](/api/redeem-a-smart-launch-code)
- [Refresh a SMART token](/api/refresh-a-smart-token)
- [End a SMART session](/api/end-a-smart-session)
