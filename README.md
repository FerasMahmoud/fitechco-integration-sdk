# `@fitechco/sdk`

Open-source TypeScript SDK and REST examples for the FI Tech computer-vision platform.

> **Status:** Seed / preview. APIs are stable enough to integrate against in pilot deployments. Production GA is tracked in the [milestones](https://github.com/fitechco/fitechco-integration-sdk/milestones).

This repository contains:

- A typed TypeScript client (`src/client.ts`, `src/types.ts`) for the FI Tech platform REST API.
- Example integrations: ONVIF camera bridge, webhook handler, Python client.
- API reference (`docs/API.md`) including a placeholder OpenAPI 3.1 sketch.

The SDK is intended for system integrators, customer engineering teams, and partners who are building on the FI Tech platform.

---

## Quick start

```bash
npm install @fitechco/sdk
```

```ts
import { FitechClient } from "@fitechco/sdk";

const client = new FitechClient({
  // PLACEHOLDER: swap to your tenant base URL provided by FI Tech onboarding
  baseUrl: "https://api.fitechco.com",
  apiKey: process.env.FITECH_API_KEY!,
});

const cameras = await client.cameras.list({ siteId: "site_demo_001" });
console.log(cameras);
```

---

## Auth

The SDK supports two auth modes:

1. **API key** (`Authorization: Bearer <key>`) — recommended for server-to-server.
2. **OAuth 2.0 client credentials** — for partner apps. Contact `partners@fitechco.com` for client registration.

API keys are scoped to a tenant and a set of sites. Generate them in the FI Tech console under **Settings -> API Keys**. Keys can be rotated and revoked at any time.

### Webhook signatures

All outbound webhooks are signed with HMAC-SHA-256. Verify the signature using the helper exported from this SDK before trusting any payload:

```ts
import { verifyWebhookSignature } from "@fitechco/sdk";

const isValid = verifyWebhookSignature({
  body: rawBody,
  signature: req.header("x-fitech-signature") ?? "",
  secret: process.env.FITECH_WEBHOOK_SECRET!,
});
```

See [`examples/webhook-handler.ts`](./examples/webhook-handler.ts) for an end-to-end Express example.

---

## Examples

| File | What it shows |
| --- | --- |
| [`examples/onvif-stream-to-fitech.ts`](./examples/onvif-stream-to-fitech.ts) | Discover an ONVIF camera, register it with the platform, push periodic snapshots. |
| [`examples/webhook-handler.ts`](./examples/webhook-handler.ts) | Express handler that verifies HMAC and routes detection events. |
| [`examples/python/client.py`](./examples/python/client.py) | Python REST client equivalent. |

---

## API surface

See [`docs/API.md`](./docs/API.md). The placeholder OpenAPI 3.1 spec lives in the same file. Endpoints currently covered:

- `POST /v1/events` — submit a detection event.
- `GET /v1/cameras` — list cameras visible to the API key.
- `GET /v1/detections` — query historical detections with filters.
- `POST /v1/sites/{siteId}/cameras` — register a camera at a site.
- `GET /v1/sites/{siteId}` — fetch site metadata.
- `POST /v1/alerts/{alertId}/acknowledge` — acknowledge an alert.

---

## Versioning

We follow semver. Pre-1.0, breaking changes are flagged in [`CHANGELOG.md`](./CHANGELOG.md) and require a minor-version bump.

---

## License

[Apache 2.0](./LICENSE).

---

## Support

- Bug reports: open a GitHub issue.
- Integration help: `developers@fitechco.com`.
- Security disclosures: `security@fitechco.com` (PGP key in `SECURITY.md`, coming soon).
