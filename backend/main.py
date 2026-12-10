"""FastAPI entry point. Vercel loads `app` from this module (vercel.json: main:app)."""

import logging
import os

from fastapi import FastAPI

from app.routes import admin, auth, chat, health, site, stats

logging.basicConfig(level=logging.INFO)

IS_PRODUCTION = os.environ.get("VERCEL_ENV") == "production"

# Interactive docs are local-only; hidden in production to avoid exposing the API surface.
app = FastAPI(
    title="Rakesh Prajapati Portfolio API",
    docs_url=None if IS_PRODUCTION else "/api/docs",
    redoc_url=None,
    openapi_url=None if IS_PRODUCTION else "/api/openapi.json",
)

app.include_router(health.router)
app.include_router(site.router)
app.include_router(stats.router)
app.include_router(chat.router)
app.include_router(auth.router)
app.include_router(admin.router)