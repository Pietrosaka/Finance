"""Dados de demonstração pré-carregados no primeiro login do usuário.

Idempotente: se o usuário já tem transações, não faz nada. Roda no primeiro acesso
(lib.auth.current_member) e qualquer falha é só logada, nunca bloqueia o login.
"""

import random
import zlib
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from lib.db import db
from models.finance import new_id

TZ = ZoneInfo("America/Sao_Paulo")

CATEGORIAS = [
    ("Alimentação", "despesa", "#EF4444", "🍽️"),
    ("Transporte", "despesa", "#F59E0B", "🚗"),
    ("Moradia", "despesa", "#3B82F6", "🏠"),
    ("Lazer", "despesa", "#8B5CF6", "🎮"),
    ("Saúde", "despesa", "#EC4899", "💊"),
    ("Educação", "despesa", "#06B6D4", "📚"),
    ("Compras", "despesa", "#F97316", "🛍️"),
    ("Assinaturas", "despesa", "#A855F7", "📺"),
    ("Salário", "receita", "#10B981", "💼"),
    ("Investimentos", "receita", "#22C55E", "📈"),
    ("Outros", "receita", "#64748B", "📦"),
]


def _fmt(d: datetime) -> str:
    return d.strftime("%Y-%m-%d")


async def seed_demo_data(user_id: str) -> None:
    if await db.transactions.count_documents({"user_id": user_id}) > 0:
        return

    rng = random.Random(zlib.crc32(user_id.encode()))  # estável entre reinícios do processo
    hoje = datetime.now(TZ)
    agora = datetime.now(tz=TZ)

    cats = {}
    docs_cat = []
    for nome, kind, cor, icone in CATEGORIAS:
        doc = {"id": new_id(), "user_id": user_id, "name": nome, "kind": kind,
               "color": cor, "icon": icone, "created_at": agora}
        cats[(nome, kind)] = doc["id"]
        docs_cat.append(doc)
    await db.categories.insert_many(docs_cat)

    contas = [
        {"id": new_id(), "name": "Nubank", "type": "cartao", "balance": 0.0,
         "credit_limit": 8000.0, "closing_day": 3, "due_day": 10, "brand": "Mastercard", "color": "#8B5CF6"},
        {"id": new_id(), "name": "Itaú", "type": "banco", "balance": 4530.75,
         "credit_limit": 0.0, "closing_day": 1, "due_day": 1, "brand": "", "color": "#F97316"},
        {"id": new_id(), "name": "Inter", "type": "banco", "balance": 3120.40,
         "credit_limit": 0.0, "closing_day": 1, "due_day": 1, "brand": "", "color": "#F59E0B"},
    ]
    for c in contas:
        c["user_id"] = user_id
        c["created_at"] = agora
    await db.accounts.insert_many(contas)

    acc_nubank, acc_itau, acc_inter = (c["id"] for c in contas)

    def t(descricao, valor, tipo, data, cat, conta, metodo="pix", status="pago"):
        return {
            "id": new_id(), "user_id": user_id, "description": descricao, "amount": round(valor, 2),
            "type": tipo, "date": data, "category_id": cat, "account_id": conta,
            "payment_method": metodo, "status": status, "notes": "",
            "created_at": agora,
        }

    transacoes = []
    # Últimos 4 meses, incluindo o mês atual (só até hoje)
    for offset in (3, 2, 1, 0):
        mes = hoje.month - offset
        ano = hoje.year
        while mes <= 0:
            mes += 12
            ano -= 1

        def d(dia: int) -> datetime:
            try:
                return datetime(ano, mes, dia, tzinfo=TZ)
            except ValueError:
                return datetime(ano, mes, 28, tzinfo=TZ)

        limite = _fmt(hoje) if offset == 0 else f"{ano:04d}-{mes:02d}-31"

        def add(trans):
            if trans["date"] <= limite:
                transacoes.append(trans)

        add(t("Salário mensal", 6800.0, "receita", _fmt(d(5)), cats[("Salário", "receita")], acc_inter, "transferencia"))
        if rng.random() < 0.7:
            add(t("Dividendos e rendimentos", rng.uniform(80, 340), "receita", _fmt(d(22)),
                  cats[("Investimentos", "receita")], acc_inter, "transferencia"))

        add(t("Aluguel do apartamento", 1850.0, "despesa", _fmt(d(10)), cats[("Moradia", "despesa")], acc_itau, "transferencia"))
        add(t("Condomínio e contas", 480.0, "despesa", _fmt(d(12)), cats[("Moradia", "despesa")], acc_itau, "boleto"))
        add(t("Mercado do mês", rng.uniform(420, 620), "despesa", _fmt(d(6)), cats[("Alimentação", "despesa")], acc_nubank, "credito"))
        add(t("Feira da semana", rng.uniform(90, 190), "despesa", _fmt(d(14)), cats[("Alimentação", "despesa")], acc_nubank, "credito"))
        add(t("Delivery - jantar", rng.uniform(45, 120), "despesa", _fmt(d(19)), cats[("Alimentação", "despesa")], acc_nubank, "credito"))
        add(t("Uber - trabalho", rng.uniform(22, 60), "despesa", _fmt(d(8)), cats[("Transporte", "despesa")], acc_nubank, "credito"))
        add(t("Gasolina", rng.uniform(180, 260), "despesa", _fmt(d(16)), cats[("Transporte", "despesa")], acc_nubank, "credito"))
        add(t("Netflix", 55.90, "despesa", _fmt(d(8)), cats[("Assinaturas", "despesa")], acc_nubank, "credito"))
        add(t("Spotify", 21.90, "despesa", _fmt(d(9)), cats[("Assinaturas", "despesa")], acc_nubank, "credito"))
        add(t("Academia", 99.90, "despesa", _fmt(d(5)), cats[("Saúde", "despesa")], acc_nubank, "credito"))
        add(t("Cinema com amigos", rng.uniform(60, 130), "despesa", _fmt(d(21)), cats[("Lazer", "despesa")], acc_itau, "debito"))
        add(t("Curso online", 149.00, "despesa", _fmt(d(18)), cats[("Educação", "despesa")], acc_itau, "credito"))
        if rng.random() < 0.8:
            add(t("Farmácia", rng.uniform(35, 140), "despesa", _fmt(d(24)), cats[("Saúde", "despesa")], acc_itau, "debito"))
        if rng.random() < 0.6:
            add(t("Roupas e acessórios", rng.uniform(120, 480), "despesa", _fmt(d(25)), cats[("Compras", "despesa")], acc_nubank, "credito"))

    # Uma conta pendente com vencimento daqui a 2 dias (fora do filtro de "até hoje")
    transacoes.append(t("Parcela do notebook", 320.0, "despesa", _fmt(hoje + timedelta(days=2)),
                        cats[("Compras", "despesa")], acc_itau, "boleto", "pendente"))

    await db.transactions.insert_many(transacoes)

    metas = [
        {"name": "Reserva de Emergência", "target_amount": 20000.0, "saved_amount": 8400.0,
         "deadline": _fmt(hoje + timedelta(days=365)), "color": "#10B981"},
        {"name": "Viagem para Fernando de Noronha", "target_amount": 12000.0, "saved_amount": 3200.0,
         "deadline": _fmt(hoje + timedelta(days=240)), "color": "#3B82F6"},
        {"name": "Novo MacBook", "target_amount": 14000.0, "saved_amount": 6150.0,
         "deadline": _fmt(hoje + timedelta(days=180)), "color": "#8B5CF6"},
    ]
    for m in metas:
        m.update({"id": new_id(), "user_id": user_id, "created_at": agora})
    await db.goals.insert_many(metas)

    orcamentos = [
        (cats[("Alimentação", "despesa")], 1500.0),
        (cats[("Transporte", "despesa")], 600.0),
        (cats[("Lazer", "despesa")], 500.0),
        (cats[("Compras", "despesa")], 700.0),
        (cats[("Assinaturas", "despesa")], 150.0),
    ]
    await db.budgets.insert_many([
        {"id": new_id(), "user_id": user_id, "category_id": cat_id, "monthly_limit": limite, "created_at": agora}
        for cat_id, limite in orcamentos
    ])
