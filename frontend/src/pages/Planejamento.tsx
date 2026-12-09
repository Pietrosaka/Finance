import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, PiggyBank, Plus, Target, Trash2, TrendingDown } from "lucide-react";
import { toast } from "sonner";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import type { BudgetComGasto, Category, Goal } from "@/lib/types";
import { formatBRL, formatPct } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export default function Planejamento() {
  const queryClient = useQueryClient();

  // ===== Metas =====
  const [metaAberta, setMetaAberta] = useState(false);
  const [metaEditando, setMetaEditando] = useState<Goal | null>(null);
  const [metaNome, setMetaNome] = useState("");
  const [metaValor, setMetaValor] = useState("");
  const [metaGuardado, setMetaGuardado] = useState("0");
  const [metaPrazo, setMetaPrazo] = useState("");
  const [metaCor, setMetaCor] = useState("#10B981");
  const [aporteAberto, setAporteAberto] = useState<Goal | null>(null);
  const [aporteValor, setAporteValor] = useState("");

  // ===== Orçamentos =====
  const [orcAberto, setOrcAberto] = useState(false);
  const [orcEditando, setOrcEditando] = useState<BudgetComGasto | null>(null);
  const [orcCategoria, setOrcCategoria] = useState("");
  const [orcLimite, setOrcLimite] = useState("");

  const metas = useQuery({ queryKey: ["metas"], queryFn: () => apiGet<Goal[]>("/metas") });
  const orcamentos = useQuery({ queryKey: ["orcamentos"], queryFn: () => apiGet<BudgetComGasto[]>("/orcamentos") });
  const categorias = useQuery({ queryKey: ["categorias"], queryFn: () => apiGet<Category[]>("/categorias") });

  const salvarMeta = useMutation({
    mutationFn: async () => {
      if (!metaNome.trim()) throw new Error("Dê um nome para a meta");
      const target = Number(metaValor.replace(",", "."));
      if (!Number.isFinite(target) || target <= 0) throw new Error("Informe um valor de meta válido");
      const corpo = {
        name: metaNome.trim(),
        target_amount: target,
        saved_amount: Number(metaGuardado.replace(",", ".")) || 0,
        deadline: metaPrazo,
        color: metaCor,
      };
      if (metaEditando) return apiPatch<Goal>(`/metas/${metaEditando.id}`, corpo);
      return apiPost<Goal>("/metas", corpo);
    },
    onSuccess: () => {
      toast.success(metaEditando ? "Meta atualizada!" : "Meta criada! Vamos poupar 💪");
      setMetaAberta(false);
      queryClient.invalidateQueries({ queryKey: ["metas"] });
      queryClient.invalidateQueries({ queryKey: ["painel"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const excluirMeta = useMutation({
    mutationFn: (id: string) => apiDelete(`/metas/${id}`),
    onSuccess: () => {
      toast.success("Meta excluída");
      queryClient.invalidateQueries({ queryKey: ["metas"] });
      queryClient.invalidateQueries({ queryKey: ["painel"] });
    },
  });

  const fazerAporte = useMutation({
    mutationFn: async () => {
      const valor = Number(aporteValor.replace(",", "."));
      if (!Number.isFinite(valor) || valor <= 0) throw new Error("Informe um valor de aporte válido");
      return apiPatch<Goal>(`/metas/${aporteAberto!.id}`, { deposito: valor });
    },
    onSuccess: () => {
      toast.success("Aporte registrado! 🎉");
      setAporteAberto(null);
      setAporteValor("");
      queryClient.invalidateQueries({ queryKey: ["metas"] });
      queryClient.invalidateQueries({ queryKey: ["painel"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const salvarOrcamento = useMutation({
    mutationFn: async () => {
      const limite = Number(orcLimite.replace(",", "."));
      if (!Number.isFinite(limite) || limite <= 0) throw new Error("Informe um limite mensal válido");
      if (orcEditando) return apiPatch<BudgetComGasto>(`/orcamentos/${orcEditando.id}`, { monthly_limit: limite });
      if (!orcCategoria) throw new Error("Escolha uma categoria");
      return apiPost<BudgetComGasto>("/orcamentos", { category_id: orcCategoria, monthly_limit: limite });
    },
    onSuccess: () => {
      toast.success("Orçamento salvo!");
      setOrcAberto(false);
      queryClient.invalidateQueries({ queryKey: ["orcamentos"] });
      queryClient.invalidateQueries({ queryKey: ["painel"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const excluirOrcamento = useMutation({
    mutationFn: (id: string) => apiDelete(`/orcamentos/${id}`),
    onSuccess: () => {
      toast.success("Orçamento removido");
      queryClient.invalidateQueries({ queryKey: ["orcamentos"] });
      queryClient.invalidateQueries({ queryKey: ["painel"] });
    },
  });

  const categoriasComOrcamento = new Set((orcamentos.data ?? []).map((o) => o.category_id));
  const categoriasDespesa = (categorias.data ?? []).filter((c) => c.kind === "despesa");

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-mono font-medium uppercase tracking-[0.18em] text-emerald-400">
          Planejamento
        </p>
        <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
          Metas & Orçamentos
        </h1>
      </div>

      {/* ===== Metas de economia ===== */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-heading text-lg font-semibold text-slate-200">
            <Target className="size-5 text-emerald-400" /> Metas de economia
          </h2>
          <Button onClick={() => { setMetaEditando(null); setMetaNome(""); setMetaValor(""); setMetaGuardado("0"); setMetaPrazo(""); setMetaCor("#10B981"); setMetaAberta(true); }} data-testid="botao-nova-meta">
            <Plus className="size-4" /> Nova meta
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {metas.isLoading ? (
            <Skeleton className="h-44 rounded-xl" />
          ) : (metas.data ?? []).length === 0 ? (
            <Card className="border-dashed border-slate-800 bg-card md:col-span-2 xl:col-span-3">
              <CardContent className="p-8 text-center text-sm text-slate-500">
                Nenhuma meta cadastrada. Crie sua primeira meta de economia!
              </CardContent>
            </Card>
          ) : (
            (metas.data ?? []).map((m) => {
              const pct = m.target_amount > 0 ? (m.saved_amount / m.target_amount) * 100 : 0;
              const concluida = pct >= 100;
              return (
                <Card key={m.id} className="kpi-card border-slate-800 bg-card" data-testid={`meta-${m.name.toLowerCase().replace(/\s/g, "-")}`}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <CardTitle className="flex items-center gap-2 font-heading text-base text-slate-100">
                        <PiggyBank className="size-4" style={{ color: m.color }} /> {m.name}
                      </CardTitle>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon-xs" onClick={() => { setMetaEditando(m); setMetaNome(m.name); setMetaValor(String(m.target_amount)); setMetaGuardado(String(m.saved_amount)); setMetaPrazo(m.deadline); setMetaCor(m.color); setMetaAberta(true); }} data-testid={`botao-editar-meta-${m.id}`}>
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon-xs" className="text-red-400 hover:text-red-300" onClick={() => { if (window.confirm(`Excluir a meta "${m.name}"?`)) excluirMeta.mutate(m.id); }} data-testid={`botao-excluir-meta-${m.id}`}>
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-end justify-between">
                      <p className="valor-financeiro text-xl font-semibold text-slate-50">
                        {formatBRL(m.saved_amount)}
                        <span className="text-sm font-normal text-slate-500"> / {formatBRL(m.target_amount)}</span>
                      </p>
                      <span className={cn("valor-financeiro text-sm font-semibold", concluida ? "text-emerald-400" : "text-slate-400")}>
                        {concluida ? "Concluída! 🎉" : formatPct(pct)}
                      </span>
                    </div>
                    <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(pct, 100)}%`, backgroundColor: m.color }} />
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <p className="text-xs text-slate-500">
                        {m.deadline ? `Prazo: ${m.deadline.split("-").reverse().join("/")}` : "Sem prazo"}
                        {pct < 100 && ` · faltam ${formatBRL(Math.max(m.target_amount - m.saved_amount, 0))}`}
                      </p>
                      <Button variant="outline" size="xs" onClick={() => { setAporteAberto(m); setAporteValor(""); }} data-testid={`botao-aportar-${m.id}`}>
                        <Plus className="size-3" /> Aportar
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </section>

      {/* ===== Limites mensais por categoria ===== */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-heading text-lg font-semibold text-slate-200">
            <TrendingDown className="size-5 text-red-400" /> Limites mensais de gastos
          </h2>
          <Button variant="outline" onClick={() => { setOrcEditando(null); setOrcCategoria(""); setOrcLimite(""); setOrcAberto(true); }} data-testid="botao-novo-orcamento">
            <Plus className="size-4" /> Novo orçamento
          </Button>
        </div>
        <Card className="border-slate-800 bg-card" data-testid="tabela-orcamentos">
          <CardContent className="space-y-5 p-5">
            {orcamentos.isLoading ? (
              <Skeleton className="h-20 w-full" />
            ) : (orcamentos.data ?? []).length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                Nenhum limite definido. Defina um teto mensal por categoria para manter os gastos sob controle.
              </p>
            ) : (
              (orcamentos.data ?? []).map((o) => {
                const estourado = o.pct > 100;
                const alerta = o.pct >= 80 && !estourado;
                return (
                  <div key={o.id} data-testid={`orcamento-${o.categoria.toLowerCase().replace(/\s/g, "-")}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="size-2.5 rounded-full" style={{ backgroundColor: o.cor }} />
                        <span className="font-medium text-slate-200">{o.categoria}</span>
                        {estourado && <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-xs font-semibold text-red-300">estourou o limite</span>}
                        {alerta && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-300">perto do limite</span>}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={cn("valor-financeiro text-sm", estourado ? "text-red-400" : "text-slate-400")}>
                          {formatBRL(o.gasto_atual)} / {formatBRL(o.monthly_limit)}
                        </span>
                        <Button variant="ghost" size="icon-xs" onClick={() => { setOrcEditando(o); setOrcCategoria(o.category_id); setOrcLimite(String(o.monthly_limit)); setOrcAberto(true); }} data-testid={`botao-editar-orcamento-${o.id}`}>
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon-xs" className="text-red-400 hover:text-red-300" onClick={() => { if (window.confirm(`Remover o orçamento de "${o.categoria}"?`)) excluirOrcamento.mutate(o.id); }} data-testid={`botao-excluir-orcamento-${o.id}`}>
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={cn("h-full rounded-full transition-all duration-500", estourado ? "bg-red-500" : alerta ? "bg-amber-500" : "bg-emerald-500")}
                        style={{ width: `${Math.min(o.pct, 100)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-right text-xs text-slate-500">{formatPct(o.pct)} utilizado</p>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </section>

      {/* Modal meta */}
      <Dialog open={metaAberta} onOpenChange={setMetaAberta}>
        <DialogContent className="border-slate-800 bg-card sm:max-w-md" data-testid="modal-meta">
          <DialogHeader>
            <DialogTitle className="font-heading">{metaEditando ? "Editar meta" : "Nova meta de economia"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="meta-nome">Nome da meta</Label>
              <Input id="meta-nome" value={metaNome} onChange={(e) => setMetaNome(e.target.value)} placeholder="Ex.: Reserva de emergência, Viagem…" data-testid="input-meta-nome" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label htmlFor="meta-valor">Valor da meta (R$)</Label>
                <Input id="meta-valor" type="number" step="0.01" value={metaValor} onChange={(e) => setMetaValor(e.target.value)} data-testid="input-meta-valor" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="meta-guardado">Já guardado (R$)</Label>
                <Input id="meta-guardado" type="number" step="0.01" value={metaGuardado} onChange={(e) => setMetaGuardado(e.target.value)} data-testid="input-meta-guardado" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label htmlFor="meta-prazo">Prazo (opcional)</Label>
                <Input id="meta-prazo" type="date" value={metaPrazo} onChange={(e) => setMetaPrazo(e.target.value)} data-testid="input-meta-prazo" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="meta-cor">Cor</Label>
                <input id="meta-cor" type="color" value={metaCor} onChange={(e) => setMetaCor(e.target.value)} className="h-10 w-full cursor-pointer rounded-lg border border-slate-700 bg-transparent" data-testid="input-meta-cor" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMetaAberta(false)}>Cancelar</Button>
            <Button onClick={() => salvarMeta.mutate()} disabled={salvarMeta.isPending} data-testid="botao-salvar-meta">
              {salvarMeta.isPending ? "Salvando…" : "Salvar meta"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal aporte */}
      <Dialog open={!!aporteAberto} onOpenChange={(open) => !open && setAporteAberto(null)}>
        <DialogContent className="border-slate-800 bg-card sm:max-w-sm" data-testid="modal-aporte">
          <DialogHeader>
            <DialogTitle className="font-heading">Fazer aporte — {aporteAberto?.name}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-2 py-2">
            <Label htmlFor="aporte-valor">Valor do aporte (R$)</Label>
            <Input id="aporte-valor" type="number" step="0.01" value={aporteValor} onChange={(e) => setAporteValor(e.target.value)} placeholder="0,00" data-testid="input-aporte-valor" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAporteAberto(null)}>Cancelar</Button>
            <Button onClick={() => fazerAporte.mutate()} disabled={fazerAporte.isPending} data-testid="botao-confirmar-aporte">
              {fazerAporte.isPending ? "Registrando…" : "Registrar aporte"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal orçamento */}
      <Dialog open={orcAberto} onOpenChange={setOrcAberto}>
        <DialogContent className="border-slate-800 bg-card sm:max-w-md" data-testid="modal-orcamento">
          <DialogHeader>
            <DialogTitle className="font-heading">{orcEditando ? "Editar orçamento" : "Novo orçamento"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label>Categoria</Label>
              <Select value={orcCategoria} onValueChange={(v: string) => setOrcCategoria(v)} disabled={!!orcEditando}>
                <SelectTrigger data-testid="select-orcamento-categoria">
                  <SelectValue>
                    {(v: string) => categoriasDespesa.find((c) => c.id === v)?.name || "Escolha uma categoria"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {categoriasDespesa
                    .filter((c) => !categoriasComOrcamento.has(c.id) || orcEditando?.category_id === c.id)
                    .map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.icon} {c.name}</SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="orc-limite">Limite mensal (R$)</Label>
              <Input id="orc-limite" type="number" step="0.01" value={orcLimite} onChange={(e) => setOrcLimite(e.target.value)} data-testid="input-orcamento-limite" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOrcAberto(false)}>Cancelar</Button>
            <Button onClick={() => salvarOrcamento.mutate()} disabled={salvarOrcamento.isPending} data-testid="botao-salvar-orcamento">
              {salvarOrcamento.isPending ? "Salvando…" : "Salvar orçamento"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
