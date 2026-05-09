/**
 * Example: discover an ONVIF camera, register it with the FI Tech platform,
 * then push periodic detection events.
 *
 * PLACEHOLDER: this example assumes an `onvif` package is installed and that
 * `FITECH_API_KEY` and `FITECH_BASE_URL` are set in the environment. Swap the
 * defaults to match your tenant.
 *
 * Run with: tsx examples/onvif-stream-to-fitech.ts
 */

import { FitechClient } from "../src/client.js";
import type { SubmitEventInput } from "../src/types.js";

// PLACEHOLDER: replace with your real ONVIF discovery integration.
// We keep this file dependency-free so it type-checks in CI.
interface OnvifDeviceInfo {
  manufacturer: string;
  model: string;
  serialNumber: string;
  rtspUrl: string;
  resolution: { width: number; height: number };
  fps: number;
}

async function discoverOnvifCamera(host: string): Promise<OnvifDeviceInfo> {
  // PLACEHOLDER body. Swap to: import { Cam } from "onvif"; new Cam({...})
  return {
    manufacturer: "Hikvision",
    model: "DS-2CD2T87G2-L",
    serialNumber: "PLACEHOLDER-SERIAL",
    rtspUrl: `rtsp://${host}:554/Streaming/Channels/101`,
    resolution: { width: 3840, height: 2160 },
    fps: 25,
  };
}

async function main(): Promise<void> {
  const baseUrl = process.env.FITECH_BASE_URL ?? "https://api.fitechco.com";
  const apiKey = process.env.FITECH_API_KEY;
  const siteId = process.env.FITECH_SITE_ID ?? "site_demo_001";
  const onvifHost = process.env.ONVIF_HOST ?? "192.0.2.10";

  if (!apiKey) {
    throw new Error("FITECH_API_KEY env var is required.");
  }

  const client = new FitechClient({ baseUrl, apiKey });

  console.log(`Discovering ONVIF camera at ${onvifHost}...`);
  const device = await discoverOnvifCamera(onvifHost);

  console.log(`Registering camera with site ${siteId}...`);
  const camera = await client.cameras.register(siteId, {
    name: `${device.manufacturer} ${device.model} (${device.serialNumber})`,
    rtspUrl: device.rtspUrl,
    resolution: device.resolution,
    fps: device.fps,
  });
  console.log(`Registered camera id=${camera.id}`);

  // Push a sample heartbeat / detection event every 30s.
  setInterval(async () => {
    const event: SubmitEventInput = {
      cameraId: camera.id,
      siteId,
      type: "detection.created",
      occurredAt: new Date().toISOString(),
      data: {
        className: "person",
        confidence: 0.92,
        bbox: { x: 0.41, y: 0.32, w: 0.08, h: 0.22 },
        modelVersion: "fitech-ppe-v3",
      },
    };
    try {
      const result = await client.events.submit(event);
      console.log(`Event accepted id=${result.id}`);
    } catch (err) {
      console.error("Failed to submit event:", err);
    }
  }, 30_000);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
