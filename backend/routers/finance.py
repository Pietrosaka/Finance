"""Contas, transações, categorias, metas e orçamentos — CRUD completo por usuário."""

import re
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pymongo import ReturnDocument

from lib.auth import current_member
from lib.db import db
from models.finance import (
    Account, AccountCreate, AccountUpdate, Budget, BudgetComGasto, BudgetCreate,
    BudgetUpdate, Category, CategoryCreate, CategoryUpdate, Goal, GoalCreate,
    GoalUpdate, Transaction, TransactionCreate, TransactionUpdate,
)

router = APIRouter(prefix="/api")


def _member_id(member: dict) -> str:
    return member["user_id"]


async def _get_own(collection: str, doc_id: str, user_id: str) -> Optional[dict]:
    return await db[collection].find_one({"id": doc_id, "user_id": user_id})


# ==================== Contas ====================
@router.get("/contas", response_model=List[Account])
async def listar_contas(member: dict = Depends(current_member)):
    docs = await db.accounts.find({"user_id": _member_id(member)}).sort("created_at", 1).to_list(200)
    return [Account(**d) for d in docs]


@router.post("/contas", response_model=Account, status_code=201)
async def criar_conta(body: AccountCreate, member: dict = Depends(current_member)):
    conta = Account(user_id=_member_id(member), **body.model_dump())
    await db.accounts.insert_one(conta.model_dump())
    return conta


@router.patch("/contas/{conta_id}", response_model=Account)
async def editar_conta(conta_id: str, body: AccountUpdate, member: dict = Depends(current_member)):
    dados = {k: v for k, v in body.model_dump().items() if v is not None}
    if not dados:
        raise HTTPException(status_code=422, detail="Nada para atualizar")
    doc = await db.accounts.find_one_and_update(
        {"id": conta_id, "user_id": _member_id(member)}, {"$set": dados},
        return_document=ReturnDocument.AFTER)
    if not doc:
        raise HTTPException(status_code=404, detail="Conta não encontrada")
    return Account(**doc)


@router.delete("/contas/{conta_id}")
async def excluir_conta(conta_id: str, member: dict = Depends(current_member)):
    uid = _member_id(member)
    if not await db.accounts.find_one({"id": conta_id, "user_id": uid}):
        raise HTTPException(status_code=404, detail="Conta não encontrada")
    if await db.transactions.count_documents({"user_id": uid, "account_id": conta_id}) > 0:
        raise HTTPException(status_code=409, detail="Esta conta tem transações. Exclua ou mova as transações antes.")
    await db.accounts.delete_one({"id": conta_id, "user_id": uid})
    return {"ok": True}


# ==================== Transações ====================
@router.get("/transacoes", response_model=List[Transaction])
async def listar_transacoes(
    member: dict = Depends(current_member),
    mes: str = Query("", pattern=r"^(\d{4}(-\d{2})?)?$", description="Filtro YYYY-MM"),
    tipo: str = Query(""),
    categoria_id: str = Query(""),
    conta_id: str = Query(""),
    q: str = Query("", max_length=100, description="Busca na descrição"),
    limite: int = Query(500, ge=1, le=2000),
):
    filtro: dict = {"user_id": _member_id(member)}
    if mes:
        filtro["date"] = {"$regex": f"^{mes}"}
    if tipo in ("receita", "despesa"):
        filtro["type"] = tipo
    if categoria_id:
        filtro["category_id"] = categoria_id
    if conta_id:
        filtro["account_id"] = conta_id
    if q:
        filtro["description"] = {"$regex": re.escape(q), "$options": "i"}
    docs = await db.transactions.find(filtro).sort([("date", -1), ("created_at", -1)]).to_list(limite)
    return [Transaction(**d) for d in docs]


def _delta(tipo: str, amount: float) -> float:
    return amount if tipo == "receita" else -amount


async def _ajustar_saldo_banco(conta_id: str, user_id: str, delta: float) -> None:
    if not conta_id:
        return
    conta = await db.accounts.find_one({"id": conta_id, "user_id": user_id})
    if conta and conta.get("type") == "banco":
        await db.accounts.update_one({"id": conta_id, "user_id": user_id}, {"$inc": {"balance": round(delta, 2)}})


async def _aplicar(doc: dict, uid: str, sinal: int) -> None:
    """Soma (sinal=1) ou desfaz (sinal=-1) o efeito de uma transação no saldo.

    Só transações pagas mexem no saldo: pendente ainda não saiu nem entrou.
    """
    if doc.get("status", "pago") != "pago":
        return
    await _ajustar_saldo_banco(doc.get("account_id", ""), uid, sinal * _delta(doc["type"], float(doc["amount"])))


@router.post("/transacoes", response_model=Transaction, status_code=201)
async def criar_transacao(body: TransactionCreate, member: dict = Depends(current_member)):
    uid = _member_id(member)
    trans = Transaction(user_id=uid, **body.model_dump())
    await db.transactions.insert_one(trans.model_dump())
    await _aplicar(trans.model_dump(), uid, 1)
    return trans


@router.patch("/transacoes/{trans_id}", response_model=Transaction)
async def editar_transacao(trans_id: str, body: TransactionUpdate, member: dict = Depends(current_member)):
    uid = _member_id(member)
    atual = await _get_own("transactions", trans_id, uid)
    if not atual:
        raise HTTPException(status_code=404, detail="Transação não encontrada")
    dados = {k: v for k, v in body.model_dump().items() if v is not None}
    if not dados:
        raise HTTPException(status_code=422, detail="Nada para atualizar")

    # desfaz o impacto antigo e aplica o novo (apenas contas bancárias, só se pago)
    await _aplicar(atual, uid, -1)
    await _aplicar({**atual, **dados}, uid, 1)

    doc = await db.transactions.find_one_and_update(
        {"id": trans_id, "user_id": uid}, {"$set": dados}, return_document=ReturnDocument.AFTER)
    return Transaction(**doc)


@router.delete("/transacoes/{trans_id}")
async def excluir_transacao(trans_id: str, member: dict = Depends(current_member)):
    uid = _member_id(member)
    atual = await _get_own("transactions", trans_id, uid)
    if not atual:
        raise HTTPException(status_code=404, detail="Transação não encontrada")
    await _aplicar(atual, uid, -1)
    await db.transactions.delete_one({"id": trans_id, "user_id": uid})
    return {"ok": True}


# ==================== Categorias ====================
@router.get("/categorias", response_model=List[Category])
async def listar_categorias(member: dict = Depends(current_member)):
    docs = await db.categories.find({"user_id": _member_id(member)}).sort("name", 1).to_list(200)
    return [Category(**d) for d in docs]


@router.post("/categorias", response_model=Category, status_code=201)
async def criar_categoria(body: CategoryCreate, member: dict = Depends(current_member)):
    existente = await db.categories.find_one({"user_id": _member_id(member), "name": body.name})
    if existente:
        raise HTTPException(status_code=409, detail="Já existe uma categoria com esse nome")
    cat = Category(user_id=_member_id(member), **body.model_dump())
    await db.categories.insert_one(cat.model_dump())
    return cat


@router.patch("/categorias/{cat_id}", response_model=Category)
async def editar_categoria(cat_id: str, body: CategoryUpdate, member: dict = Depends(current_member)):
    dados = {k: v for k, v in body.model_dump().items() if v is not None}
    if not dados:
        raise HTTPException(status_code=422, detail="Nada para atualizar")
    doc = await db.categories.find_one_and_update(
        {"id": cat_id, "user_id": _member_id(member)}, {"$set": dados},
        return_document=ReturnDocument.AFTER)
    if not doc:
        raise HTTPException(status_code=404, detail="Categoria não encontrada")
    return Category(**doc)


@router.delete("/categorias/{cat_id}")
async def excluir_categoria(cat_id: str, member: dict = Depends(current_member)):
    uid = _member_id(member)
    if not await db.categories.find_one({"id": cat_id, "user_id": uid}):
        raise HTTPException(status_code=404, detail="Categoria não encontrada")
    if await db.transactions.count_documents({"user_id": uid, "category_id": cat_id}) > 0:
        raise HTTPException(status_code=409, detail="Esta categoria tem transações. Mude a categoria delas antes de excluir.")
    await db.budgets.delete_many({"user_id": uid, "category_id": cat_id})  # orçamento sem categoria não faz sentido
    await db.categories.delete_one({"id": cat_id, "user_id": uid})
    return {"ok": True}


# ==================== Metas ====================
@router.get("/metas", response_model=List[Goal])
async def listar_metas(member: dict = Depends(current_member)):
    docs = await db.goals.find({"user_id": _member_id(member)}).sort("created_at", 1).to_list(200)
    return [Goal(**d) for d in docs]


@router.post("/metas", response_model=Goal, status_code=201)
async def criar_meta(body: GoalCreate, member: dict = Depends(current_member)):
    meta = Goal(user_id=_member_id(member), **body.model_dump())
    await db.goals.insert_one(meta.model_dump())
    return meta


@router.patch("/metas/{meta_id}", response_model=Goal)
async def editar_meta(meta_id: str, body: GoalUpdate, member: dict = Depends(current_member)):
    uid = _member_id(member)
    dados = {k: v for k, v in body.model_dump().items() if v is not None}
    if "deposito" in dados:
        deposito = dados.pop("deposito")
        atual = await _get_own("goals", meta_id, uid)
        if not atual:
            raise HTTPException(status_code=404, detail="Meta não encontrada")
        dados["saved_amount"] = max(0.0, round(float(atual["saved_amount"]) + deposito, 2))
    if not dados:
        raise HTTPException(status_code=422, detail="Nada para atualizar")
    doc = await db.goals.find_one_and_update(
        {"id": meta_id, "user_id": uid}, {"$set": dados}, return_document=ReturnDocument.AFTER)
    if not doc:
        raise HTTPException(status_code=404, detail="Meta não encontrada")
    return Goal(**doc)


@router.delete("/metas/{meta_id}")
async def excluir_meta(meta_id: str, member: dict = Depends(current_member)):
    uid = _member_id(member)
    if not await db.goals.find_one({"id": meta_id, "user_id": uid}):
        raise HTTPException(status_code=404, detail="Meta não encontrada")
    await db.goals.delete_one({"id": meta_id, "user_id": uid})
    return {"ok": True}


# ==================== Orçamentos ====================
@router.get("/orcamentos", response_model=List[BudgetComGasto])
async def listar_orcamentos(
    member: dict = Depends(current_member),
    mes: str = Query("", pattern=r"^(\d{4}-\d{2})?$"),
):
    from routers.reports import mes_atual

    uid = _member_id(member)
    mes_ref = mes or mes_atual()
    orcamentos = await db.budgets.find({"user_id": uid}).to_list(200)
    cats = {c["id"]: c for c in await db.categories.find({"user_id": uid}).to_list(200)}

    pipeline = [
        {"$match": {"user_id": uid, "type": "despesa", "date": {"$regex": f"^{mes_ref}"}}},
        {"$group": {"_id": "$category_id", "total": {"$sum": "$amount"}}},
    ]
    gastos = {r["_id"]: r["total"] async for r in db.transactions.aggregate(pipeline)}

    resultado = []
    for o in orcamentos:
        cat = cats.get(o["category_id"], {})
        gasto = round(gastos.get(o["category_id"], 0.0), 2)
        limite = float(o["monthly_limit"])
        resultado.append(BudgetComGasto(
            id=o["id"], category_id=o["category_id"], categoria=cat.get("name", "Sem categoria"),
            cor=cat.get("color", "#3B82F6"), monthly_limit=limite, gasto_atual=gasto,
            pct=round(gasto / limite * 100, 1) if limite > 0 else 0.0,
        ))
    resultado.sort(key=lambda b: -b.pct)
    return resultado


@router.post("/orcamentos", response_model=Budget, status_code=201)
async def criar_orcamento(body: BudgetCreate, member: dict = Depends(current_member)):
    uid = _member_id(member)
    if not await db.categories.find_one({"id": body.category_id, "user_id": uid}):
        raise HTTPException(status_code=404, detail="Categoria não encontrada")
    if await db.budgets.find_one({"user_id": uid, "category_id": body.category_id}):
        raise HTTPException(status_code=409, detail="Essa categoria já possui um orçamento")
    orc = Budget(user_id=uid, **body.model_dump())
    await db.budgets.insert_one(orc.model_dump())
    return orc


@router.patch("/orcamentos/{orc_id}", response_model=Budget)
async def editar_orcamento(orc_id: str, body: BudgetUpdate, member: dict = Depends(current_member)):
    dados = {k: v for k, v in body.model_dump().items() if v is not None}
    if not dados:
        raise HTTPException(status_code=422, detail="Nada para atualizar")
    doc = await db.budgets.find_one_and_update(
        {"id": orc_id, "user_id": _member_id(member)}, {"$set": dados},
        return_document=ReturnDocument.AFTER)
    if not doc:
        raise HTTPException(status_code=404, detail="Orçamento não encontrado")
    return Budget(**doc)


@router.delete("/orcamentos/{orc_id}")
async def excluir_orcamento(orc_id: str, member: dict = Depends(current_member)):
    uid = _member_id(member)
    if not await db.budgets.find_one({"id": orc_id, "user_id": uid}):
        raise HTTPException(status_code=404, detail="Orçamento não encontrado")
    await db.budgets.delete_one({"id": orc_id, "user_id": uid})
    return {"ok": True}
