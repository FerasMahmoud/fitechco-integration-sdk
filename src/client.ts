/**
 * @fitechco/sdk REST client skeleton.
 *
 * PLACEHOLDER base URL: https://api.fitechco.com
 * Swap to your tenant URL before production use.
 */

import type {
  Alert,
  Camera,
  ClientConfig,
  Detection,
  ListCamerasParams,
  ListDetectionsParams,
  ListResponse,
  RegisterCameraInput,
  Site,
  SubmitEventInput,
} from "./types.js";

const DEFAULT_BASE_URL = "https://api.fitechco.com";
const DEFAULT_TIMEOUT_MS = 15_000;
const SDK_VERSION = "0.1.0";

export class FitechApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly requestId?: string;
  readonly details?: unknown;

  constructor(
    message: string,
    init: { status: number; code?: string; requestId?: string; details?: unknown },
  ) {
    super(message);
    this.name = "FitechApiError";
    this.status = init.status;
    this.code = init.code;
    this.requestId = init.requestId;
    this.details = init.details;
  }
}

export class FitechClient {
  readonly cameras: CamerasResource;
  readonly detections: DetectionsResource;
  readonly events: EventsResource;
  readonly sites: SitesResource;
  readonly alerts: AlertsResource;

  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly authHeader: string;
  private readonly userAgent: string;

  constructor(config: ClientConfig) {
    if (!config.apiKey && !config.accessToken) {
      throw new Error(
        "FitechClient: provide either `apiKey` or `accessToken` in config.",
      );
    }
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.authHeader = config.apiKey
      ? `Bearer ${config.apiKey}`
      : `Bearer ${config.accessToken}`;
    const suffix = config.userAgentSuffix ? ` ${config.userAgentSuffix}` : "";
    this.userAgent = `fitechco-sdk-js/${SDK_VERSION}${suffix}`;

    this.cameras = new CamerasResource(this);
    this.detections = new DetectionsResource(this);
    this.events = new EventsResource(this);
    this.sites = new SitesResource(this);
    this.alerts = new AlertsResource(this);
  }

  async request<T>(
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    path: string,
    options: { query?: Record<string, unknown>; body?: unknown } = {},
  ): Promise<T> {
    const url = new URL(`${this.baseUrl}${path}`);
    if (options.query) {
      for (const [key, value] of Object.entries(options.query)) {
        if (value === undefined || value === null) continue;
        url.searchParams.set(key, String(value));
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchImpl(url.toString(), {
        method,
        headers: {
          accept: "application/json",
          authorization: this.authHeader,
          "user-agent": this.userAgent,
          ...(options.body !== undefined
            ? { "content-type": "application/json" }
            : {}),
        },
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      const requestId = response.headers.get("x-request-id") ?? undefined;
      const text = await response.text();
      const payload: unknown = text ? safeParseJson(text) : undefined;

      if (!response.ok) {
        const errBody = isErrorBody(payload) ? payload.error : undefined;
        throw new FitechApiError(
          errBody?.message ?? `HTTP ${response.status} ${response.statusText}`,
          {
            status: response.status,
            code: errBody?.code,
            requestId,
            details: errBody?.details ?? payload,
          },
        );
      }

      return payload as T;
    } finally {
      clearTimeout(timer);
    }
  }
}

class CamerasResource {
  constructor(private readonly client: FitechClient) {}

  list(params: ListCamerasParams = {}): Promise<ListResponse<Camera>> {
    return this.client.request<ListResponse<Camera>>("GET", "/v1/cameras", {
      query: {
        siteId: params.siteId,
        status: params.status,
        limit: params.limit,
        pageToken: params.pageToken,
      },
    });
  }

  get(cameraId: string): Promise<Camera> {
    return this.client.request<Camera>("GET", `/v1/cameras/${encodeURIComponent(cameraId)}`);
  }

  register(siteId: string, input: RegisterCameraInput): Promise<Camera> {
    return this.client.request<Camera>(
      "POST",
      `/v1/sites/${encodeURIComponent(siteId)}/cameras`,
      { body: input },
    );
  }
}

class DetectionsResource {
  constructor(private readonly client: FitechClient) {}

  list(params: ListDetectionsParams = {}): Promise<ListResponse<Detection>> {
    return this.client.request<ListResponse<Detection>>("GET", "/v1/detections", {
      query: {
        siteId: params.siteId,
        cameraId: params.cameraId,
        className: params.className,
        from: params.from,
        to: params.to,
        minConfidence: params.minConfidence,
        limit: params.limit,
        pageToken: params.pageToken,
      },
    });
  }

  submit(detection: Omit<Detection, "id">): Promise<Detection> {
    return this.client.request<Detection>("POST", "/v1/detections", {
      body: detection,
    });
  }
}

class EventsResource {
  constructor(private readonly client: FitechClient) {}

  submit(input: SubmitEventInput): Promise<{ id: string; accepted: true }> {
    return this.client.request<{ id: string; accepted: true }>(
      "POST",
      "/v1/events",
      { body: input },
    );
  }
}

class SitesResource {
  constructor(private readonly client: FitechClient) {}

  list(): Promise<ListResponse<Site>> {
    return this.client.request<ListResponse<Site>>("GET", "/v1/sites");
  }

  get(siteId: string): Promise<Site> {
    return this.client.request<Site>("GET", `/v1/sites/${encodeURIComponent(siteId)}`);
  }
}

class AlertsResource {
  constructor(private readonly client: FitechClient) {}

  acknowledge(alertId: string, note?: string): Promise<Alert> {
    return this.client.request<Alert>(
      "POST",
      `/v1/alerts/${encodeURIComponent(alertId)}/acknowledge`,
      { body: { note } },
    );
  }
}

/**
 * Verify an HMAC-SHA-256 webhook signature using a Web Crypto subtle digest.
 * Works in Node 20+, Bun, Deno, and browsers.
 *
 * The expected `signature` header format is `sha256=<hex>`.
 */
export async function verifyWebhookSignature(args: {
  body: string | ArrayBuffer | Uint8Array;
  signature: string;
  secret: string;
}): Promise<boolean> {
  const expectedHex = stripPrefix(args.signature.trim(), "sha256=");
  if (!/^[0-9a-f]+$/i.test(expectedHex) || expectedHex.length !== 64) {
    return false;
  }

  const enc = new TextEncoder();
  const keyData = enc.encode(args.secret);
  const bodyData =
    typeof args.body === "string"
      ? enc.encode(args.body)
      : args.body instanceof Uint8Array
        ? args.body
        : new Uint8Array(args.body);

  const key = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, bodyData);
  const actualHex = bufferToHex(new Uint8Array(sigBuf));

  return constantTimeEqual(actualHex, expectedHex.toLowerCase());
}

function stripPrefix(value: string, prefix: string): string {
  return value.startsWith(prefix) ? value.slice(prefix.length) : value;
}

function bufferToHex(buf: Uint8Array): string {
  let out = "";
  for (let i = 0; i < buf.length; i++) {
    out += buf[i].toString(16).padStart(2, "0");
  }
  return out;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function safeParseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isErrorBody(
  value: unknown,
): value is { error: { message?: string; code?: string; details?: unknown } } {
  return (
    typeof value === "object" &&
    value !== null &&
    "error" in (value as Record<string, unknown>) &&
    typeof (value as { error: unknown }).error === "object"
  );
}

export type { Alert, Camera, Detection, Event, Site } from "./types.js";
