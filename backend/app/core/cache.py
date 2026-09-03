"""Read-through cache: SQLite-backed, single-flight, serves stale data when a refresh fails."""

import asyncio
import logging
from collections.abc import Awaitable, Callable
from typing import Any

from .store import get_store

log = logging.getLogger(__name__)

_inflight: dict[str, asyncio.Future] = {}


async def cached(key: str, ttl: float, fetch: Callable[[], Awaitable[Any]]) -> Any:
    """Return a fresh cached value, or fetch it once even under concurrent callers.

    If the fetch fails or returns None and an expired copy exists, the stale copy is
    returned so a flaky upstream never blanks the UI.
    """
    store = get_store()
    hit = await store.get(key, include_expired=True)
    if hit and hit[2]:
        return hit[0]

    if key in _inflight:
        return await asyncio.shield(_inflight[key])

    future: asyncio.Future = asyncio.get_running_loop().create_future()
    _inflight[key] = future
    try:
        try:
            value = await fetch()
        except Exception as exc:  # upstream failure: fall back to stale
            log.warning("fetch failed for %s: %s", key, exc)
            value = None
        if value is not None:
            await store.set(key, value, ttl)
        elif hit:
            log.info("serving stale %s", key)
            value = hit[0]
        future.set_result(value)
        return value
    except BaseException as exc:
        future.set_exception(exc)
        future.exception()  # mark retrieved; the caller re-raises below
        raise
    finally:
        _inflight.pop(key, None)
