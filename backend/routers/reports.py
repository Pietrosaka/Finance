"""Painel (dashboard), relatórios mensal/anual e notificações inteligentes."""

import calendar
import os
from datetime import date, datetime, timedelta
from typing import List, Optional
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query
from pymongo import UpdateOne

from lib.auth import current_member
from lib.db import db
from models.finance import (
    CartaoResumo, CategoriaResumo, ContaResumo, MetaResumo, Notificacao,
    NotificacaoLeitura, NotificacoesResposta, OrcamentoResumo, PainelData,
    RelatorioAnual, RelatorioMensal, ResumoFinanceiro, SerieAnual, SerieMensal,
    Transaction,
)

router = APIRouter(prefix="/api")
TZ = ZoneInfo(os.environ.get("APP_TZ", "America/Sao_Paulo"))

ROTULOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]


def _brl(valor: float) -> str:
    return f"R$ {valor:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def mes_atual() -> str:
    return datetime.now(TZ).strftime("%Y-%m")


def hoje() -> date:
    return datetime.now(TZ).date()


async def _soma_transacoes(user_id: str, filtro_extra: dict) -> dict:
    pipeline = [
        {"$match": {"user_id": user_id, **filtro_extra}},
        {"$group": {"_id": "$type", "total": {"$sum": "$amount"}}},
    ]
    out = {"receita": 0.0, "despesa": 0.0}
    async for r in db.transactions.aggregate(pipeline):
        out[r["_id"]] = round(r["total"], 2)
    return out


async def _por_categoria(user_id: str, filtro_extra: dict) -> List[CategoriaResumo]:
    pipeline = [
        {"$match": {"user_id": user_id, **filtro_extra}},
        {"$group": {"_id": "$category_id", "total": {"$sum": "$amount"}}},
        {"$sort": {"total": -1}},
    ]
    cats = {c["id"]: c for c in await db.categories.find({"user_id": user_id}).to_list(300)}
    resultado = []
    async for r in db.transactions.aggregate(pipeline):
        cat = cats.get(r["_id"], {})
        resultado.append(CategoriaResumo(
            categoria=cat.get("name", "Sem categoria"), cor=cat.get("color", "#64748B"),
            total=round(r["total"], 2)))
    return resultado


def _serie_meses(n: int) -> List[str]:
    hoje_dt = hoje()
    meses = []
    ano, mes = hoje_dt.year, hoje_dt.month
    for _ in range(n):
        meses.append(f"{ano:04d}-{mes:02d}")
        mes -= 1
        if mes == 0:
            mes, ano = 12, ano - 1
    return list(reversed(meses))


def _dia_valido(ano: int, mes: int, dia: int) -> date:
    """Dia 31 num mês de 30 dias cai no último dia do mês."""
    return date(ano, mes, min(dia, calendar.monthrange(ano, mes)[1]))


def _proximo_vencimento(hoje_dt: date, dia_venc: int) -> date:
    venc = _dia_valido(hoje_dt.year, hoje_dt.month, dia_venc)
    if venc >= hoje_dt:
        return venc
    ano, mes = (hoje_dt.year + 1, 1) if hoje_dt.month == 12 else (hoje_dt.year, hoje_dt.month + 1)
    return _dia_valido(ano, mes, dia_venc)


def _ultimo_fechamento(hoje_dt: date, dia_fech: int) -> date:
    fech = _dia_valido(hoje_dt.year, hoje_dt.month, dia_fech)
    if fech <= hoje_dt:
        return fech
    ano, mes = (hoje_dt.year - 1, 12) if hoje_dt.month == 1 else (hoje_dt.year, hoje_dt.month - 1)
    return _dia_valido(ano, mes, dia_fech)


async def _info_cartoes(user_id: str) -> List[CartaoResumo]:
    cartoes = await db.accounts.find({"user_id": user_id, "type": "cartao"}).to_list(50)
    resultado = []
    hoje_dt = hoje()
    for c in cartoes:
        limite = float(c.get("credit_limit", 0) or 0)
        dia_fech = int(c.get("closing_day", 1))
        dia_venc = int(c.get("due_day", 10))
        fechamento = _ultimo_fechamento(hoje_dt, dia_fech)  # fatura: gastos desde o último fechamento
        pipeline = [
            {"$match": {"user_id": user_id, "type": "despesa", "account_id": c["id"],
                        "date": {"$gte": fechamento.strftime("%Y-%m-%d")}}},
            {"$group": {"_id": None, "total": {"$sum": "$amount"}}},
        ]
        usado = 0.0
        async for r in db.transactions.aggregate(pipeline):
            usado = round(r["total"], 2)
        vencimento = _proximo_vencimento(hoje_dt, dia_venc)
        resultado.append(CartaoResumo(
            id=c["id"], nome=c["name"], bandeira=c.get("brand", ""), cor=c.get("color", "#3B82F6"),
            limite=limite, utilizado=usado, disponivel=round(limite - usado, 2),
            dia_fechamento=dia_fech, dia_vencimento=dia_venc,
            dias_para_vencimento=(vencimento - hoje_dt).days,
            pct_uso=round(usado / limite * 100, 1) if limite > 0 else 0.0,
        ))
    return resultado


# ==================== Painel ====================
@router.get("/painel", response_model=PainelData)
async def obter_painel(member: dict = Depends(current_member)):
    uid = member["user_id"]
    mes = mes_atual()

    resumo_mes = await _soma_transacoes(uid, {"date": {"$regex": f"^{mes}"}})
    contas = await db.accounts.find({"user_id": uid, "type": "banco"}).to_list(100)
    saldo_total = round(sum(float(c.get("balance", 0)) for c in contas), 2)

    cartoes = await _info_cartoes(uid)

    serie = []
    for m in _serie_meses(6):
        tot = await _soma_transacoes(uid, {"date": {"$regex": f"^{m}"}})
        serie.append(SerieMensal(mes=m, rotulo=ROTULOS[int(m[5:7]) - 1],
                                 receitas=tot["receita"], despesas=tot["despesa"]))

    por_categoria = (await _por_categoria(uid, {"date": {"$regex": f"^{mes}"}, "type": "despesa"}))[:8]

    contas_resumo = [ContaResumo(id=c["id"], nome=c["name"], cor=c.get("color", "#3B82F6"),
                                 saldo=round(float(c.get("balance", 0)), 2)) for c in contas]

    metas_docs = await db.goals.find({"user_id": uid}).sort("created_at", 1).to_list(50)
    metas = [MetaResumo(id=m["id"], nome=m["name"], meta=float(m["target_amount"]),
                        guardado=float(m["saved_amount"]),
                        pct=round(float(m["saved_amount"]) / float(m["target_amount"]) * 100, 1)
                        if float(m["target_amount"]) > 0 else 0.0,
                        cor=m.get("color", "#10B981")) for m in metas_docs]

    orcamentos_docs = await db.budgets.find({"user_id": uid}).to_list(100)
    cats = {c["id"]: c for c in await db.categories.find({"user_id": uid}).to_list(300)}
    gastos = await _gastos_por_categoria(uid, mes)
    orcamentos = []
    for o in orcamentos_docs:
        cat = cats.get(o["category_id"], {})
        limite = float(o["monthly_limit"])
        gasto = round(gastos.get(o["category_id"], 0.0), 2)
        orcamentos.append(OrcamentoResumo(
            id=o["id"], categoria=cat.get("name", "Sem categoria"), cor=cat.get("color", "#3B82F6"),
            limite=limite, gasto=gasto, pct=round(gasto / limite * 100, 1) if limite > 0 else 0.0))
    orcamentos.sort(key=lambda o: -o.pct)

    recentes = await db.transactions.find({"user_id": uid}).sort(
        [("date", -1), ("created_at", -1)]).to_list(6)

    notif = await listar_notificacoes_interno(member, cartoes)
    pendentes = await db.transactions.count_documents(
        {"user_id": uid, "status": "pendente", "date": {"$regex": f"^{mes}"}})

    return PainelData(
        resumo=ResumoFinanceiro(
            saldo_total=saldo_total,
            receitas_mes=resumo_mes["receita"],
            despesas_mes=resumo_mes["despesa"],
            economia_mes=round(resumo_mes["receita"] - resumo_mes["despesa"], 2),
            pendentes_mes=pendentes,
            limite_utilizado_cartoes=round(sum(c.utilizado for c in cartoes), 2),
        ),
        serie=serie,
        por_categoria=por_categoria,
        cartoes=cartoes,
        contas=contas_resumo,
        metas=metas,
        orcamentos=orcamentos,
        transacoes_recentes=[Transaction(**d) for d in recentes],
        notificacoes_nao_lidas=notif.nao_lidas,
    )


async def _gastos_por_categoria(uid: str, mes: str) -> dict:
    pipeline = [
        {"$match": {"user_id": uid, "type": "despesa", "date": {"$regex": f"^{mes}"}}},
        {"$group": {"_id": "$category_id", "total": {"$sum": "$amount"}}},
    ]
    return {r["_id"]: r["total"] async for r in db.transactions.aggregate(pipeline)}


# ==================== Relatórios ====================
@router.get("/relatorios/mensal", response_model=RelatorioMensal)
async def relatorio_mensal(member: dict = Depends(current_member),
                           ano: int = Query(0), mes: int = Query(0)):
    hoje_dt = hoje()
    ano = ano or hoje_dt.year
    mes = mes or hoje_dt.month
    if not 1 <= mes <= 12:
        raise HTTPException(status_code=422, detail="Mês inválido")
    uid = member["user_id"]
    prefixo = f"{ano:04d}-{mes:02d}"

    tot = await _soma_transacoes(uid, {"date": {"$regex": f"^{prefixo}"}})
    mes_ant = f"{ano:04d}-{mes - 1:02d}" if mes > 1 else f"{ano - 1:04d}-12"
    tot_ant = await _soma_transacoes(uid, {"date": {"$regex": f"^{mes_ant}"}})

    despesa_atual, despesa_ant = tot["despesa"], tot_ant["despesa"]
    variacao = 0.0
    if despesa_ant > 0:
        variacao = round((despesa_atual - despesa_ant) / despesa_ant * 100, 1)

    # Formas de pagamento e categorias falam de pra onde o dinheiro foi: só despesas.
    pagamentos: dict = {}
    pipeline = [
        {"$match": {"user_id": uid, "type": "despesa", "date": {"$regex": f"^{prefixo}"}}},
        {"$group": {"_id": "$payment_method", "total": {"$sum": "$amount"}}},
    ]
    async for r in db.transactions.aggregate(pipeline):
        metodo = r["_id"] or "outros"
        pagamentos[metodo] = pagamentos.get(metodo, 0.0) + r["total"]
    por_pagamento = [CategoriaResumo(categoria=k, cor="#3B82F6", total=round(v, 2))
                     for k, v in sorted(pagamentos.items(), key=lambda x: -x[1])]

    return RelatorioMensal(
        ano=ano, mes=mes, receitas=tot["receita"], despesas=tot["despesa"],
        saldo=round(tot["receita"] - tot["despesa"], 2),
        por_categoria=await _por_categoria(uid, {"type": "despesa", "date": {"$regex": f"^{prefixo}"}}),
        por_pagamento=por_pagamento,
        comparativo_mes_anterior=variacao,
    )


@router.get("/relatorios/anual", response_model=RelatorioAnual)
async def relatorio_anual(member: dict = Depends(current_member), ano: int = Query(0)):
    ano = ano or hoje().year
    uid = member["user_id"]

    serie: List[SerieAnual] = []
    melhor: Optional[tuple] = None
    pior: Optional[tuple] = None
    for m in range(1, 13):
        prefixo = f"{ano:04d}-{m:02d}"
        tot = await _soma_transacoes(uid, {"date": {"$regex": f"^{prefixo}"}})
        item = SerieAnual(mes=prefixo, rotulo=ROTULOS[m - 1],
                          receitas=tot["receita"], despesas=tot["despesa"])
        serie.append(item)
        if item.receitas or item.despesas:  # só meses com movimento entram na comparação
            saldo_m = item.receitas - item.despesas
            if melhor is None or saldo_m > melhor[0]:
                melhor = (saldo_m, item.rotulo)
            if pior is None or saldo_m < pior[0]:
                pior = (saldo_m, item.rotulo)

    total_receitas = round(sum(s.receitas for s in serie), 2)
    total_despesas = round(sum(s.despesas for s in serie), 2)
    meses_com_dados = len([s for s in serie if s.receitas or s.despesas]) or 1

    return RelatorioAnual(
        ano=ano, total_receitas=total_receitas, total_despesas=total_despesas,
        saldo=round(total_receitas - total_despesas, 2),
        media_mensal_despesas=round(total_despesas / meses_com_dados, 2),
        serie=serie,
        por_categoria=await _por_categoria(uid, {"type": "despesa", "date": {"$regex": f"^{ano:04d}"}}),
        melhor_mes=melhor[1] if melhor else "-",
        pior_mes=pior[1] if pior else "-",
    )


# ==================== Notificações ====================
async def listar_notificacoes_interno(member: dict, cartoes: Optional[List[CartaoResumo]] = None) -> NotificacoesResposta:
    uid = member["user_id"]
    mes = mes_atual()
    itens: List[Notificacao] = []

    if cartoes is None:
        cartoes = await _info_cartoes(uid)
    for cartao in cartoes:
        if cartao.dias_para_vencimento <= 5:
            nivel = "critico" if cartao.dias_para_vencimento <= 2 else "aviso"
            itens.append(Notificacao(
                key=f"cartao:{cartao.id}:{mes}",
                tipo="fatura", nivel=nivel,
                titulo=f"Fatura do {cartao.nome} vence em {cartao.dias_para_vencimento} dia(s)",
                mensagem=f"Valor atual da fatura: {_brl(cartao.utilizado)} — vencimento dia {cartao.dia_vencimento}.",
            ))

    orcamentos_docs = await db.budgets.find({"user_id": uid}).to_list(100)
    cats = {c["id"]: c for c in await db.categories.find({"user_id": uid}).to_list(300)}
    gastos = await _gastos_por_categoria(uid, mes)
    for o in orcamentos_docs:
        cat = cats.get(o["category_id"], {})
        limite = float(o["monthly_limit"])
        if limite <= 0:
            continue
        gasto = gastos.get(o["category_id"], 0.0)
        pct = gasto / limite * 100
        if pct >= 80:
            itens.append(Notificacao(
                key=f"orcamento:{o['id']}:{mes}",
                tipo="orcamento", nivel="critico" if pct > 100 else "aviso",
                titulo=f"Orçamento de {cat.get('name', 'categoria')} em {pct:.0f}%",
                mensagem=f"Você já gastou {_brl(gasto)} de {_brl(limite)} neste mês.",
            ))

    for m in await db.goals.find({"user_id": uid}).to_list(50):
        if float(m["target_amount"]) > 0 and float(m["saved_amount"]) >= float(m["target_amount"]):
            itens.append(Notificacao(
                key=f"meta:{m['id']}",
                tipo="meta", nivel="info",
                titulo=f"Meta concluída: {m['name']} 🎉",
                mensagem=f"Você alcançou o objetivo de {_brl(float(m['target_amount']))}.",
            ))

    lidos = {d["key"] for d in await db.notification_reads.find({"user_id": uid}).to_list(500)}
    for i in itens:
        i.lida = i.key in lidos
    nao_lidas = len([i for i in itens if not i.lida])
    return NotificacoesResposta(nao_lidas=nao_lidas, itens=itens)


@router.get("/notificacoes", response_model=NotificacoesResposta)
async def listar_notificacoes(member: dict = Depends(current_member)):
    return await listar_notificacoes_interno(member)


@router.post("/notificacoes/ler", response_model=NotificacoesResposta)
async def marcar_lidas(body: NotificacaoLeitura, member: dict = Depends(current_member)):
    uid = member["user_id"]
    if body.chaves:
        ops = [UpdateOne({"user_id": uid, "key": k},
                         {"$set": {"user_id": uid, "key": k, "lida_em": datetime.now(tz=TZ)}},
                         upsert=True) for k in body.chaves[:200]]
        await db.notification_reads.bulk_write(ops)
    return await listar_notificacoes_interno(member)
