"""Painel administrativo: estatísticas da plataforma e gestão de papéis."""

from fastapi import APIRouter, Depends, HTTPException

from lib.auth import IN_ENV, RANK, ROLES, effective_role, require_role
from lib.db import db
from models.finance import AdminStats, RoleIn

router = APIRouter(prefix="/api")


@router.get("/admin/estatisticas", response_model=AdminStats)
async def estatisticas(admin: dict = Depends(require_role("admin"))):
    usuarios = await db.users.find(IN_ENV).to_list(5000)
    ids = [u["user_id"] for u in usuarios]
    escopo = {"user_id": {"$in": ids}}  # tudo restrito ao ambiente (preview/live) dos usuários listados

    receitas = despesas = 0.0
    total_transacoes = 0
    async for r in db.transactions.aggregate([
        {"$match": escopo},
        {"$group": {"_id": "$type", "total": {"$sum": "$amount"}, "qtd": {"$sum": 1}}},
    ]):
        total_transacoes += r["qtd"]
        if r["_id"] == "receita":
            receitas = round(r["total"], 2)
        else:
            despesas = round(r["total"], 2)

    admins = len([u for u in usuarios if effective_role(u.get("role")) == "admin"])
    nomes = {u["user_id"]: u.get("name") or u.get("email") or u["user_id"][:8] for u in usuarios}

    top_usuarios = []
    async for r in db.transactions.aggregate([
        {"$match": escopo},
        {"$group": {"_id": "$user_id", "qtd": {"$sum": 1}, "volume": {"$sum": "$amount"}}},
        {"$sort": {"qtd": -1}},
        {"$limit": 5},
    ]):
        top_usuarios.append({
            "user_id": r["_id"], "nome": nomes.get(r["_id"], r["_id"][:8]),
            "transacoes": r["qtd"], "volume": round(r["volume"], 2),
        })

    return AdminStats(
        total_usuarios=len(usuarios),
        total_transacoes=total_transacoes,
        total_receitas=receitas,
        total_despesas=despesas,
        total_contas=await db.accounts.count_documents(escopo),
        total_metas=await db.goals.count_documents(escopo),
        total_categorias=await db.categories.count_documents(escopo),
        admins=admins,
        top_usuarios=top_usuarios,
    )


@router.get("/users")
async def list_users(admin: dict = Depends(require_role("admin"))):
    people = await db.users.find(IN_ENV, {"_id": 0}).to_list(1000)
    return {"roles": [r for r in ROLES if RANK[r] <= RANK[admin["role"]]],
            "users": [{**p, "role": effective_role(p.get("role"))} for p in people]}


@router.patch("/users/{user_id}/role")
async def set_role(user_id: str, body: RoleIn, admin: dict = Depends(require_role("admin"))):
    if body.role not in ROLES or RANK[body.role] > RANK[admin["role"]]:
        raise HTTPException(status_code=403, detail="Não permitido")
    target = await db.users.find_one({"user_id": user_id, **IN_ENV}, {"_id": 0})
    if target is None:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    if (effective_role(target.get("role")) == "admin" and body.role != "admin"
            and await db.users.count_documents({"role": "admin", **IN_ENV}) <= 1):
        raise HTTPException(status_code=409, detail="É necessário manter pelo menos um administrador")
    await db.users.update_one({"user_id": user_id}, {"$set": {"role": body.role}})
    return {"user_id": user_id, "role": body.role}
