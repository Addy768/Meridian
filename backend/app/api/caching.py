"""HTTP caching hints for responses that only change when the model is retrained."""

from fastapi import Response

STATIC = "public, max-age=3600, stale-while-revalidate=86400"
LIVE = "public, max-age=300"


def static_cache(response: Response) -> None:
    response.headers["Cache-Control"] = STATIC


def live_cache(response: Response) -> None:
    response.headers["Cache-Control"] = LIVE
