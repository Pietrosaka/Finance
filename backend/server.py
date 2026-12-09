import asyncio
import logging
import os
from contextlib import asynccontextmanager, suppress
from pathlib import Path

from dotenv import load_dotenv
from fastapi import APIRouter, FastAPI
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

from clerk_auth import clerk_router  # noqa: E402
from lib.db import client, ensure_indexes  # noqa: E402
from routers.admin import router as admin_router  # noqa: E402
from routers.ai import router as ai_router  # noqa: E402
from routers.finance import router as finance_router  # noqa: E402
from routers.profile import router as profile_router  # noqa: E402
from routers.reports import router as reports_router  # noqa: E402


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Índices em segundo plano: uma construção grande não pode travar o boot.
    app.state.index_task = asyncio.create_task(ensure_indexes())
    yield
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()


app = FastAPI(title="Finance.com API", lifespan=lifespan)

api_router = APIRouter(prefix="/api")


@api_router.get("/")
async def root():
    return {"message": "Finance.com API no ar"}


app.include_router(api_router)
app.include_router(clerk_router)
app.include_router(finance_router)
app.include_router(reports_router)
app.include_router(ai_router)
app.include_router(admin_router)
app.include_router(profile_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=[o.strip() for o in os.environ.get("CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
