"""Testes de ponta a ponta da API com banco em memória (mongomock) e login simulado."""

import asyncio
import os
import sys
from pathlib import Path

os.environ.setdefault("MONGO_URL", "mongodb://localhost:27017")
os.environ.setdefault("DB_NAME", "teste")
os.environ.setdefault("CLERK_SECRET_KEY", "sk_test_x")
sys.path.insert(0, str(Path(__file__).parent.parent))

import pytest
from fastapi import HTTPException
from httpx import ASGITransport, AsyncClient
from mongomock_motor import AsyncMongoMockClient

import lib.db as libdb

mock_client = AsyncMongoMockClient()
libdb.db = mock_client["teste"]

import lib.auth as auth
import lib.demo_seed as seed
import routers.admin as r_admin
import routers.ai as r_ai
import routers.finance as r_fin
import routers.profile as r_prof
import routers.reports as r_rep

for mod in (auth, seed, r_admin, r_ai, r_fin, r_prof, r_rep):
    mod.db = libdb.db

from clerk_auth import _clerk_proxy_url, require_user
from server import app

USER = {"user_id": "user_teste_123456", "session_id": "s", "claims": {}}
app.dependency_overrides[require_user] = lambda: USER
auth._clerk_profile = lambda uid: {"emails": ["admin@teste.com"], "name": "Pessoa Teste"}
os.environ["ADMIN_EMAIL"] = "admin@teste.com"


@pytest.fixture
async def c():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as cli:
        yield cli


@pytest.mark.asyncio
async def test_primeiro_login_semeia_dados_e_vira_admin(c):
    r = await c.get("/api/me")
    assert r.status_code == 200
    me = r.json()
    assert me["role"] == "admin" and me["email"] == "admin@teste.com" and me["tem_dados"] is True
    assert len((await c.get("/api/transacoes")).json()) > 30
    assert len((await c.get("/api/categorias")).json()) == 11
    assert len((await c.get("/api/metas")).json()) == 3
    assert len((await c.get("/api/orcamentos")).json()) == 5
    trs = (await c.get("/api/transacoes")).json()
    assert any(t["status"] == "pendente" for t in trs)
    assert len({t["id"] for t in trs}) == len(trs)


@pytest.mark.asyncio
async def test_painel_e_relatorios(c):
    p = (await c.get("/api/painel")).json()
    assert p["resumo"]["saldo_total"] > 0 and len(p["serie"]) == 6 and len(p["cartoes"]) == 1
    m = (await c.get("/api/relatorios/mensal")).json()
    nomes = [x["categoria"] for x in m["por_categoria"]]
    assert "Salário" not in nomes  # só despesas
    a = (await c.get("/api/relatorios/anual")).json()
    assert a["melhor_mes"] != "-" and a["pior_mes"] != "-"
    n = (await c.get("/api/notificacoes")).json()
    assert "itens" in n


@pytest.mark.asyncio
async def test_saldo_so_muda_com_transacao_paga(c):
    contas = (await c.get("/api/contas")).json()
    itau = next(x for x in contas if x["name"] == "Itaú")
    base = {"description": "Teste", "amount": 100, "type": "despesa", "date": "2026-12-01",
            "account_id": itau["id"], "category_id": ""}
    pend = (await c.post("/api/transacoes", json={**base, "status": "pendente"})).json()
    async def saldo_itau():
        return next(x for x in (await c.get("/api/contas")).json() if x["id"] == itau["id"])["balance"]
    assert await saldo_itau() == itau["balance"]
    await c.patch(f"/api/transacoes/{pend['id']}", json={"status": "pago"})
    assert await saldo_itau() == itau["balance"] - 100
    await c.delete(f"/api/transacoes/{pend['id']}")
    assert await saldo_itau() == itau["balance"]


@pytest.mark.asyncio
async def test_validacoes_e_busca(c):
    assert (await c.post("/api/transacoes", json={"description": "x", "amount": -5, "type": "despesa", "date": "2026-12-01"})).status_code == 422
    assert (await c.get("/api/transacoes", params={"q": "(["})).status_code == 200  # regex escapado
    cat = next(x for x in (await c.get("/api/categorias")).json() if x["name"] == "Alimentação")
    assert (await c.delete(f"/api/categorias/{cat['id']}")).status_code == 409


@pytest.mark.asyncio
async def test_ia_sem_chave_e_com_chave(c, monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    assert (await c.post("/api/ia/chat", json={"mensagem": "oi"})).status_code == 503
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-teste")

    class Bloco:
        type = "text"; text = "Resposta de teste"
    class Resp:
        content = [Bloco()]
    class Msgs:
        async def create(self, **kw):
            assert kw["messages"][0]["role"] == "user" and "Dados financeiros" in kw["system"]
            return Resp()
    class Fake:
        def __init__(self, **kw): self.messages = Msgs()
    import anthropic
    monkeypatch.setattr(anthropic, "AsyncAnthropic", Fake)
    r = await c.post("/api/ia/chat", json={"mensagem": "Onde posso economizar?"})
    assert r.status_code == 200 and r.json()["content"] == "Resposta de teste"
    h = (await c.get("/api/ia/historico")).json()
    assert [m["role"] for m in h] == ["user", "assistant"]
    r2 = await c.post("/api/ia/chat", json={"mensagem": "E no transporte?"})
    assert r2.status_code == 200


@pytest.mark.asyncio
async def test_admin_e_reset(c):
    assert (await c.get("/api/admin/estatisticas")).json()["total_usuarios"] == 1
    assert (await c.patch("/api/users/user_teste_123456/role", json={"role": "member"})).status_code == 409
    assert (await c.post("/api/me/dados-demo")).status_code == 200
    assert (await c.delete("/api/me/dados")).status_code == 200
    assert (await c.get("/api/me")).json()["tem_dados"] is False


@pytest.mark.asyncio
async def test_ia_limite_diario(c, monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-teste")
    monkeypatch.setenv("AI_DAILY_LIMIT", "2")
    await c.delete("/api/ia/historico")
    await r_ai.db.ai_usage.delete_one({"_id": USER["user_id"]})

    class Bloco:
        type = "text"; text = "ok"
    class Resp:
        content = [Bloco()]
    class Msgs:
        async def create(self, **kw):
            return Resp()
    class Fake:
        def __init__(self, **kw): self.messages = Msgs()
    import anthropic
    monkeypatch.setattr(anthropic, "AsyncAnthropic", Fake)
    assert (await c.post("/api/ia/chat", json={"mensagem": "um"})).status_code == 200
    assert (await c.post("/api/ia/chat", json={"mensagem": "dois"})).status_code == 200
    r = await c.post("/api/ia/chat", json={"mensagem": "tres"})
    assert r.status_code == 429 and "limite" in r.json()["detail"]
    monkeypatch.setenv("AI_DAILY_LIMIT", "0")
    await r_ai.db.ai_usage.delete_one({"_id": USER["user_id"]})
    bloqueada = await c.post("/api/ia/chat", json={"mensagem": "limite zero"})
    assert bloqueada.status_code == 429


@pytest.mark.asyncio
async def test_ia_limite_bloqueia_requisicoes_concorrentes(c, monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-teste")
    monkeypatch.setenv("AI_DAILY_LIMIT", "1")
    await r_ai.db.ai_usage.delete_one({"_id": USER["user_id"]})
    started = asyncio.Event()
    release = asyncio.Event()

    class Bloco:
        type = "text"; text = "ok"
    class Resp:
        content = [Bloco()]
    class Msgs:
        async def create(self, **kw):
            started.set()
            await release.wait()
            return Resp()
    class Fake:
        def __init__(self, **kw): self.messages = Msgs()
    import anthropic
    monkeypatch.setattr(anthropic, "AsyncAnthropic", Fake)

    primeira = asyncio.create_task(c.post("/api/ia/chat", json={"mensagem": "primeira"}))
    await started.wait()
    segunda = await c.post("/api/ia/chat", json={"mensagem": "segunda"})
    release.set()
    primeira_resposta = await primeira

    assert primeira_resposta.status_code == 200
    assert segunda.status_code == 429


def test_proxy_clerk_exige_url_publica_https(monkeypatch):
    monkeypatch.setenv("APP_PUBLIC_URL", "https://financas.example.com/")
    assert _clerk_proxy_url() == "https://financas.example.com/api/__clerk"
    monkeypatch.setenv("APP_PUBLIC_URL", "http://financas.example.com")
    with pytest.raises(HTTPException) as erro:
        _clerk_proxy_url()
    assert erro.value.status_code == 503
