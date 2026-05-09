# FI Tech Platform REST API

> **Status:** Preview. Endpoints listed here are stable enough for pilot integrations. Production GA is tracked in the repository milestones.
>
> **PLACEHOLDER base URL:** `https://api.fitechco.com`. Swap to the tenant URL provided during onboarding.

---

## Auth

All endpoints require either an API key or an OAuth 2.0 access token in the `Authorization` header:

```
Authorization: Bearer <api-key-or-access-token>
```

API keys are scoped to a tenant + a set of sites and may be rotated or revoked from the FI Tech console.

---

## Common conventions

- All payloads are JSON, UTF-8.
- Timestamps are ISO 8601 with timezone (`2026-05-09T12:34:56.000Z`).
- Bounding boxes are normalized `[0, 1]`.
- All list endpoints support cursor-style pagination via `pageToken` + `limit` (default 100, max 500).
- All responses include an `x-request-id` header for support correlation.

### Errors

```json
{
  "error": {
    "code": "camera_not_found",
    "message": "Camera id cam_42 was not found in this tenant.",
    "details": { "cameraId": "cam_42" }
  }
}
```

| HTTP | Meaning |
| --- | --- |
| 400 | Validation error |
| 401 | Missing / invalid auth |
| 403 | Auth valid but lacks scope |
| 404 | Resource not found |
| 409 | Conflict (e.g. duplicate registration) |
| 422 | Semantically invalid request |
| 429 | Rate limited — see `retry-after` |
| 5xx | Server error |

---

## Endpoints

### `POST /v1/events`

Submit a detection or system event.

```json
{
  "cameraId": "cam_42",
  "siteId": "site_demo_001",
  "type": "detection.created",
  "occurredAt": "2026-05-09T12:34:56.000Z",
  "data": {
    "className": "hard_hat",
    "confidence": 0.97,
    "bbox": { "x": 0.41, "y": 0.18, "w": 0.06, "h": 0.08 },
    "modelVersion": "fitech-ppe-v3"
  }
}
```

Response: `{ "id": "evt_...", "accepted": true }`

### `GET /v1/cameras`

List cameras visible to the API key.

Query params: `siteId`, `status`, `limit`, `pageToken`.

### `GET /v1/cameras/{cameraId}`

Fetch a single camera.

### `POST /v1/sites/{siteId}/cameras`

Register a new camera at a site.

```json
{
  "name": "Gate-3 PTZ",
  "rtspUrl": "rtsp://10.0.0.42:554/Streaming/Channels/101",
  "resolution": { "width": 3840, "height": 2160 },
  "fps": 25
}
```

### `GET /v1/detections`

Query historical detections.

Query params: `siteId`, `cameraId`, `className`, `from`, `to`, `minConfidence`, `limit`, `pageToken`.

### `GET /v1/sites`, `GET /v1/sites/{siteId}`

List or fetch sites visible to the API key.

### `POST /v1/alerts/{alertId}/acknowledge`

Acknowledge an alert.

```json
{ "note": "False positive — worker was at break area." }
```

---

## Webhooks

Webhook payloads are signed with HMAC-SHA-256 over the raw request body using your tenant's webhook secret. The signature is delivered in the `x-fitech-signature` header in the form `sha256=<hex>`.

See `examples/webhook-handler.ts` for verification.

Event types currently emitted:

- `detection.created`
- `alert.triggered`
- `alert.acknowledged`
- `camera.status_changed`
- `site.config_updated`

---

## OpenAPI 3.1 (placeholder)

```yaml
openapi: 3.1.0
info:
  title: FI Tech Platform API
  version: 0.1.0
  description: >-
    PLACEHOLDER OpenAPI sketch. Final spec ships with v1.0 GA.
  license:
    name: Proprietary (API surface). Client code Apache-2.0.
servers:
  - url: https://api.fitechco.com
    description: Production (PLACEHOLDER — swap to tenant URL)
security:
  - bearerAuth: []
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
  schemas:
    BoundingBox:
      type: object
      required: [x, y, w, h]
      properties:
        x: { type: number, minimum: 0, maximum: 1 }
        y: { type: number, minimum: 0, maximum: 1 }
        w: { type: number, minimum: 0, maximum: 1 }
        h: { type: number, minimum: 0, maximum: 1 }
    Camera:
      type: object
      required: [id, siteId, name, status, resolution, fps]
      properties:
        id: { type: string }
        siteId: { type: string }
        name: { type: string }
        rtspUrl: { type: string, nullable: true }
        status: { type: string, enum: [online, offline, degraded, unknown] }
        resolution:
          type: object
          properties:
            width: { type: integer }
            height: { type: integer }
        fps: { type: integer }
    Detection:
      type: object
      required: [id, cameraId, siteId, modelVersion, className, confidence, bbox, capturedAt]
      properties:
        id: { type: string }
        cameraId: { type: string }
        siteId: { type: string }
        modelVersion: { type: string }
        className: { type: string }
        confidence: { type: number, minimum: 0, maximum: 1 }
        bbox: { $ref: '#/components/schemas/BoundingBox' }
        trackId: { type: string, nullable: true }
        capturedAt: { type: string, format: date-time }
paths:
  /v1/cameras:
    get:
      summary: List cameras
      parameters:
        - in: query
          name: siteId
          schema: { type: string }
        - in: query
          name: status
          schema: { type: string }
      responses:
        '200':
          description: OK
  /v1/events:
    post:
      summary: Submit an event
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [cameraId, siteId, type, occurredAt, data]
      responses:
        '202':
          description: Accepted
```
