import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from .api.routes import chat, cities, meta
from .api.routes.meta import VERSION
from .core.config import get_settings
from .core.errors import register_error_handlers
from .core.http import close_client
from .core.logging import setup_logging
from .core.middleware import RequestContextMiddleware
from .core.store import get_store
from .domain.engine import get_engine

log = logging.getLogger("meridian")


@asynccontextmanager
async def lifespan(_: FastAPI):
    engine = get_engine()  # load data + model once, before the first request
    purged = await get_store().purge()
    log.info("ready: %d cities, %d stale cache rows purged", len(engine.df), purged)
    yield
    await close_client()


def create_app() -> FastAPI:
    settings = get_settings()
    setup_logging(settings.log_level)

    app = FastAPI(title="Meridian API", version=VERSION, lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "POST", "DELETE"],
        allow_headers=["*"],
        expose_headers=["X-Request-ID", "Server-Timing"],
    )
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(RequestContextMiddleware)
    register_error_handlers(app)
    for router in (meta.router, cities.router, chat.router):
        app.include_router(router, prefix="/api")
    return app


app = create_app()
