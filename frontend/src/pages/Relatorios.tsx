import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, BarChart3, CalendarDays } from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "@/lib/recharts";
import { apiGet } from "@/lib/api";
import type { RelatorioAnual, RelatorioMensal } from "@/lib/types";
import { formatBRL, formatPct, mesLabelCurto } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const TOOLTIP_STYLE = {
  backgroundColor: "#0F172A",
  border: "1px solid #334155",
  borderRadius: 12,
  color: "#F8FAFC",
  fontSize: 13,
} as const;

const ANO_ATUAL = new Date().getFullYear();
const ANOS = Array.from({ length: 4 }, (_, i) => ANO_ATUAL - 3 + i);

export default function Relatorios() {
  const [aba, setAba] = useState("mensal");
  const [ano, setAno] = useState(ANO_ATUAL);
  const MES_ATUAL = new Date().getMonth() + 1;
  const [mes, setMes] = useState(MES_ATUAL);

  const mensal = useQuery({
    queryKey: ["relatorio", "mensal", ano, mes],
    queryFn: () => apiGet<RelatorioMensal>(`/relatorios/mensal?ano=${ano}&mes=${mes}`),
  });

  const anual = useQuery({
    queryKey: ["relatorio", "anual", ano],
    queryFn: () => apiGet<RelatorioAnual>(`/relatorios/anual?ano=${ano}`),
  });

  const m = mensal.data;
  const a = anual.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono font-medium uppercase tracking-[0.18em] text-emerald-400">
            Análises
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
            Relatórios
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <CalendarDays className="size-4 text-slate-500" />
          {ANOS.map((y) => (
            <Button
              key={y} variant={y === ano ? "default" : "outline"} size="xs"
              onClick={() => setAno(y)}
              data-testid={`botao-ano-${y}`}
            >
              {y}
            </Button>
          ))}
        </div>
      </div>

      <Tabs value={aba} onValueChange={setAba}>
        <TabsList data-testid="abas-relatorios">
          <TabsTrigger value="mensal">Relatório mensal</TabsTrigger>
          <TabsTrigger value="anual">Relatório anual</TabsTrigger>
        </TabsList>

        {/* ===== Mensal ===== */}
        <TabsContent value="mensal" className="space-y-5">
          <div className="flex flex-wrap gap-2" data-testid="seletor-mes">
            {["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"].map((rot, i) => (
              <Button
                key={rot} variant={mes === i + 1 ? "default" : "outline"} size="xs"
                onClick={() => setMes(i + 1)} data-testid={`botao-mes-${i + 1}`}
              >
                {rot}
              </Button>
            ))}
          </div>

          {!m ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Card className="border-slate-800 bg-card" data-testid="relatorio-receitas">
                  <CardContent className="p-5">
                    <p className="flex items-center gap-2 text-sm text-slate-400">
                      <ArrowUp className="size-4 text-emerald-400" /> Receitas de {mesLabelCurto(`${ano}-${String(mes).padStart(2, "0")}`)}
                    </p>
                    <p className="valor-financeiro mt-2 text-2xl font-semibold text-emerald-400">{formatBRL(m.receitas)}</p>
                  </CardContent>
                </Card>
                <Card className="border-slate-800 bg-card" data-testid="relatorio-despesas">
                  <CardContent className="p-5">
                    <p className="flex items-center gap-2 text-sm text-slate-400">
                      <ArrowDown className="size-4 text-red-400" /> Despesas de {mesLabelCurto(`${ano}-${String(mes).padStart(2, "0")}`)}
                    </p>
                    <p className="valor-financeiro mt-2 text-2xl font-semibold text-red-400">{formatBRL(m.despesas)}</p>
                  </CardContent>
                </Card>
                <Card className="border-slate-800 bg-card" data-testid="relatorio-saldo">
                  <CardContent className="p-5">
                    <p className="flex items-center gap-2 text-sm text-slate-400">
                      <BarChart3 className="size-4 text-sky-400" /> Saldo do mês
                    </p>
                    <p className={cn("valor-financeiro mt-2 text-2xl font-semibold", m.saldo >= 0 ? "text-sky-400" : "text-red-400")}>
                      {formatBRL(m.saldo)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Despesas {m.comparativo_mes_anterior >= 0 ? "aumentaram" : "reduziram"}{" "}
                      <span className={m.comparativo_mes_anterior > 0 ? "text-red-400" : "text-emerald-400"}>
                        {formatPct(Math.abs(m.comparativo_mes_anterior))}
                      </span>{" "}
                      vs. mês anterior
                    </p>
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Card className="border-slate-800 bg-card" data-testid="relatorio-por-categoria">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-heading text-lg text-slate-100">Despesas por categoria</CardTitle>
                  </CardHeader>
                  <CardContent className="h-80">
                    {m.por_categoria.length === 0 ? (
                      <p className="flex h-full items-center justify-center text-sm text-slate-500">Sem dados neste mês.</p>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={m.por_categoria} dataKey="total" nameKey="categoria" innerRadius="50%" outerRadius="78%" paddingAngle={3} strokeWidth={0}>
                            {m.por_categoria.map((c) => <Cell key={c.categoria} fill={c.cor} />)}
                          </Pie>
                          <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value: number, name: string) => [formatBRL(value), name]} />
                        </PieChart>
                      </ResponsiveContainer>
                    )}
                  </CardContent>
                </Card>

                <Card className="border-slate-800 bg-card" data-testid="relatorio-por-pagamento">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-heading text-lg text-slate-100">Formas de pagamento (mês)</CardTitle>
                  </CardHeader>
                  <CardContent className="h-80">
                    {m.por_pagamento.length === 0 ? (
                      <p className="flex h-full items-center justify-center text-sm text-slate-500">Sem dados neste mês.</p>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={m.por_pagamento} layout="vertical" margin={{ left: 30 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                          <XAxis type="number" tick={{ fill: "#94A3B8", fontSize: 11 }} tickFormatter={(v: number) => `${(v / 1000).toFixed(1)}k`} axisLine={false} tickLine={false} />
                          <YAxis type="category" dataKey="categoria" width={100} tick={{ fill: "#94A3B8", fontSize: 12 }} axisLine={false} tickLine={false} />
                          <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value: number) => formatBRL(value)} />
                          <Bar dataKey="total" fill="#3B82F6" radius={[0, 6, 6, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </TabsContent>

        {/* ===== Anual ===== */}
        <TabsContent value="anual" className="space-y-5">
          {!a ? (
            <Skeleton className="h-72 rounded-xl" />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="border-slate-800 bg-card" data-testid="anual-receitas">
                  <CardContent className="p-5">
                    <p className="text-sm text-slate-400">Receitas {a.ano}</p>
                    <p className="valor-financeiro mt-2 text-xl font-semibold text-emerald-400">{formatBRL(a.total_receitas)}</p>
                  </CardContent>
                </Card>
                <Card className="border-slate-800 bg-card" data-testid="anual-despesas">
                  <CardContent className="p-5">
                    <p className="text-sm text-slate-400">Despesas {a.ano}</p>
                    <p className="valor-financeiro mt-2 text-xl font-semibold text-red-400">{formatBRL(a.total_despesas)}</p>
                  </CardContent>
                </Card>
                <Card className="border-slate-800 bg-card" data-testid="anual-saldo">
                  <CardContent className="p-5">
                    <p className="text-sm text-slate-400">Saldo do ano</p>
                    <p className={cn("valor-financeiro mt-2 text-xl font-semibold", a.saldo >= 0 ? "text-sky-400" : "text-red-400")}>
                      {formatBRL(a.saldo)}
                    </p>
                  </CardContent>
                </Card>
                <Card className="border-slate-800 bg-card" data-testid="anual-media">
                  <CardContent className="p-5">
                    <p className="text-sm text-slate-400">Média mensal de despesas</p>
                    <p className="valor-financeiro mt-2 text-xl font-semibold text-slate-100">{formatBRL(a.media_mensal_despesas)}</p>
                    <div className="mt-1 flex gap-2">
                      <Badge variant="outline" className="border-emerald-500/40 text-emerald-300">melhor: {a.melhor_mes}</Badge>
                      <Badge variant="outline" className="border-red-500/40 text-red-300">pior: {a.pior_mes}</Badge>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card className="border-slate-800 bg-card" data-testid="grafico-anual">
                <CardHeader className="pb-2">
                  <CardTitle className="font-heading text-lg text-slate-100">Comparativo mensal {a.ano}</CardTitle>
                </CardHeader>
                <CardContent className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={a.serie} margin={{ left: -10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                      <XAxis dataKey="rotulo" tick={{ fill: "#94A3B8", fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: "#94A3B8", fontSize: 11 }} tickFormatter={(v: number) => `R$ ${(v / 1000).toFixed(0)}k`} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value: number, name: string) => [formatBRL(value), name === "receitas" ? "Receitas" : "Despesas"]} />
                      <Legend formatter={(value: string) => (value === "receitas" ? "Receitas" : "Despesas")} />
                      <Bar dataKey="receitas" fill="#10B981" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="despesas" fill="#EF4444" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card className="border-slate-800 bg-card" data-testid="tabela-anual-categorias">
                <CardHeader className="pb-2">
                  <CardTitle className="font-heading text-lg text-slate-100">Gasto anual por categoria</CardTitle>
                </CardHeader>
                <CardContent>
                  {a.por_categoria.length === 0 ? (
                    <p className="py-6 text-center text-sm text-slate-500">Sem dados para {a.ano}.</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="border-slate-800">
                          <TableHead>Categoria</TableHead>
                          <TableHead className="text-right">Total gasto</TableHead>
                          <TableHead className="text-right">% do total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {a.por_categoria.map((c) => (
                          <TableRow key={c.categoria} className="border-slate-800/60">
                            <TableCell>
                              <span className="inline-flex items-center gap-2 text-slate-200">
                                <span className="size-2.5 rounded-full" style={{ backgroundColor: c.cor }} />
                                {c.categoria}
                              </span>
                            </TableCell>
                            <TableCell className="valor-financeiro text-right text-slate-300">{formatBRL(c.total)}</TableCell>
                            <TableCell className="valor-financeiro text-right text-slate-400">
                              {a.total_despesas > 0 ? formatPct((c.total / a.total_despesas) * 100) : "-"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
