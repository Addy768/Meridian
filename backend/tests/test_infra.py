import asyncio
import time

import httpx
import pytest

from app.core import http
from app.core.cache import cached


async def test_store_expiry_keeps_stale_copy(memory_store):
    await memory_store.set("k", {"v": 1}, ttl=0.01)
    await asyncio.sleep(0.02)
    assert await memory_store.get("k") is None
    value, _, fresh = await memory_store.get("k", include_expired=True)
    assert value == {"v": 1} and not fresh


async def test_cached_is_single_flight():
    calls = 0

    async def fetch():
        nonlocal calls
        calls += 1
        await asyncio.sleep(0.02)
        return {"n": calls}

    results = await asyncio.gather(*(cached("same", 60, fetch) for _ in range(5)))
    assert calls == 1
    assert all(r == {"n": 1} for r in results)


async def test_cached_serves_stale_when_refresh_fails(memory_store):
    await memory_store.set("wx", {"temp": 20}, ttl=0.01)
    await asyncio.sleep(0.02)

    async def broken():
        raise httpx.ConnectError("down")

    assert await cached("wx", 60, broken) == {"temp": 20}


async def test_http_retries_transient_errors():
    attempts = []

    def handler(req):
        attempts.append(time.monotonic())
        return httpx.Response(503) if len(attempts) < 3 else httpx.Response(200, json={"ok": True})

    http.set_client(httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    try:
        assert await http.get_json("https://example.test/x") == {"ok": True}
        assert len(attempts) == 3
    finally:
        await http.close_client()


async def test_http_gives_up_after_retries():
    http.set_client(httpx.AsyncClient(transport=httpx.MockTransport(lambda r: httpx.Response(500))))
    try:
        with pytest.raises(httpx.HTTPStatusError):
            await http.get_json("https://example.test/x", retries=1)
    finally:
        await http.close_client()
