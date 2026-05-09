"""
FI Tech Python REST client (seed example).

PLACEHOLDER base URL: https://api.fitechco.com
Swap to your tenant URL before production use.

Requirements:
    pip install httpx>=0.27

Usage:
    export FITECH_API_KEY=...
    python examples/python/client.py
"""

from __future__ import annotations

import hashlib
import hmac
import os
from dataclasses import dataclass, field
from typing import Any, Iterable, Optional

import httpx

DEFAULT_BASE_URL = "https://api.fitechco.com"
SDK_VERSION = "0.1.0"


class FitechApiError(Exception):
    def __init__(
        self,
        message: str,
        *,
        status: int,
        code: Optional[str] = None,
        request_id: Optional[str] = None,
        details: Any = None,
    ) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.request_id = request_id
        self.details = details


@dataclass
class FitechClient:
    api_key: str
    base_url: str = DEFAULT_BASE_URL
    timeout_s: float = 15.0
    user_agent_suffix: str = ""
    _http: httpx.Client = field(init=False, repr=False)

    def __post_init__(self) -> None:
        ua = f"fitechco-sdk-py/{SDK_VERSION}"
        if self.user_agent_suffix:
            ua = f"{ua} {self.user_agent_suffix}"
        self._http = httpx.Client(
            base_url=self.base_url.rstrip("/"),
            timeout=self.timeout_s,
            headers={
                "accept": "application/json",
                "authorization": f"Bearer {self.api_key}",
                "user-agent": ua,
            },
        )

    def close(self) -> None:
        self._http.close()

    def __enter__(self) -> "FitechClient":
        return self

    def __exit__(self, *_: object) -> None:
        self.close()

    # ---- low-level ----
    def _request(
        self,
        method: str,
        path: str,
        *,
        params: Optional[dict[str, Any]] = None,
        json: Any = None,
    ) -> Any:
        clean_params = {k: v for k, v in (params or {}).items() if v is not None}
        response = self._http.request(method, path, params=clean_params or None, json=json)
        request_id = response.headers.get("x-request-id")

        if response.status_code >= 400:
            try:
                payload = response.json()
            except ValueError:
                payload = response.text
            err = payload.get("error") if isinstance(payload, dict) else None
            raise FitechApiError(
                (err or {}).get("message") or f"HTTP {response.status_code}",
                status=response.status_code,
                code=(err or {}).get("code"),
                request_id=request_id,
                details=(err or {}).get("details") or payload,
            )

        if not response.content:
            return None
        return response.json()

    # ---- cameras ----
    def list_cameras(
        self,
        *,
        site_id: Optional[str] = None,
        status: Optional[str] = None,
        limit: Optional[int] = None,
        page_token: Optional[str] = None,
    ) -> dict[str, Any]:
        return self._request(
            "GET",
            "/v1/cameras",
            params={
                "siteId": site_id,
                "status": status,
                "limit": limit,
                "pageToken": page_token,
            },
        )

    def register_camera(
        self,
        site_id: str,
        *,
        name: str,
        rtsp_url: Optional[str],
        resolution: tuple[int, int],
        fps: int,
    ) -> dict[str, Any]:
        return self._request(
            "POST",
            f"/v1/sites/{site_id}/cameras",
            json={
                "name": name,
                "rtspUrl": rtsp_url,
                "resolution": {"width": resolution[0], "height": resolution[1]},
                "fps": fps,
            },
        )

    # ---- detections ----
    def list_detections(
        self,
        *,
        site_id: Optional[str] = None,
        camera_id: Optional[str] = None,
        class_name: Optional[str] = None,
        from_iso: Optional[str] = None,
        to_iso: Optional[str] = None,
        min_confidence: Optional[float] = None,
        limit: Optional[int] = None,
        page_token: Optional[str] = None,
    ) -> dict[str, Any]:
        return self._request(
            "GET",
            "/v1/detections",
            params={
                "siteId": site_id,
                "cameraId": camera_id,
                "className": class_name,
                "from": from_iso,
                "to": to_iso,
                "minConfidence": min_confidence,
                "limit": limit,
                "pageToken": page_token,
            },
        )

    # ---- events ----
    def submit_event(
        self,
        *,
        camera_id: str,
        site_id: str,
        event_type: str,
        occurred_at: str,
        data: dict[str, Any],
    ) -> dict[str, Any]:
        return self._request(
            "POST",
            "/v1/events",
            json={
                "cameraId": camera_id,
                "siteId": site_id,
                "type": event_type,
                "occurredAt": occurred_at,
                "data": data,
            },
        )

    # ---- alerts ----
    def acknowledge_alert(self, alert_id: str, *, note: Optional[str] = None) -> dict[str, Any]:
        return self._request(
            "POST",
            f"/v1/alerts/{alert_id}/acknowledge",
            json={"note": note},
        )


def verify_webhook_signature(*, body: bytes, signature: str, secret: str) -> bool:
    """Verify an HMAC-SHA-256 webhook signature.

    The expected `signature` header format is `sha256=<hex>`.
    """
    if signature.startswith("sha256="):
        expected_hex = signature[len("sha256=") :]
    else:
        expected_hex = signature
    expected_hex = expected_hex.strip().lower()
    if len(expected_hex) != 64 or any(c not in "0123456789abcdef" for c in expected_hex):
        return False
    actual = hmac.new(secret.encode("utf-8"), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(actual, expected_hex)


def _demo() -> None:
    api_key = os.environ.get("FITECH_API_KEY")
    if not api_key:
        raise SystemExit("FITECH_API_KEY env var is required.")
    base_url = os.environ.get("FITECH_BASE_URL", DEFAULT_BASE_URL)

    with FitechClient(api_key=api_key, base_url=base_url) as client:
        cameras = client.list_cameras(limit=5)
        for cam in (cameras or {}).get("items", []):
            print(f"{cam['id']:>16} {cam['status']:>8} {cam['name']}")


if __name__ == "__main__":
    _demo()
