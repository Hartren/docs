---
id: assistant-and-transcription
title: Assistant & Audio Transcription
---

import ExampleEmbed from '@site/src/components/ExampleEmbed';

Hartren **Assistant** turns a clinician's voice or text dictation into structured report content and answers questions about the active report. The browser client is `@hartren/assistant-js`; the public API exposes Assistant turns, Assistant sessions, and audio file transcription.

Drafts assist; a human clinician reviews and signs every report.

## Components

| Surface | What it does |
|---|---|
| `@hartren/assistant-js` | Browser client for Assistant: dictation, the live speech WebSocket, and Assistant requests. |
| `POST /api/sessions` | Starts an Assistant session for a study and returns the `sessionId` and `reportId`. |
| `POST /api/Assistant` | Sends one Assistant turn (text or dictated) and returns the reply and any report changes. |
| `POST /api/Assistant/Context` | Tells Assistant about viewer state, for example that a report was generated. |
| `POST /api/speech/filetranscription` | Transcribes an uploaded audio file. |
| `/ws/speech/transcribe` | WebSocket for live dictation. |

### Replacing the chat composer

The `AssistantChat` component in `@hartren/reporting-ui` accepts an optional `composerReplacement` (`React.ReactNode`). When it is set, that content is shown in place of the composer, the message history stays visible, and sending and audio upload are not offered. When it is unset, the composer is unchanged. The OHIF Reporting panel uses it to show the signed-report message in place of the chat input.

## Session authentication

Assistant calls use the same bearer tokens as the rest of the API. Mint short-lived tokens on your backend and hand them to the browser with [`@hartren/auth`](/guides/keys-and-auth); never ship a long-lived personal access token in browser code.

```bash
export HARTREN_API="https://api.hartren.com"
export HARTREN_TOKEN="<your-bearer-jwt>"
```

## 1. Start a session

```bash
curl -sS -X POST "$HARTREN_API/api/sessions" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -H "Content-Type: application/json" \
  -d '{ "clientId": "viewer-web" }'
```

```json
{
  "sessionId": "sess-example-001",
  "reportId": "rep-example-001",
  "session": { "sessionId": "sess-example-001", "status": "active", "clientId": "viewer-web" }
}
```

To continue an earlier session, use `POST /api/sessions/load` with `{ "sessionId": "...", "includeMessages": true }`, or list its messages with `GET /api/sessions/{sessionId}/messages`.

## 2. Transcribe dictation

For recorded audio, upload the file as `multipart/form-data`:

```bash
curl -sS -X POST "$HARTREN_API/api/speech/filetranscription" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -F "audioFile=@example-dictation.wav"
```

```json
{ "transcript": "The lungs are clear without focal consolidation or pleural effusion." }
```

Live dictation streams over the WebSocket at `/ws/speech/transcribe`; `@hartren/assistant-js` handles that connection for browser apps.

## 3. Send an Assistant turn

`POST /api/Assistant` sends the transcript or typed text as a turn. Assistant applies it to the report, for example by adding a finding.

```bash
curl -sS -X POST "$HARTREN_API/api/Assistant" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -H "Content-Type: application/json" \
  -d '{
    "session": "sess-example-001",
    "prompt": "The lungs are clear without focal consolidation or pleural effusion.",
    "type": "text",
    "speechToText": true,
    "mode": "normal"
  }'
```

Request fields (`AssistantTurnData`):

| Field | Purpose |
|---|---|
| `session` | The Assistant session id. |
| `prompt` | The clinician's text or transcript. |
| `type` | The turn type, for example `text`. |
| `speechToText` | `true` when the prompt came from dictation. |
| `clearLast` | Clear the previous turn. |
| `generateSessionName` | Ask Assistant to name the session. |
| `audioPrompt` | Optional base64 audio for the turn. |
| `tools` | Optional tools the client exposes to Assistant. |
| `context` | Optional extra context for the turn. |
| `mode` | `normal`, `silent`, or `minimal`. |

```json
{
  "functions": [],
  "assistantMessages": ["Added the lung finding to the draft report."],
  "refreshContext": false,
  "errorCode": 0,
  "previousUserPrompt": "The lungs are clear without focal consolidation or pleural effusion."
}
```

- `assistantMessages`: replies to show the clinician.
- `functions`: actions Assistant asks the client to run (`id`, `name`, `arguments`).
- `refreshContext`: `true` when the client should reload the report because Assistant changed it.

## 4. Keep Assistant in sync

When the viewer state changes, tell Assistant with `POST /api/Assistant/Context`:

```bash
curl -sS -X POST "$HARTREN_API/api/Assistant/Context" \
  -H "Authorization: Bearer $HARTREN_TOKEN" \
  -H "Hartren-Version: 2026-12-14" \
  -H "Content-Type: application/json" \
  -d '{ "session": "sess-example-001", "kind": "report_generated" }'
```

The endpoint returns `204 No Content`.

## 5. Generate the structured report

After dictation, `POST /api/StructuredReport/Generate` fills the structured sections from the recorded report items, and `POST /api/StructuredReport/Derive` can draft an impression or recommendation. See the [Quickstart](/guides/quickstart).

## Try it

Run the interactive Assistant & Audio Transcription demo ([live demo](https://examples.hartren.com/?example=assistant)) from the [Hartren SDK examples](https://github.com/Hartren/sdk-examples); see [its screenshot and walkthrough](/guides/examples#assistant--audio-transcription--assistant).

<ExampleEmbed example="assistant" title="Interactive Assistant & Audio Transcription demo" />

![Assistant and Audio Transcription demo: streaming dictation, Assistant panel with voice commands and Q&A, and report draft with one-click insertion](/img/examples/12-assistant.png)

The [Headless host example](https://github.com/Hartren/sdk-examples/tree/main/headless-host) already shows a headless Assistant panel collecting dictation and measurements.

## API reference

- [Start an Assistant session](/api/start-an-assistant-session)
- [Load an Assistant session](/api/load-an-assistant-session)
- [Send an Assistant turn](/api/get-action)
- [Update the Assistant context](/api/update-the-assistant-context)
- [Transcribe an audio file](/api/transcribe-an-audio-file)
