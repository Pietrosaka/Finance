"""Perfil do usuário: dados pessoais e gestão dos próprios dados financeiros."""

import logging

from fastapi import APIRouter, Depends, HTTPException

from lib.auth import current_member, effective_role
from lib.db import db
from models.finance import MeResposta, ProfileUpdate

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api")

COLECOES_USUARIO = ["accounts", "transactions", "categories", "goals", "budgets", "ai_messages", "notification_reads"]


async def _resposta(member: dict) -> MeResposta:
    uid = member["user_id"]
    tem_dados = await db.transactions.count_documents({"user_id": uid}) > 0
    return MeResposta(
        user_id=uid,
        role=effective_role(member.get("role")),
        name=member.get("name") or "",
        email=member.get("email") or "",
        created_at=member.get("created_at"),
        tem_dados=tem_dados,
    )


@router.get("/me", response_model=MeResposta)
async def me(member: dict = Depends(current_member)):
    return await _resposta(member)


@router.patch("/me", response_model=MeResposta)
async def atualizar_perfil(body: ProfileUpdate, member: dict = Depends(current_member)):
    uid = member["user_id"]
    await db.users.update_one({"user_id": uid}, {"$set": {"name": body.name.strip()}})
    return await _resposta(await db.users.find_one({"user_id": uid}))


async def _limpar(uid: str) -> None:
    for c in COLECOES_USUARIO:
        await db[c].delete_many({"user_id": uid})


@router.post("/me/dados-demo")
async def recarregar_demo(member: dict = Depends(current_member)):
    """Limpa e recria os dados de demonstração — ação explícita do usuário."""
    from lib.demo_seed import seed_demo_data

    uid = member["user_id"]
    await _limpar(uid)
    try:
        await seed_demo_data(uid)
    except Exception as exc:
        logger.error("recarga de dados de demonstracao falhou para %s: %s", uid, exc)
        await _limpar(uid)  # não deixa dado pela metade
        raise HTTPException(status_code=500, detail="Não foi possível recarregar os dados de demonstração.") from exc
    return {"ok": True, "mensagem": "Dados de demonstração recarregados"}


@router.delete("/me/dados")
async def limpar_dados(member: dict = Depends(current_member)):
    """Remove todos os dados financeiros do usuário — ação explícita do usuário."""
    await _limpar(member["user_id"])
    return {"ok": True, "mensagem": "Dados removidos"}
