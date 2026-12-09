"""Conexão compartilhada com o MongoDB — importe `client`/`db` daqui (server.py, routers, seed)."""

import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, DESCENDING, IndexModel

load_dotenv(Path(__file__).parent.parent / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

logger = logging.getLogger(__name__)

# Uma entrada por coleção: todo campo que uma rota filtra, ordena ou deduplica.
# Aplicado por ensure_indexes() na inicialização.
INDEXES: dict[str, list[IndexModel]] = {
    "users": [
        IndexModel([("user_id", ASCENDING)], name="user_id", unique=True),
        IndexModel([("role", ASCENDING)], name="role"),
    ],
    "accounts": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("user_id", ASCENDING), ("created_at", ASCENDING)], name="user_created"),
    ],
    "transactions": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("user_id", ASCENDING), ("date", DESCENDING)], name="user_date"),
        IndexModel([("user_id", ASCENDING), ("category_id", ASCENDING)], name="user_category"),
        IndexModel([("user_id", ASCENDING), ("account_id", ASCENDING)], name="user_account"),
    ],
    "categories": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("user_id", ASCENDING), ("kind", ASCENDING)], name="user_kind"),
    ],
    "goals": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("user_id", ASCENDING), ("created_at", ASCENDING)], name="user_created"),
    ],
    "budgets": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("user_id", ASCENDING), ("category_id", ASCENDING)], name="user_category", unique=True),
    ],
    "ai_messages": [
        IndexModel([("user_id", ASCENDING), ("created_at", ASCENDING)], name="user_created"),
    ],
    "notification_reads": [
        IndexModel([("user_id", ASCENDING), ("key", ASCENDING)], name="user_key", unique=True),
    ],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:  # um por vez: uma especificação ruim só pula ela mesma
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:  # nunca travar o boot por causa de índice
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)
