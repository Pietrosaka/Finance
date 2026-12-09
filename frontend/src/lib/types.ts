// Espelhos TypeScript dos modelos Pydantic em backend/models/finance.py.
// Nada infere entre Python e TypeScript — mantenha os dois lados em sincronia.

export type TipoTransacao = "receita" | "despesa";
export type TipoConta = "banco" | "cartao";
export type TipoCategoria = "receita" | "despesa";
export type FormaPagamento = "pix" | "credito" | "debito" | "dinheiro" | "transferencia" | "boleto";
export type StatusTransacao = "pago" | "pendente";

export interface Account {
  id: string;
  user_id: string;
  name: string;
  type: TipoConta;
  balance: number;
  credit_limit: number;
  closing_day: number;
  due_day: number;
  brand: string;
  color: string;
  created_at: string;
}

export interface AccountCreate {
  name: string;
  type: TipoConta;
  balance: number;
  credit_limit: number;
  closing_day: number;
  due_day: number;
  brand: string;
  color: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  description: string;
  amount: number;
  type: TipoTransacao;
  date: string;
  category_id: string;
  account_id: string;
  payment_method: FormaPagamento;
  status: StatusTransacao;
  notes: string;
  created_at: string;
}

export interface TransactionCreate {
  description: string;
  amount: number;
  type: TipoTransacao;
  date: string;
  category_id: string;
  account_id: string;
  payment_method: FormaPagamento;
  status: StatusTransacao;
  notes: string;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  kind: TipoCategoria;
  color: string;
  icon: string;
  created_at: string;
}

export interface CategoryCreate {
  name: string;
  kind: TipoCategoria;
  color: string;
  icon: string;
}

export interface Goal {
  id: string;
  user_id: string;
  name: string;
  target_amount: number;
  saved_amount: number;
  deadline: string;
  color: string;
  created_at: string;
}

export interface BudgetComGasto {
  id: string;
  category_id: string;
  categoria: string;
  cor: string;
  monthly_limit: number;
  gasto_atual: number;
  pct: number;
}

export interface ResumoFinanceiro {
  saldo_total: number;
  receitas_mes: number;
  despesas_mes: number;
  economia_mes: number;
  pendentes_mes: number;
  limite_utilizado_cartoes: number;
}

export interface SerieMensal {
  mes: string;
  rotulo: string;
  receitas: number;
  despesas: number;
}

export interface CategoriaResumo {
  categoria: string;
  cor: string;
  total: number;
}

export interface CartaoResumo {
  id: string;
  nome: string;
  bandeira: string;
  cor: string;
  limite: number;
  utilizado: number;
  disponivel: number;
  dia_fechamento: number;
  dia_vencimento: number;
  dias_para_vencimento: number;
  pct_uso: number;
}

export interface ContaResumo {
  id: string;
  nome: string;
  cor: string;
  saldo: number;
}

export interface MetaResumo {
  id: string;
  nome: string;
  meta: number;
  guardado: number;
  pct: number;
  cor: string;
}

export interface OrcamentoResumo {
  id: string;
  categoria: string;
  cor: string;
  limite: number;
  gasto: number;
  pct: number;
}

export interface PainelData {
  resumo: ResumoFinanceiro;
  serie: SerieMensal[];
  por_categoria: CategoriaResumo[];
  cartoes: CartaoResumo[];
  contas: ContaResumo[];
  metas: MetaResumo[];
  orcamentos: OrcamentoResumo[];
  transacoes_recentes: Transaction[];
  notificacoes_nao_lidas: number;
}

export interface RelatorioMensal {
  ano: number;
  mes: number;
  receitas: number;
  despesas: number;
  saldo: number;
  por_categoria: CategoriaResumo[];
  por_pagamento: CategoriaResumo[];
  comparativo_mes_anterior: number;
}

export interface SerieAnual {
  mes: string;
  rotulo: string;
  receitas: number;
  despesas: number;
}

export interface RelatorioAnual {
  ano: number;
  total_receitas: number;
  total_despesas: number;
  saldo: number;
  media_mensal_despesas: number;
  serie: SerieAnual[];
  por_categoria: CategoriaResumo[];
  melhor_mes: string;
  pior_mes: string;
}

export interface Notificacao {
  key: string;
  tipo: "fatura" | "orcamento" | "meta";
  nivel: "info" | "aviso" | "critico";
  titulo: string;
  mensagem: string;
  lida: boolean;
}

export interface NotificacoesResposta {
  nao_lidas: number;
  itens: Notificacao[];
}

export interface AiMessage {
  id: string;
  user_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export interface MeResposta {
  user_id: string;
  role: string;
  name: string;
  email: string;
  created_at: string | null;
  tem_dados: boolean;
}

export interface AdminStats {
  total_usuarios: number;
  total_transacoes: number;
  total_receitas: number;
  total_despesas: number;
  total_contas: number;
  total_metas: number;
  total_categorias: number;
  admins: number;
  top_usuarios: { user_id: string; nome: string; transacoes: number; volume: number }[];
}

export interface UsuarioAdmin {
  user_id: string;
  role: string;
  name?: string;
  email?: string;
  env?: string | null;
  created_at?: string | null;
}
