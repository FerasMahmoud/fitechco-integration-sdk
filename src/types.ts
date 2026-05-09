/**
 * @fitechco/sdk type definitions.
 *
 * These describe the wire format used by the FI Tech platform REST API.
 * See docs/API.md for the placeholder OpenAPI 3.1 sketch.
 */

export type IsoDateTime = string;

export type DetectionClass =
  | "person"
  | "hard_hat"
  | "hi_vis_vest"
  | "gloves"
  | "safety_glasses"
  | "harness"
  | "vehicle"
  | "fall_event"
  | "intrusion_event"
  | "defect"
  | string;

export interface BoundingBox {
  /** Top-left X in normalized [0,1] coordinates. */
  x: number;
  /** Top-left Y in normalized [0,1] coordinates. */
  y: number;
  /** Width in normalized [0,1] coordinates. */
  w: number;
  /** Height in normalized [0,1] coordinates. */
  h: number;
}

export interface Detection {
  id: string;
  cameraId: string;
  siteId: string;
  modelVersion: string;
  className: DetectionClass;
  confidence: number;
  bbox: BoundingBox;
  trackId?: string;
  capturedAt: IsoDateTime;
  /** Optional anonymized worker-track key. Never personally identifying. */
  trackKey?: string;
  /** Per-class extra attributes. Schema is class-specific. */
  attributes?: Record<string, unknown>;
}

export type CameraStatus = "online" | "offline" | "degraded" | "unknown";

export interface Camera {
  id: string;
  siteId: string;
  name: string;
  rtspUrl?: string;
  status: CameraStatus;
  resolution: { width: number; height: number };
  fps: number;
  zonesCount: number;
  installedAt: IsoDateTime;
  lastSeenAt?: IsoDateTime;
}

export interface Site {
  id: string;
  name: string;
  region: string;
  timezone: string;
  cameraCount: number;
  /** Whether the site has signed off PDPL data-sharing addendum. */
  pdplDataSharingEnabled: boolean;
}

export type AlertSeverity = "info" | "low" | "medium" | "high" | "critical";

export interface Alert {
  id: string;
  siteId: string;
  cameraId: string;
  severity: AlertSeverity;
  category: "ppe" | "intrusion" | "fall" | "defect" | "system" | string;
  message: string;
  triggeredAt: IsoDateTime;
  acknowledgedAt?: IsoDateTime;
  acknowledgedBy?: string;
  detectionIds: string[];
}

export type EventType =
  | "detection.created"
  | "alert.triggered"
  | "alert.acknowledged"
  | "camera.status_changed"
  | "site.config_updated";

export interface Event<T = unknown> {
  id: string;
  type: EventType;
  occurredAt: IsoDateTime;
  tenantId: string;
  data: T;
}

export interface ListResponse<T> {
  items: T[];
  nextPageToken?: string;
}

export interface ListCamerasParams {
  siteId?: string;
  status?: CameraStatus;
  limit?: number;
  pageToken?: string;
}

export interface ListDetectionsParams {
  siteId?: string;
  cameraId?: string;
  className?: DetectionClass;
  from?: IsoDateTime;
  to?: IsoDateTime;
  minConfidence?: number;
  limit?: number;
  pageToken?: string;
}

export interface RegisterCameraInput {
  name: string;
  rtspUrl?: string;
  resolution: { width: number; height: number };
  fps: number;
}

export interface SubmitEventInput {
  cameraId: string;
  siteId: string;
  type: EventType;
  occurredAt: IsoDateTime;
  data: Record<string, unknown>;
}

export interface ClientConfig {
  /**
   * Base URL of the FI Tech platform.
   *
   * PLACEHOLDER: swap to the tenant URL provided by FI Tech onboarding.
   * Default points at the public production gateway.
   */
  baseUrl?: string;
  /** Tenant API key. Required unless `accessToken` is supplied. */
  apiKey?: string;
  /** OAuth 2.0 access token. Required unless `apiKey` is supplied. */
  accessToken?: string;
  /** Optional fetch implementation override (e.g. for testing). */
  fetch?: typeof fetch;
  /** Default request timeout in ms. Default: 15000. */
  timeoutMs?: number;
  /** Optional user-agent suffix. */
  userAgentSuffix?: string;
}
