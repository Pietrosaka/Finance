"""Papéis, resolução do membro logado e guarda de admin.

A lista de papéis fica no código; o papel de cada pessoa fica no banco
(coleção users, chaveada por user_id).
"""

import logging
import os
from datetime import datetime, timezone

import requests
from fastapi import Depends, HTTPException

from clerk_auth import require_user
from lib.db import db

logger = logging.getLogger(__name__)

ROLES = ["admin", "member"]
DEFAULT_ROLE = "member"
RETIRED_ROLES: dict[str, str] = {}
RANK = {r: len(ROLES) - i for i, r in enumerate(ROLES)}

# Qual instância do Clerk autenticou a pessoa (preview/dev x live).
ENV = "live" if os.environ.get("CLERK_PUBLISHABLE_KEY", "").startswith("pk_live_") else "preview"
IN_ENV = {"env": {"$in": [ENV, None]}}


def effective_role(role) -> str:
    role = RETIRED_ROLES.get(role, role)
    return role if role in ROLES else DEFAULT_ROLE


def _clerk_profile(user_id: str) -> dict:
    """Uma consulta ao Clerk no primeiro login (nunca por requisição).

    Retorna o e-mail principal verificado e o nome, se existirem.
    """
    r = requests.get(
        f"https://api.clerk.com/v1/users/{user_id}",
        timeout=10,
        headers={"Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}", "User-Agent": "financas-app"},
    )
    r.raise_for_status()
    data = r.json()
    emails = [
        e["email_address"].lower()
        for e in data.get("email_addresses", [])
        if (e.get("verification") or {}).get("status") == "verified"
    ]
    name = " ".join(p for p in [data.get("first_name"), data.get("last_name")] if p)
    return {"emails": emails, "name": name}


def _is_admin(emails: list[str]) -> bool:
    admins = {e.strip().lower() for e in os.environ.get("ADMIN_EMAIL", "").split(",") if e.strip()}
    return any(e in admins for e in emails)


async def current_member(user: dict = Depends(require_user)) -> dict:
    uid = user["user_id"]
    member = await db.users.find_one({"user_id": uid})
    if member is None or not member.get("role"):
        # Primeiro login: define o papel pelo ADMIN_EMAIL, guarda e-mail/nome e
        # pré-carrega dados de demonstração pra pessoa explorar o app na hora.
        try:
            profile = _clerk_profile(uid)
        except Exception as exc:  # sem Clerk não há como saber; entra como membro
            logger.error("consulta ao Clerk falhou para %s: %s", uid, exc)
            profile = {"emails": [], "name": ""}
        role = "admin" if _is_admin(profile["emails"]) else DEFAULT_ROLE
        email = profile["emails"][0] if profile["emails"] else ""
        if member is None:
            from lib.demo_seed import seed_demo_data

            await db.users.insert_one({
                "user_id": uid, "role": role, "env": ENV, "name": profile["name"],
                "email": email, "created_at": datetime.now(timezone.utc),
            })
            try:
                await seed_demo_data(uid)
            except Exception as exc:  # dados de demonstração nunca podem bloquear o login
                logger.error("seed de dados de demonstracao falhou para %s: %s", uid, exc)
        else:
            await db.users.update_one({"user_id": uid}, {"$set": {"role": role, "email": email}})
        member = await db.users.find_one({"user_id": uid})
    if member.get("env") != ENV:
        await db.users.update_one({"user_id": uid}, {"$set": {"env": ENV}})
    return {**member, "env": ENV, "role": effective_role(member.get("role"))}


def require_role(*roles: str):
    async def check(member: dict = Depends(current_member)) -> dict:
        if member["role"] not in roles:
            raise HTTPException(status_code=403, detail="Acesso restrito")
        return member

    return check
