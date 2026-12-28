---
id: keys-and-auth
title: Keys & Auth
---

import ExampleEmbed from '@site/src/components/ExampleEmbed';

The public Hartren API is served from a single host, `https://api.hartren.com`, for both Sandbox and Production tenants. It supports two authentication schemes, both declared in the OpenAPI spec:

1. **`EntraExternalId`** — OAuth 2.0 Authorization Code with PKCE for interactive users, through `https://accounts.hartren.com`.
2. **`PatScheme`** — Personal Access Tokens (PATs) and short-lived bearer JWTs in the `Authorization` header.

## Sandbox and Production keys

| Key prefix | Tenant |
|---|---|
| `hrt_test_...` | Sandbox tenant |
| `hrt_live_...` | Production tenant (new keys) |
| No prefix | Production tenant (keys issued earlier keep working) |

A key is bound to the tenant it was created in, and the prefix must match that tenant's kind. An `hrt_test_` key can only act in your Sandbox tenant, so it can never reach Production data. Create keys in **Account → Developers** in your Hartren account; switch to **Sandbox** first to create a test key. See [Sandbox](/guides/sandbox).

## Token exchange endpoints

| Endpoint | Purpose |
|---|---|
| `POST /api/Token/user-exchange` | Exchange a PAT for a short-lived user access token (RFC 8693 token exchange), or refresh with `grant_type=refresh_token`. |
| `POST /api/oauth/token` | OAuth 2.0 token endpoint (RFC 6749 error shape preserved alongside RFC 9457 fields). |
| `POST /api/token/session` | Mint or manage a browser session token. |
| `GET /api/token/session/tenants` | List the tenants available to the authenticated session. |
| `GET /.well-known/jwks.json` | Public JSON Web Key Set for verifying Hartren-issued JWTs. |

### Exchange a PAT for a user access token

Call the exchange from your backend. Send the PAT as `Authorization: PAT <your-pat>` and name the user the token is for:

```bash
curl -sS -X POST "https://api.hartren.com/api/Token/user-exchange" \
  -H "Authorization: PAT $HARTREN_PAT" \
  -H "Hartren-Version: 2026-12-14" \
  -H "Content-Type: application/json" \
  -d '{
    "grant_type": "urn:ietf:params:oauth:grant-type:token-exchange",
    "subject_token": "<your-user-id>",
    "subject_token_type": "urn:hartren:params:oauth:token-type:user-id"
  }'
```

```json
{
  "access_token": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.example-payload.example-signature",
  "issued_token_type": "urn:ietf:params:oauth:token-type:access_token",
  "token_type": "Bearer",
  "expires_in": 900,
  "refresh_token": "rt_example_000000000000000000000000",
  "refresh_expires_in": 28800
}
```

Send the returned `access_token` as `Authorization: Bearer <access_token>` on API calls. Use the `refresh_token` to get a new access token without the PAT. The [Server-Only Derive example](https://github.com/Hartren/sdk-examples/tree/main/server-only-derive) shows this flow in Node.js. The [browser demo](https://examples.hartren.com/?example=server-derive) walks through it with a built-in mock and shows every request and response:

<ExampleEmbed example="server-derive" title="Interactive Server-Only Derive demo" />

## Browser authentication with `@hartren/auth`

For browser apps, use `@hartren/auth` instead of hand-rolling token refresh logic:

- **`@hartren/auth`** — Manages user tokens and rotating refresh tokens or host-held sessions.
- **`@hartren/auth/ohif`** — Integration helpers for OHIF Viewer.
- **`@hartren/auth/frame`** — Origin-checked `postMessage` token handoff (`answerFrameTokenRequests` on the host, `frameTokenSource` in the embedded Reporting frame).

## Scopes

Today, tokens issued from a PAT, and Hartren account sessions, are not limited by scopes: they carry the access of the user and tenant they belong to. Choosing a scope set when you create a PAT is not available yet. The `scope` value in the token exchange request and response is informational until PAT scopes ship.

Tokens issued to the Hartren OHIF sign-in client do carry scopes (`reporting`, `assistant`) and are limited to those areas.

The external image-AI intake endpoints use the `external-ai:ingest` scope, intended for headless vendor integrations. See [External Image-AI](/guides/external-image-ai#authentication-and-the-external-aiingest-scope).

## Security guidelines for host backends

- **Keep integration secrets server-side**: Never ship a long-lived PAT or client secret into browser bundles. Exchange the PAT on your backend and hand only the short-lived access token to the browser.
- **Keep Sandbox and Production keys apart**: Use `hrt_test_` keys for development and CI, and store `hrt_live_` keys only in your Production backend's secret store.
- **Allow only the origins you need**: A Sandbox tenant allows `localhost` and up to 2 staging origins; Production tenants use their allowed sites and, when the organization allows it, each user's personal **My site**. Both are managed on the Developer page (`/user/tokens`). See [Allowed origins on the Developer page](/guides/sandbox#allowed-origins-on-the-developer-page).
