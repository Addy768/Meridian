"""One shared HTTP client with timeouts, retries and exponential backoff."""

import asyncio
import logging
import random

import httpx

from .config import get_settings

log = logging.getLogger(__name__)

RETRY_STATUS = {429, 500, 502, 503, 504}
USER_AGENT = "Meridian/1.1 (+https://github.com/meridian)"

_client: httpx.AsyncClient | None = None


def get_client() -> httpx.AsyncClient:
    global _client
    if _client is None or _client.is_closed:
        _client = httpx.AsyncClient(
            timeout=get_settings().http_timeout_seconds,
            follow_redirects=True,
            headers={"User-Agent": USER_AGENT},
            limits=httpx.Limits(max_connections=50, max_keepalive_connections=20),
        )
    return _client


def set_client(client: httpx.AsyncClient | None) -> None:
    """Swap the client (tests inject an httpx.MockTransport)."""
    global _client
    _client = client


async def close_client() -> None:
    global _client
    if _client is not None:
        await _client.aclose()
        _client = None


async def request(method: str, url: str, *, retries: int = 2, **kwargs) -> httpx.Response:
    """Send a request, retrying transient failures (timeouts, 429, 5xx) with jittered backoff."""
    for attempt in range(retries + 1):
        try:
            resp = await get_client().request(method, url, **kwargs)
            if resp.status_code not in RETRY_STATUS or attempt == retries:
                return resp
            wait = float(resp.headers.get("retry-after", 0)) or 0.4 * 2**attempt
        except (httpx.TimeoutException, httpx.TransportError) as exc:
            if attempt == retries:
                raise
            wait = 0.4 * 2**attempt
            log.debug("retrying %s after %s", url, exc)
        await asyncio.sleep(min(wait, 4) + random.random() * 0.2)
    raise RuntimeError("unreachable")


async def get(url: str, **kwargs) -> httpx.Response:
    return await request("GET", url, **kwargs)


async def get_json(url: str, **kwargs) -> dict:
    resp = await get(url, **kwargs)
    resp.raise_for_status()
    return resp.json()
