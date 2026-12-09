import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownRight, ArrowUpRight, CreditCard, PiggyBank, Plus, Sparkles, Wallet,
} from "lucide-react";
import { toast } from "sonner";
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from "@/lib/recharts";
import { apiGet, apiPost } from "@/lib/api";
import type { MeResposta, PainelData, Transaction } from "@/lib/types";
import { ROTULO_PAGAMENTO, formatBRL, formatDate, formatPct, mesLabel } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import TransactionDialog from "@/components/transactions/TransactionDialog";
import type { TipoTransacao } from "@/lib/types";

const TOOLTIP_STYLE = {
  backgroundColor: "#0F172A",
  border: "1px solid #334155",
  borderRadius: 12,
  color: "#F8FAFC",
  fontSize: 13,
} as const;

function KpiCard({ titulo, valor, sub, icone: Icone, cor, testid }: {
  titulo: string; valor: string; sub?: string; icone: typeof Wallet; cor: string; testid: string;
}) {
  return (
    <Card className="kpi-card border-slate-800 bg-card" data-testid={testid}>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-400">{titulo}</p>
          <div className={`flex size-9 items-center justify-center rounded-lg ${cor}`}>
            <Icone className="size-4.5" />
          </div>
        </div>
        <p className={`valor-financeiro mt-2 text-2xl font-semibold ${cor.replace("bg-", "text-").replace("/10", "")}`}>
          {valor}
        </p>
        {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const [dialogAberto, setDialogAberto] = useState(false);
  const [tipoDialog, setTipoDialog] = useState<TipoTransacao>("despesa");
  const queryClient = useQueryClient();

  const me = useQuery({ queryKey: ["me"], queryFn: () => apiGet<MeResposta>("/me") });
  const painel = useQuery({ queryKey: ["painel"], queryFn: () => apiGet<PainelData>("/painel") });

  const carregarDemo = useMutation({
    mutationFn: () => apiPost<{ ok: boolean }>("/me/dados-demo"),
    onSuccess: () => {
      toast.success("Dados de demonstração carregados!");
      queryClient.invalidateQueries();
    },
  });

  const abrirDialog = (tipo: TipoTransacao) => {
    setTipoDialog(tipo);
    setDialogAberto(true);
  };

  const dados = painel.data;
  const erro = painel.error;

  return (
    <div className="space-y-6">
      {/* Cabeçalho + ações rápidas */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono font-medium uppercase tracking-[0.18em] text-emerald-400">
            Dashboard
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
            Olá{me.data?.name ? `, ${me.data.name.split(" ")[0]}` : ""}! 👋
          </h1>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => abrirDialog("receita")} className="bg-emerald-500 text-emerald-950 hover:bg-emerald-400" data-testid="botao-nova-receita">
            <ArrowUpRight className="size-4" /> Nova receita
          </Button>
          <Button onClick={() => abrirDialog("despesa")} className="bg-red-500 text-red-50 hover:bg-red-400" data-testid="botao-nova-despesa">
            <ArrowDownRight className="size-4" /> Nova despesa
          </Button>
        </div>
      </div>

      {erro && (
        <Card className="border-amber-500/40 bg-amber-500/5" data-testid="painel-erro">
          <CardContent className="p-4 text-sm text-amber-200">
            Não foi possível atualizar os indicadores agora. Verifique sua conexão — a página permanece
            disponível com os últimos dados carregados.
          </CardContent>
        </Card>
      )}

      {/* Dados de exemplo */}
      {me.data && !me.data.tem_dados && !painel.isLoading && (
        <Card className="border-emerald-500/40 bg-emerald-500/5" data-testid="convite-dados-demo">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="text-sm text-emerald-200">
              Sua conta está vazia. Quer explorar o Finance.com com dados de exemplo?
            </p>
            <Button onClick={() => carregarDemo.mutate()} disabled={carregarDemo.isPending} data-testid="botao-carregar-demo">
              <Sparkles className="size-4" /> Carregar dados de exemplo
            </Button>
          </CardContent>
        </Card>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {painel.isLoading || !dados ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="border-slate-800 bg-card">
              <CardContent className="space-y-3 p-5">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-8 w-36" />
                <Skeleton className="h-3 w-24" />
              </CardContent>
            </Card>
          ))
        ) : (
          <>
            <KpiCard
              titulo="Saldo total" testid="kpi-saldo-total"
              valor={formatBRL(dados.resumo.saldo_total)}
              sub={`${dados.contas.length} conta(s) bancária(s)`}
              icone={Wallet} cor="bg-sky-500/10 text-sky-400"
            />
            <KpiCard
              titulo="Receitas do mês" testid="kpi-receitas-mes"
              valor={formatBRL(dados.resumo.receitas_mes)}
              sub="Entradas registradas"
              icone={ArrowUpRight} cor="bg-emerald-500/10 text-emerald-400"
            />
            <KpiCard
              titulo="Despesas do mês" testid="kpi-despesas-mes"
              valor={formatBRL(dados.resumo.despesas_mes)}
              sub={`${dados.resumo.pendentes_mes} conta(s) pendente(s)`}
              icone={ArrowDownRight} cor="bg-red-500/10 text-red-400"
            />
            <KpiCard
              titulo="Economia do mês" testid="kpi-economia-mes"
              valor={formatBRL(dados.resumo.economia_mes)}
              sub="Receitas − despesas"
              icone={PiggyBank} cor="bg-emerald-500/10 text-emerald-300"
            />
          </>
        )}
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="border-slate-800 bg-card lg:col-span-7" data-testid="grafico-fluxo">
          <CardHeader className="pb-2">
            <CardTitle className="font-heading text-lg text-slate-100">Fluxo de caixa — últimos 6 meses</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {dados ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dados.serie} margin={{ left: -10, right: 6 }}>
                  <defs>
                    <linearGradient id="grad-receitas" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10B981" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#10B981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="grad-despesas" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#EF4444" stopOpacity={0.30} />
                      <stop offset="100%" stopColor="#EF4444" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                  <XAxis dataKey="rotulo" tick={{ fill: "#94A3B8", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: "#94A3B8", fontSize: 11 }} axisLine={false} tickLine={false}
                    tickFormatter={(v: number) => `R$ ${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(value: number, name: string) => [
                      formatBRL(value), name === "receitas" ? "Receitas" : "Despesas",
                    ]}
                  />
                  <Area type="monotone" dataKey="receitas" stroke="#10B981" strokeWidth={2} fill="url(#grad-receitas)" />
                  <Area type="monotone" dataKey="despesas" stroke="#EF4444" strokeWidth={2} fill="url(#grad-despesas)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <Skeleton className="h-full w-full" />
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-800 bg-card lg:col-span-5" data-testid="grafico-categorias">
          <CardHeader className="pb-2">
            <CardTitle className="font-heading text-lg text-slate-100">Despesas por categoria (mês)</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {dados ? (
              dados.por_categoria.length === 0 ? (
                <p className="flex h-full items-center justify-center text-sm text-slate-500">
                  Nenhuma despesa registrada neste mês.
                </p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={dados.por_categoria} dataKey="total" nameKey="categoria"
                      innerRadius="52%" outerRadius="80%" paddingAngle={3} strokeWidth={0}
                    >
                      {dados.por_categoria.map((c) => (
                        <Cell key={c.categoria} fill={c.cor} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value: number, name: string) => [formatBRL(value), name]} />
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center" />
                  </PieChart>
                </ResponsiveContainer>
              )
            ) : (
              <Skeleton className="h-full w-full" />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Cartões, orçamentos e metas */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="border-slate-800 bg-card lg:col-span-5" data-testid="secao-cartoes">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between font-heading text-lg text-slate-100">
              Meus cartões
              <Link to="/contas-cartoes" className="text-sm font-normal text-emerald-400 hover:underline">Ver todos</Link>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {!dados ? (
              <Skeleton className="h-20 w-full" />
            ) : dados.cartoes.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500">Nenhum cartão cadastrado.</p>
            ) : (
              dados.cartoes.map((c) => (
                <div key={c.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-4" data-testid={`painel-cartao-${c.nome.toLowerCase()}`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CreditCard className="size-4" style={{ color: c.cor }} />
                      <p className="text-sm font-semibold text-slate-200">{c.nome}</p>
                      {c.bandeira && <span className="text-xs text-slate-500">{c.bandeira}</span>}
                    </div>
                    <Badge
                      variant="outline"
                      className={
                        c.dias_para_vencimento <= 3
                          ? "border-red-500/50 text-red-300"
                          : "border-slate-700 text-slate-400"
                      }
                    >
                      vence em {c.dias_para_vencimento}d
                    </Badge>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                    <span>Fatura: <span className="valor-financeiro text-slate-300">{formatBRL(c.utilizado)}</span></span>
                    <span>{formatPct(c.pct_uso)} do limite</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full ${c.pct_uso > 80 ? "bg-red-500" : "bg-emerald-500"}`}
                      style={{ width: `${Math.min(c.pct_uso, 100)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-800 bg-card lg:col-span-4" data-testid="secao-orcamentos">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between font-heading text-lg text-slate-100">
              Orçamentos do mês
              <Link to="/planejamento" className="text-sm font-normal text-emerald-400 hover:underline">Planejar</Link>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {!dados ? (
              <Skeleton className="h-20 w-full" />
            ) : dados.orcamentos.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500">Nenhum orçamento definido.</p>
            ) : (
              dados.orcamentos.slice(0, 5).map((o) => (
                <div key={o.id} data-testid={`painel-orcamento-${o.categoria.toLowerCase().replace(/\s/g, "-")}`}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-300">{o.categoria}</span>
                    <span className={`valor-financeiro text-xs ${o.pct > 100 ? "text-red-400" : "text-slate-400"}`}>
                      {formatBRL(o.gasto)} / {formatBRL(o.limite)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full ${o.pct > 100 ? "bg-red-500" : o.pct >= 80 ? "bg-amber-500" : "bg-emerald-500"}`}
                      style={{ width: `${Math.min(o.pct, 100)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-800 bg-card lg:col-span-3" data-testid="secao-metas">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between font-heading text-lg text-slate-100">
              Metas
              <Link to="/planejamento" className="text-sm font-normal text-emerald-400 hover:underline">Ver</Link>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {!dados ? (
              <Skeleton className="h-20 w-full" />
            ) : dados.metas.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500">Nenhuma meta definida.</p>
            ) : (
              dados.metas.slice(0, 4).map((m) => (
                <div key={m.id} data-testid={`painel-meta-${m.nome.toLowerCase().replace(/\s/g, "-")}`}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="truncate text-slate-300">{m.nome}</span>
                    <span className="valor-financeiro text-xs text-slate-400">{formatPct(m.pct)}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full rounded-full" style={{ width: `${Math.min(m.pct, 100)}%`, backgroundColor: m.cor }} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Transações recentes */}
      <Card className="border-slate-800 bg-card" data-testid="secao-recentes">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center justify-between font-heading text-lg text-slate-100">
            Movimentações recentes
            <Link to="/transacoes" className="flex items-center gap-1 text-sm font-normal text-emerald-400 hover:underline">
              <Plus className="size-3.5" /> Ver histórico completo
            </Link>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!dados ? (
            <Skeleton className="h-32 w-full" />
          ) : dados.transacoes_recentes.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Nenhuma movimentação ainda. Lance sua primeira receita ou despesa!
            </p>
          ) : (
            <div className="divide-y divide-slate-800">
              {dados.transacoes_recentes.map((t: Transaction) => (
                <div key={t.id} className="flex items-center justify-between gap-3 py-3" data-testid={`transacao-recente-${t.id}`}>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-200">{t.description}</p>
                    <p className="text-xs text-slate-500">
                      {formatDate(t.date)} · {ROTULO_PAGAMENTO[t.payment_method]}
                      {t.status === "pendente" && <span className="ml-2 text-amber-400">· pendente</span>}
                    </p>
                  </div>
                  <p className={`valor-financeiro shrink-0 text-sm font-semibold ${t.type === "receita" ? "text-emerald-400" : "text-red-400"}`}>
                    {t.type === "receita" ? "+" : "−"}{formatBRL(t.amount)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <TransactionDialog open={dialogAberto} onOpenChange={setDialogAberto} tipoInicial={tipoDialog} />
    </div>
  );
}
