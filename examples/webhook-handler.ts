/**
 * Example: Express webhook handler that verifies the FI Tech HMAC-SHA-256
 * signature before processing detection events.
 *
 * PLACEHOLDER: install `express` and `@types/express`. Set FITECH_WEBHOOK_SECRET
 * to the secret shown in the FI Tech console -> Settings -> Webhooks.
 *
 * Run with: tsx examples/webhook-handler.ts
 */

import { verifyWebhookSignature } from "../src/client.js";
import type { Event } from "../src/types.js";

// PLACEHOLDER: minimal express type stub so this file type-checks without the
// real dependency installed. Swap `import express from "express"` once you add
// the package.
interface ExpressLike {
  post(
    path: string,
    ...handlers: Array<
      (req: ExpressRequest, res: ExpressResponse, next?: () => void) => unknown
    >
  ): unknown;
  listen(port: number, cb?: () => void): unknown;
  use(handler: unknown): unknown;
}
interface ExpressRequest {
  body: Buffer;
  header(name: string): string | undefined;
}
interface ExpressResponse {
  status(code: number): ExpressResponse;
  send(body?: unknown): unknown;
}

async function buildApp(): Promise<ExpressLike> {
  // PLACEHOLDER: replace with `const express = (await import("express")).default;`
  // For the seed repo we expose a no-op stub so the example type-checks in CI.
  const express = (() => {
    const app: ExpressLike = {
      post: () => undefined,
      listen: (port, cb) => {
        cb?.();
        return undefined;
      },
      use: () => undefined,
    };
    return Object.assign(() => app, { raw: () => () => undefined });
  })();

  const app = express();
  // Capture the raw body — required for HMAC verification.
  app.use(express.raw({ type: "application/json" }));

  app.post("/webhooks/fitech", async (req, res) => {
    const secret = process.env.FITECH_WEBHOOK_SECRET;
    if (!secret) {
      res.status(500).send({ error: "FITECH_WEBHOOK_SECRET not configured" });
      return;
    }

    const signature = req.header("x-fitech-signature") ?? "";
    const isValid = await verifyWebhookSignature({
      body: req.body,
      signature,
      secret,
    });

    if (!isValid) {
      res.status(401).send({ error: "invalid signature" });
      return;
    }

    let event: Event;
    try {
      event = JSON.parse(req.body.toString("utf8")) as Event;
    } catch {
      res.status(400).send({ error: "invalid json" });
      return;
    }

    switch (event.type) {
      case "alert.triggered":
        // TODO: route to incident system, page on-call, etc.
        console.log(`alert.triggered id=${event.id} tenant=${event.tenantId}`);
        break;
      case "detection.created":
        console.log(`detection.created id=${event.id}`);
        break;
      case "camera.status_changed":
        console.log(`camera.status_changed id=${event.id}`);
        break;
      default:
        console.log(`unhandled event type=${event.type}`);
    }

    res.status(204).send();
  });

  return app;
}

async function main(): Promise<void> {
  const port = Number(process.env.PORT ?? 8787);
  const app = await buildApp();
  app.listen(port, () => {
    console.log(`Listening for FI Tech webhooks on :${port}/webhooks/fitech`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
