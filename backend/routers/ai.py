"""Assistente de IA financeira: analisa os dados reais do usuário via Claude (Anthropic API)."""

import logging
import os
from datetime import timedelta
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from lib.auth import current_member
from lib.db import db
from models.finance import AiMessage, ChatCreate, utcnow

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api")

SYSTEM_PROMPT = """Você é o assistente financeiro do Finance.com, um app de finanças pessoais brasileiro.
- Responda SEMPRE em português brasileiro, com tom amigável, direto e profissional.
- Use os dados financeiros reais do usuário fornecidos no contexto para fundamentar cada análise.
- Identifique hábitos, padrões de consumo e possíveis desperdícios; sugira melhorias práticas e acionáveis.
- Formate valores como R$ 1.234,56 (padrão brasileiro).
- Seja objetivo: no máximo 3 parágrafos curtos ou uma lista de até 5 itens com recomendações.
- Nunca invente dados que não estejam no contexto; se algo não estiver disponível, diga isso.
- Você não é consultor financeiro certificado: não dê recomendação de investimento específica."""

# Modelo configurável por variável de ambiente (AI_MODEL).
MODELO_PADRAO = "claude-haiku-5-5"

# Teto de mensagens por usuário por dia UTC, pra ninguém queimar a chave.
LIMITE_PADRAO = 20


def _fmt(valor: float) -> str:
    return f"R$ {valor:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


async def _contexto_financeiro(user_id: str) -> str:
    from routers.reports import _info_cartoes, _por_categoria, _serie_meses, _soma_transacoes, mes_atual

    mes = mes_atual()
    linhas = ["## Dados financeiros atuais do usuário"]

    tot = await _soma_transacoes(user_id, {"date": {"$regex": f"^{mes}"}})
    linhas.append(f"Mês atual ({mes}): receitas {_fmt(tot['receita'])}, despesas {_fmt(tot['despesa'])}, "
                  f"saldo {_fmt(tot['receita'] - tot['despesa'])}.")

    contas = await db.accounts.find({"user_id": user_id, "type": "banco"}).to_list(50)
    saldo = sum(float(c.get("balance", 0)) for c in contas)
    nomes = ", ".join(f"{c['name']} {_fmt(float(c.get('balance', 0)))}" for c in contas) or "nenhuma"
    linhas.append(f"Contas bancárias: saldo total {_fmt(saldo)} ({nomes}).")

    cartoes = await _info_cartoes(user_id)
    if cartoes:
        linhas.append("Cartões de crédito: " + "; ".join(
            f"{c.nome}: fatura {_fmt(c.utilizado)} de {_fmt(c.limite)} ({c.pct_uso:.0f}% usado, "
            f"vence em {c.dias_para_vencimento} dias)" for c in cartoes) + ".")

    cats = await _por_categoria(user_id, {"date": {"$regex": f"^{mes}"}, "type": "despesa"})
    if cats:
        top = ", ".join(f"{c.categoria} {_fmt(c.total)}" for c in cats[:6])
        linhas.append(f"Maiores categorias de despesa no mês: {top}.")

    serie_txt = []
    for m in _serie_meses(6):
        t = await _soma_transacoes(user_id, {"date": {"$regex": f"^{m}"}})
        serie_txt.append(f"{m}: receitas {_fmt(t['receita'])}, despesas {_fmt(t['despesa'])}")
    linhas.append("Evolução dos últimos 6 meses: " + "; ".join(serie_txt) + ".")

    orcamentos = await db.budgets.find({"user_id": user_id}).to_list(50)
    if orcamentos:
        nomes_cats = {c["id"]: c.get("name") for c in await db.categories.find({"user_id": user_id}).to_list(300)}
        gasto_por_nome = {c.categoria: c.total for c in cats}
        orc_txt = []
        for o in orcamentos:
            nome = nomes_cats.get(o["category_id"], "?")
            orc_txt.append(f"{nome}: {_fmt(gasto_por_nome.get(nome, 0.0))} de {_fmt(float(o['monthly_limit']))}")
        linhas.append("Orçamentos mensais: " + "; ".join(orc_txt) + ".")

    metas = await db.goals.find({"user_id": user_id}).to_list(50)
    if metas:
        linhas.append("Metas de economia: " + "; ".join(
            f"{m['name']}: {_fmt(float(m['saved_amount']))} de {_fmt(float(m['target_amount']))}" for m in metas) + ".")

    return "\n".join(linhas)


def _montar_historico(docs: list, nova_mensagem: str) -> list[dict]:
    """Converte o histórico salvo no formato da API (alternando user/assistant, começando por user)."""
    msgs: list[dict] = []
    for h in docs:
        role = "assistant" if h["role"] == "assistant" else "user"
        if msgs and msgs[-1]["role"] == role:
            msgs[-1]["content"] += "\n\n" + h["content"]
        else:
            msgs.append({"role": role, "content": h["content"]})
    while msgs and msgs[0]["role"] != "user":
        msgs.pop(0)
    if msgs and msgs[-1]["role"] == "user":
        msgs[-1]["content"] += "\n\n" + nova_mensagem
    else:
        msgs.append({"role": "user", "content": nova_mensagem})
    return msgs


async def _reservar_cota_ia(user_id: str, limite: int) -> bool:
    if limite <= 0:
        return False
    dia = utcnow().date().isoformat()
    filtro = {"_id": user_id, "dia": dia, "quantidade": {"$lt": limite}}
    await db.ai_usage.update_one(
        {"_id": user_id, "dia": {"$ne": dia}},
        {"$set": {"dia": dia, "quantidade": 0}},
    )
    try:
        uso = await db.ai_usage.find_one_and_update(
            filtro,
            {"$inc": {"quantidade": 1}},
            upsert=True,
            return_document=ReturnDocument.AFTER,
        )
    except DuplicateKeyError:
        # Another request created or exhausted this user's counter first.
        uso = await db.ai_usage.find_one_and_update(
            filtro,
            {"$inc": {"quantidade": 1}},
            return_document=ReturnDocument.AFTER,
        )
    return uso is not None


@router.post("/ia/chat", response_model=AiMessage)
async def conversar_ia(body: ChatCreate, member: dict = Depends(current_member)):
    uid = member["user_id"]
    mensagem = body.mensagem.strip()
    if not mensagem:
        raise HTTPException(status_code=422, detail="Mensagem vazia")

    api_key = os.environ.get("ANTHROPIC_API_KEY", "")
    if not api_key:
        raise HTTPException(status_code=503, detail="O assistente de IA não está configurado neste ambiente.")

    limite = int(os.environ.get("AI_DAILY_LIMIT", LIMITE_PADRAO))
    if not await _reservar_cota_ia(uid, limite):
        raise HTTPException(
            status_code=429,
            detail=f"Você chegou ao limite de {limite} mensagens por dia com o assistente. Volte amanhã.")

    from anthropic import AsyncAnthropic

    historico = await db.ai_messages.find({"user_id": uid}).sort("created_at", -1).to_list(10)
    messages = _montar_historico(list(reversed(historico)), mensagem)

    contexto = await _contexto_financeiro(uid)
    client = AsyncAnthropic(api_key=api_key)
    try:
        resposta = await client.messages.create(
            model=os.environ.get("AI_MODEL", MODELO_PADRAO),
            max_tokens=800,
            system=SYSTEM_PROMPT + "\n\n" + contexto,
            messages=messages,
        )
        texto = "".join(b.text for b in resposta.content if getattr(b, "type", "") == "text").strip()
    except Exception as exc:
        logger.error("falha ao chamar a IA: %s", exc)
        raise HTTPException(
            status_code=502,
            detail="O assistente de IA está indisponível neste momento. Tente novamente em instantes.") from exc

    agora = utcnow()
    user_msg = AiMessage(user_id=uid, role="user", content=mensagem, created_at=agora)
    bot_msg = AiMessage(user_id=uid, role="assistant", content=texto or "Não consegui gerar uma resposta agora.",
                        created_at=agora + timedelta(milliseconds=1))  # evita empate na ordenação
    await db.ai_messages.insert_many([user_msg.model_dump(), bot_msg.model_dump()])
    return bot_msg


@router.get("/ia/historico", response_model=List[AiMessage])
async def historico_ia(member: dict = Depends(current_member)):
    docs = await db.ai_messages.find({"user_id": member["user_id"]}).sort("created_at", 1).to_list(200)
    return [AiMessage(**d) for d in docs]


@router.delete("/ia/historico")
async def limpar_historico_ia(member: dict = Depends(current_member)):
    await db.ai_messages.delete_many({"user_id": member["user_id"]})
    return {"ok": True}
