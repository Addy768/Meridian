from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api.routes import chat, cities, meta
from .api.routes.meta import VERSION
from .core.config import get_settings
from .core.errors import register_error_handlers
from .core.logging import setup_logging


def create_app() -> FastAPI:
    settings = get_settings()
    setup_logging(settings.log_level)

    app = FastAPI(title="Meridian API", version=VERSION)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["*"],
    )
    register_error_handlers(app)
    for router in (meta.router, cities.router, chat.router):
        app.include_router(router, prefix="/api")
    return app


app = create_app()
