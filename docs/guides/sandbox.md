---
id: sandbox
title: Sandbox
---

The Hartren **Sandbox** is a free developer tenant inside your regular Hartren account, modeled on test mode in payment APIs. You opt in by creating it; your Production tenant stays as it is. Sandbox and Production use the same API host, `https://api.hartren.com`, and the key you send decides which tenant a request runs in.

## Create a Sandbox tenant

1. Sign in to your Hartren account at [hartren.com](https://hartren.com). Every new account starts in its Free Production workspace.
2. Open **Account → Developers** and select **Create Sandbox**. This creates one Sandbox tenant for your account.
3. Once the Sandbox exists, a **Production | Sandbox** switcher appears in the header. Switch to **Sandbox** to manage its keys, allowed origins, and usage.
4. Create a Personal Access Token in the Sandbox. Sandbox keys start with `hrt_test_`.

## Sandbox and Production keys

| Key prefix | Tenant | Use |
|---|---|---|
| `hrt_test_...` | Your Sandbox tenant | Development and automated tests. A test key can never reach Production data. |
| `hrt_live_...` | Your Production tenant | Live integrations. New Production keys use this prefix. |
| No prefix (keys issued earlier) | Your Production tenant | Existing Production keys keep working unchanged. |

Each key is bound to one tenant, and the prefix is checked against that tenant when the key is exchanged for an access token. See [Keys & Auth](/guides/keys-and-auth) for the token exchange.

## Sandbox rules and limits

| Rule | Sandbox behavior |
|---|---|
| Price | Free. The Sandbox cannot be upgraded or billed. |
| Number | One Sandbox tenant per account. |
| Reports | 30 reports per calendar month (UTC). Over the limit, requests return `403` with an RFC 9457 problem response. |
| AI rate | 5 AI generations per minute (report generation and Assistant). Over the limit, requests return `429` with `Retry-After`. |
| Data retention | A daily job deletes Sandbox data older than 7 days: reports, sessions, orders, and integration records. Your Sandbox tenant, keys, settings, templates, and the monthly usage counter are kept. |
| Business Associate Agreement | Not available in the Sandbox. |
| Clinical use | Not for clinical use. Use synthetic or de-identified test data only, never real patient data. |

## Allowed origins

Browser apps call the API directly, so their origin must be allowed for the tenant.

- `http://localhost` and `http://127.0.0.1` on any port are always allowed for a Sandbox tenant.
- Localhost origins are available only through a Sandbox tenant. Production tenants do not allow `localhost` or `127.0.0.1`.
- You can add up to 2 staging origins (HTTPS) in the Sandbox settings, for example `https://staging.example.com`.
- Production tenants use their own allowed sites. See [Concepts](/guides/concepts#multi-tenancy-and-origin-isolation).

`GET /api/Embed/Origin` checks whether an origin is allowed for a tenant.

## Allowed origins on the Developer page

Allowed origins are managed on the **Developer** page (`/user/tokens`), next to your Personal Access Tokens. What the page shows depends on which tenant is active in the **Production | Sandbox** switcher.

### Production tenant: My site

- **My site** lets you save one personal allowed origin for the active tenant, so a browser app on your own site can call the API and embed Reporting.
- Enter one exact origin: scheme, host, and optional port, for example `https://viewer.example.org` or `https://viewer.example.org:8443`. Use `https` (plain `http` is accepted only for `localhost`). Paths, query strings, and wildcards are not allowed.
- Your personal site is combined with the tenant's own allowed site. It takes effect only when your organization allows users to add their own site (the **Users may add their own site** setting, `allowUserSites`, off by default). When the organization does not allow it, the **My site** control is disabled and explains why, and saving a new site is rejected.
- Changes take effect within about 60 seconds.
- `http://localhost` and `http://127.0.0.1` are not allowed for Production tenants. To develop against `localhost`, use your Sandbox tenant.

### Sandbox tenant: Allowed origins

- In a Sandbox tenant, the **Allowed origins** section replaces the separate **My site** control.
- `http://localhost` and `http://127.0.0.1` on any port are always allowed for the Sandbox tenant, and you can add up to 2 HTTPS staging origins.

## Simulated Sign and watermark

Sign works in the Sandbox, but it is simulated: it moves the report to `Signed`, fires the `report.signed` embed event, and builds the outbound HL7 and FHIR results, as in Production, but the result is not for clinical use.

Every Sandbox output carries the watermark **`SANDBOX — NOT FOR CLINICAL USE`**:

- report previews and the signed report body,
- PDF, HTML, and JSON exports,
- HL7 v2 `ORU^R01` result messages,
- FHIR `DiagnosticReport` resources.

Sandbox report responses also include `"sandbox": true`.

## Integrations in the Sandbox

- **FHIRcast**: use the Hartren-hosted FHIRcast hub or connect your own test hub. See [FHIRcast & SMART-on-FHIR](/guides/fhircast-and-smart).
- **Outbound FHIR**: send `DiagnosticReport` results to public or test FHIR servers. See [Documents & Export](/guides/documents-and-export).
- **HL7 v2 Payload Inspector**: preview and copy the `ORU^R01` message generated when a report is marked Preliminary or Signed, and paste a sample `ORM^O01` order to test order matching. The inspector does not send messages over the network. See [HL7 v2 & Orders](/guides/hl7-and-orders).
- **Live HL7 v2 (MLLP/VPN)**: not available in the Sandbox. Live HL7 interfaces are set up for paid Production plans.

## Try the API from the docs

When you use the **Try it** panel in the [API Reference](/api/hartren-api), requests go directly from your browser to `https://api.hartren.com`. Use a token from your Sandbox tenant so test calls never touch Production data.

## Sample data policy

- Use synthetic report items and de-identified test fixtures only.
- Never upload real patient data (PHI) to the Sandbox.

## Automated testing without live API calls

For unit and CI tests of your viewer adapter or host integration, use `@hartren/reporting/testing` to run the adapter conformance kit and mock report flows without hitting live API endpoints or incurring rate limits. The [SDK examples](/guides/examples) also run with a built-in mock.
