"""Modelos Pydantic do Finance.com — formatos de request/response de todos os endpoints."""

import uuid
from datetime import datetime, timezone
from typing import List, Literal, Optional

from pydantic import BaseModel, Field

TipoTransacao = Literal["receita", "despesa"]
TipoConta = Literal["banco", "cartao"]
TipoCategoria = Literal["receita", "despesa"]
FormaPagamento = Literal["pix", "credito", "debito", "dinheiro", "transferencia", "boleto"]
StatusTransacao = Literal["pago", "pendente"]


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def new_id() -> str:
    return str(uuid.uuid4())


# ---------- Contas ----------
class Account(BaseModel):
    id: str = Field(default_factory=new_id)
    user_id: str
    name: str
    type: TipoConta = "banco"
    balance: float = 0.0
    credit_limit: float = 0.0
    closing_day: int = 1
    due_day: int = 10
    brand: str = ""
    color: str = "#3B82F6"
    created_at: datetime = Field(default_factory=utcnow)


class AccountCreate(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    type: TipoConta = "banco"
    balance: float = 0.0
    credit_limit: float = Field(default=0.0, ge=0)
    closing_day: int = Field(default=1, ge=1, le=31)
    due_day: int = Field(default=10, ge=1, le=31)
    brand: str = ""
    color: str = "#3B82F6"


class AccountUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=60)
    balance: Optional[float] = None
    credit_limit: Optional[float] = Field(default=None, ge=0)
    closing_day: Optional[int] = Field(default=None, ge=1, le=31)
    due_day: Optional[int] = Field(default=None, ge=1, le=31)
    brand: Optional[str] = None
    color: Optional[str] = None


# ---------- Transações ----------
class Transaction(BaseModel):
    id: str = Field(default_factory=new_id)
    user_id: str
    description: str
    amount: float
    type: TipoTransacao
    date: str  # YYYY-MM-DD
    category_id: str = ""
    account_id: str = ""
    payment_method: FormaPagamento = "pix"
    status: StatusTransacao = "pago"
    notes: str = ""
    created_at: datetime = Field(default_factory=utcnow)


class TransactionCreate(BaseModel):
    description: str = Field(min_length=1, max_length=200)
    amount: float = Field(gt=0)
    type: TipoTransacao
    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    category_id: str = ""
    account_id: str = ""
    payment_method: FormaPagamento = "pix"
    status: StatusTransacao = "pago"
    notes: str = ""


class TransactionUpdate(BaseModel):
    description: Optional[str] = Field(default=None, min_length=1, max_length=200)
    amount: Optional[float] = Field(default=None, gt=0)
    type: Optional[TipoTransacao] = None
    date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    category_id: Optional[str] = None
    account_id: Optional[str] = None
    payment_method: Optional[FormaPagamento] = None
    status: Optional[StatusTransacao] = None
    notes: Optional[str] = None


# ---------- Categorias ----------
class Category(BaseModel):
    id: str = Field(default_factory=new_id)
    user_id: str
    name: str
    kind: TipoCategoria = "despesa"
    color: str = "#3B82F6"
    icon: str = ""
    created_at: datetime = Field(default_factory=utcnow)


class CategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    kind: TipoCategoria = "despesa"
    color: str = "#3B82F6"
    icon: str = ""


class CategoryUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=50)
    kind: Optional[TipoCategoria] = None
    color: Optional[str] = None
    icon: Optional[str] = None


# ---------- Metas ----------
class Goal(BaseModel):
    id: str = Field(default_factory=new_id)
    user_id: str
    name: str
    target_amount: float
    saved_amount: float = 0.0
    deadline: str = ""  # YYYY-MM-DD
    color: str = "#10B981"
    created_at: datetime = Field(default_factory=utcnow)


class GoalCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    target_amount: float = Field(gt=0)
    saved_amount: float = Field(default=0.0, ge=0)
    deadline: str = ""
    color: str = "#10B981"


class GoalUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    target_amount: Optional[float] = Field(default=None, gt=0)
    saved_amount: Optional[float] = Field(default=None, ge=0)
    deadline: Optional[str] = None
    color: Optional[str] = None
    deposito: Optional[float] = None  # aporte avulso somado a saved_amount (não é gravado)


# ---------- Orçamentos ----------
class Budget(BaseModel):
    id: str = Field(default_factory=new_id)
    user_id: str
    category_id: str
    monthly_limit: float
    created_at: datetime = Field(default_factory=utcnow)


class BudgetCreate(BaseModel):
    category_id: str
    monthly_limit: float = Field(gt=0)


class BudgetUpdate(BaseModel):
    monthly_limit: Optional[float] = Field(default=None, gt=0)


class BudgetComGasto(BaseModel):
    id: str
    category_id: str
    categoria: str
    cor: str
    monthly_limit: float
    gasto_atual: float
    pct: float


# ---------- Painel / Relatórios ----------
class ResumoFinanceiro(BaseModel):
    saldo_total: float
    receitas_mes: float
    despesas_mes: float
    economia_mes: float
    pendentes_mes: float
    limite_utilizado_cartoes: float


class SerieMensal(BaseModel):
    mes: str
    rotulo: str
    receitas: float
    despesas: float


class CategoriaResumo(BaseModel):
    categoria: str
    cor: str
    total: float


class CartaoResumo(BaseModel):
    id: str
    nome: str
    bandeira: str
    cor: str
    limite: float
    utilizado: float
    disponivel: float
    dia_fechamento: int
    dia_vencimento: int
    dias_para_vencimento: int
    pct_uso: float


class ContaResumo(BaseModel):
    id: str
    nome: str
    cor: str
    saldo: float


class MetaResumo(BaseModel):
    id: str
    nome: str
    meta: float
    guardado: float
    pct: float
    cor: str


class OrcamentoResumo(BaseModel):
    id: str
    categoria: str
    cor: str
    limite: float
    gasto: float
    pct: float


class PainelData(BaseModel):
    resumo: ResumoFinanceiro
    serie: List[SerieMensal]
    por_categoria: List[CategoriaResumo]
    cartoes: List[CartaoResumo]
    contas: List[ContaResumo]
    metas: List[MetaResumo]
    orcamentos: List[OrcamentoResumo]
    transacoes_recentes: List[Transaction]
    notificacoes_nao_lidas: int


class RelatorioMensal(BaseModel):
    ano: int
    mes: int
    receitas: float
    despesas: float
    saldo: float
    por_categoria: List[CategoriaResumo]
    por_pagamento: List[CategoriaResumo]
    comparativo_mes_anterior: float  # variação % das despesas


class SerieAnual(BaseModel):
    mes: str
    rotulo: str
    receitas: float
    despesas: float


class RelatorioAnual(BaseModel):
    ano: int
    total_receitas: float
    total_despesas: float
    saldo: float
    media_mensal_despesas: float
    serie: List[SerieAnual]
    por_categoria: List[CategoriaResumo]
    melhor_mes: str
    pior_mes: str


# ---------- Notificações ----------
class Notificacao(BaseModel):
    key: str
    tipo: Literal["fatura", "orcamento", "meta"]
    nivel: Literal["info", "aviso", "critico"]
    titulo: str
    mensagem: str
    lida: bool = False


class NotificacoesResposta(BaseModel):
    nao_lidas: int
    itens: List[Notificacao]


class NotificacaoLeitura(BaseModel):
    chaves: List[str]


# ---------- IA ----------
class ChatCreate(BaseModel):
    mensagem: str = Field(max_length=4000)


class AiMessage(BaseModel):
    id: str = Field(default_factory=new_id)
    user_id: str
    role: Literal["user", "assistant"]
    content: str
    created_at: datetime = Field(default_factory=utcnow)


# ---------- Perfil ----------
class ProfileUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=80)


class MeResposta(BaseModel):
    user_id: str
    role: str
    name: str
    email: str
    created_at: Optional[datetime] = None
    tem_dados: bool


# ---------- Admin ----------
class RoleIn(BaseModel):
    role: str


class AdminStats(BaseModel):
    total_usuarios: int
    total_transacoes: int
    total_receitas: float
    total_despesas: float
    total_contas: int
    total_metas: int
    total_categorias: int
    admins: int
    top_usuarios: List[dict]
