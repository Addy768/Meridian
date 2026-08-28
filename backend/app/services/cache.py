import time
from typing import Any, Awaitable, Callable


class TTLCache:
    def __init__(self, ttl: int):
        self.ttl = ttl
        self._store: dict[str, tuple[float, Any]] = {}

    async def get_or_set(self, key: str, fn: Callable[[], Awaitable[Any]]) -> Any:
        hit = self._store.get(key)
        if hit and time.monotonic() - hit[0] < self.ttl:
            return hit[1]
        value = await fn()
        self._store[key] = (time.monotonic(), value)
        return value
