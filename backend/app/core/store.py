"""Tiny SQLite key-value store with expiry — persists caches and sessions across restarts."""

import asyncio
import json
import sqlite3
import threading
import time
from pathlib import Path
from typing import Any

from .config import BACKEND_ROOT, get_settings


class Store:
    def __init__(self, path: Path | str):
        if str(path) != ":memory:":
            Path(path).parent.mkdir(parents=True, exist_ok=True)
        self._db = sqlite3.connect(str(path), check_same_thread=False)
        self._lock = threading.Lock()
        with self._lock:
            self._db.execute("PRAGMA journal_mode=WAL")
            self._db.execute(
                "CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL, stored_at REAL NOT NULL, expires_at REAL)"
            )
            self._db.commit()

    # sync core ---------------------------------------------------------------

    def _get(self, key: str, include_expired: bool) -> tuple[Any, float, bool] | None:
        with self._lock:
            row = self._db.execute("SELECT value, stored_at, expires_at FROM kv WHERE key = ?", (key,)).fetchone()
        if not row:
            return None
        value, stored_at, expires_at = row
        fresh = expires_at is None or expires_at > time.time()
        if not fresh and not include_expired:
            return None
        return json.loads(value), stored_at, fresh

    def _set(self, key: str, value: Any, ttl: float | None) -> None:
        now = time.time()
        with self._lock:
            self._db.execute(
                "INSERT OR REPLACE INTO kv (key, value, stored_at, expires_at) VALUES (?, ?, ?, ?)",
                (key, json.dumps(value, default=str), now, now + ttl if ttl else None),
            )
            self._db.commit()

    def _delete(self, key: str) -> None:
        with self._lock:
            self._db.execute("DELETE FROM kv WHERE key = ?", (key,))
            self._db.commit()

    def _stats(self) -> dict[str, int]:
        with self._lock:
            rows = self._db.execute(
                "SELECT substr(key, 1, instr(key, ':') - 1) AS kind, COUNT(*) FROM kv GROUP BY kind"
            ).fetchall()
        return {kind or "other": n for kind, n in rows}

    def _purge(self, older_than: float) -> int:
        with self._lock:
            cur = self._db.execute(
                "DELETE FROM kv WHERE expires_at IS NOT NULL AND expires_at < ?", (time.time() - older_than,)
            )
            self._db.commit()
            return cur.rowcount

    # async API ---------------------------------------------------------------

    async def get(self, key: str, include_expired: bool = False):
        hit = await asyncio.to_thread(self._get, key, include_expired)
        return hit

    async def set(self, key: str, value: Any, ttl: float | None = None) -> None:
        await asyncio.to_thread(self._set, key, value, ttl)

    async def delete(self, key: str) -> None:
        await asyncio.to_thread(self._delete, key)

    async def stats(self) -> dict[str, int]:
        """Cached entries per key prefix (signals, geo, fx, session, ...)."""
        return await asyncio.to_thread(self._stats)

    async def purge(self, older_than: float = 7 * 86400) -> int:
        """Drop entries that expired more than `older_than` seconds ago (stale copies are kept a while)."""
        return await asyncio.to_thread(self._purge, older_than)

    def close(self) -> None:
        with self._lock:
            self._db.close()


_store: Store | None = None


def get_store() -> Store:
    global _store
    if _store is None:
        path = get_settings().database_path or BACKEND_ROOT / ".data" / "meridian.db"
        _store = Store(path)
    return _store


def set_store(store: Store | None) -> None:
    global _store
    _store = store
